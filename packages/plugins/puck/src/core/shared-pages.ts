import {
	PluginRouteError,
	PluginStorageRepository,
	RevisionRepository,
	SchemaRegistry,
} from "emdash";
import type { PluginContext } from "emdash";
import { sql } from "kysely";

import type { ContentHost } from "../host/content.js";
import { PAGE_COLLECTION, MIGRATION_KEY } from "./constants.js";
import { readRouting, type PathClaim } from "./routing.js";

export const SHARED_PAGES_KEY = "shared-pages-v1";
type NativePage = { id: string; slug: string | null; draft: string | null };
const parsed = (value: string | null): Record<string, unknown> => (value ? JSON.parse(value) : {});

async function nativePages(host: Pick<ContentHost, "db">): Promise<NativePage[]> {
	if (!(await new SchemaRegistry(host.db).getCollection("pages"))) return [];
	return (
		await sql<NativePage>`SELECT p.id, p.slug, r.data AS draft FROM ec_pages p
		LEFT JOIN revisions r ON r.id = p.draft_revision_id`.execute(host.db)
	).rows;
}

/** Drafts and retained trash also reserve native page addresses. Runs only on writes. */
export async function reserveNativePages(host: Pick<ContentHost, "db">): Promise<void> {
	const claims = new PluginStorageRepository<PathClaim>(host.db, "plugin-puck", "paths", []);
	for (const page of await nativePages(host)) {
		for (const slug of new Set([page.slug, parsed(page.draft)._slug])) {
			if (typeof slug !== "string" || !slug) continue;
			const path = `/pages/${slug}`;
			const claim = { collection: "pages" as const, id: page.id, slug };
			const result = await claims.compareAndSet(path, null, claim);
			if (!result.applied) {
				const existing = await claims.get(path);
				// A later native draft can conflict with an already reserved visual path.
				// Its publication is rejected by the policy hook; never transfer ownership.
				if (existing?.collection === "pages" && existing.id === page.id) continue;
			}
		}
	}
}

export async function guardNativePagePublication(
	event: { collection: string; content: Record<string, unknown> },
	ctx: PluginContext,
) {
	if (event.collection !== "pages" || !(await ctx.storage.migration!.get(SHARED_PAGES_KEY))) return;
	const data = event.content.data as Record<string, unknown> | undefined;
	const slug = data?._slug ?? event.content.slug;
	const id = event.content.id;
	if (typeof slug !== "string" || !slug || typeof id !== "string") return;
	const path = `/pages/${slug}`;
	const claims = ctx.storage.paths!;
	const result = await claims.compareAndSet(path, null, { collection: "pages", id, slug });
	const owner = (await claims.get(path)) as PathClaim | null;
	if (!result.applied && owner?.collection !== "pages")
		return {
			cancel: true as const,
			reason: "This /pages/ address is reserved by another page. Choose a different slug.",
		};
}

/** Opt-in address migration. New snapshots retain private/live separation and old history. */
export async function setupSharedPages(host: ContentHost) {
	const state = new PluginStorageRepository<{ ready: boolean }>(
		host.db,
		"plugin-puck",
		"migration",
		[],
	);
	if (!(await state.get(MIGRATION_KEY))?.ready)
		throw new PluginRouteError("SETUP_REQUIRED", "Set up EmDash publishing first", 409);
	if ((await state.get(SHARED_PAGES_KEY))?.ready) return { ready: true, migrated: 0 };
	const schema = new SchemaRegistry(host.db);
	if (!(await schema.getField(PAGE_COLLECTION, "routing")))
		await schema.createField(PAGE_COLLECTION, {
			slug: "routing",
			label: "Page routing",
			type: "json",
			translatable: false,
		});
	return host.db.transaction().execute(async (db) => {
		const claims = new PluginStorageRepository<PathClaim>(db, "plugin-puck", "paths", []);
		const migration = new PluginStorageRepository<{ ready: boolean }>(
			db,
			"plugin-puck",
			"migration",
			[],
		);
		if ((await migration.get(SHARED_PAGES_KEY))?.ready) return { ready: true, migrated: 0 };
		await reserveNativePages({ db });
		const rows = (
			await sql<{
				id: string;
				slug: string;
				routing: string | null;
				status: string;
				live_revision_id: string | null;
				draft_revision_id: string | null;
			}>`SELECT id, slug, routing, status, live_revision_id, draft_revision_id FROM ec_puck_pages`.execute(
				db,
			)
		).rows;
		const revisions = new RevisionRepository(db);
		let migrated = 0;
		for (const row of rows) {
			const pruning = await db
				.selectFrom("_emdash_revision_prune_queue")
				.selectAll()
				.where("collection", "=", PAGE_COLLECTION)
				.where("entry_id", "=", row.id)
				.executeTakeFirst();
			let changed = false;
			let customCanonical = false;
			async function upgrade(data: Record<string, unknown>) {
				const routing = readRouting(data.routing);
				const oldPath = routing?.path ?? `/visual/${row.slug}`;
				if (!oldPath.startsWith("/visual/")) return data;
				const path = `/pages/${oldPath.slice(8)}`;
				const acquired = await claims.compareAndSet(path, null, { slug: row.slug });
				const owner = await claims.get(path);
				if (!acquired.applied && (owner?.collection || owner?.slug !== row.slug))
					throw new PluginRouteError(
						"PATH_CONFLICT",
						`Cannot move ${oldPath}: ${path} is already reserved. No page addresses were changed.`,
						409,
					);
				changed = true;
				return { ...data, routing: { path, aliases: routing?.aliases ?? [] } };
			}
			const liveRouting = parsed(row.routing);
			const live = await upgrade({ routing: row.routing ? liveRouting : null });
			const pointers: Record<string, string> = {};
			for (const field of ["live_revision_id", "draft_revision_id"] as const) {
				const id = row[field];
				if (!id) continue;
				if (
					field === "draft_revision_id" &&
					id === row.live_revision_id &&
					pointers.live_revision_id
				) {
					pointers[field] = pointers.live_revision_id;
					continue;
				}
				const previous = await revisions.findById(id);
				if (!previous) throw new Error("Missing page revision during shared routing setup");
				if (field === "live_revision_id") {
					const seo = previous.data.page_seo as { canonical?: string } | undefined;
					customCanonical = !!seo?.canonical;
				}
				const data = await upgrade(previous.data);
				if (data !== previous.data)
					pointers[field] = (
						await revisions.create({
							collection: PAGE_COLLECTION,
							entryId: row.id,
							data,
							...(previous.authorId ? { authorId: previous.authorId } : {}),
						})
					).id;
			}
			if (!changed) continue;
			// Address setup must not start a history-retention sweep. Preserve any
			// maintenance already queued by an ordinary content edit.
			await db
				.deleteFrom("_emdash_revision_prune_queue")
				.where("collection", "=", PAGE_COLLECTION)
				.where("entry_id", "=", row.id)
				.execute();
			if (pruning) await db.insertInto("_emdash_revision_prune_queue").values(pruning).execute();
			const routing = readRouting(live.routing)!;
			await sql`UPDATE ec_puck_pages SET routing = ${JSON.stringify(routing)},
				live_revision_id = ${pointers.live_revision_id ?? row.live_revision_id},
				draft_revision_id = ${pointers.draft_revision_id ?? row.draft_revision_id},
				version = version + 1 WHERE id = ${row.id}`.execute(db);
			if (row.status === "published" && !customCanonical) {
				const previousPath =
					readRouting(row.routing ? liveRouting : null)?.path ?? `/visual/${row.slug}`;
				await db
					.updateTable("_emdash_seo")
					.set({ seo_canonical: routing.path })
					.where("collection", "=", PAGE_COLLECTION)
					.where("content_id", "=", row.id)
					.where((eb) =>
						eb.or([
							eb("seo_canonical", "is", null),
							eb("seo_canonical", "=", ""),
							eb("seo_canonical", "=", previousPath),
						]),
					)
					.execute();
			}
			migrated++;
		}
		await migration.put(SHARED_PAGES_KEY, { ready: true });
		return { ready: true, migrated };
	});
}
