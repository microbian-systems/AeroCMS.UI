import {
	ContentRepository,
	PluginStorageRepository,
	RevisionRepository,
	SchemaRegistry,
	PluginRouteError,
	createMediaAccess,
	type ContentItem,
} from "emdash";

import { PAGE_COLLECTION } from "./constants.js";
import type { ContentHost } from "./content-pages.js";
import { resolveImages } from "./document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
import { pageAddress, readRouting } from "./routing.js";
import {
	SITE_COLLECTION,
	parseSharedDocument,
	starterSection,
	type SiteKind,
	type SiteSection,
} from "./site.js";

function unwrap(result: {
	success: boolean;
	data?: unknown;
	error?: { code: string; message: string };
}): { item: ContentItem; _rev: string } {
	if (!result.success) {
		const error = result.error!;
		throw new PluginRouteError(
			error.code,
			error.message,
			error.code === "CONFLICT" ? 409 : error.code === "NOT_FOUND" ? 404 : 400,
		);
	}
	return result.data as { item: ContentItem; _rev: string };
}

export class SiteSections {
	readonly mappings;
	constructor(
		private host: ContentHost,
		private actor: { id: string; role: number },
		private extensions: PuckExtensions = NO_EXTENSIONS,
	) {
		this.mappings = new PluginStorageRepository<{ id: string }>(
			host.db,
			"plugin-puck",
			"siteSections",
			[],
		);
	}
	async get(kind: SiteKind): Promise<SiteSection> {
		const mapping = await this.mappings.get(kind);
		if (!mapping)
			return { id: null, kind, revision: null, draft: starterSection(kind), published: null };
		const { item, _rev } = unwrap(await this.host.handleContentGet(SITE_COLLECTION, mapping.id));
		const revision = item.draftRevisionId
			? await new RevisionRepository(this.host.db).findById(item.draftRevisionId)
			: null;
		if (item.draftRevisionId && !revision)
			throw new Error("Shared section draft revision is missing");
		return {
			id: item.id,
			kind,
			revision: _rev,
			draft: parseSharedDocument(kind, (revision?.data ?? item.data).document, this.extensions),
			published:
				item.status === "published"
					? parseSharedDocument(kind, (item.liveData ?? item.data).document, this.extensions)
					: null,
		};
	}
	private async setup() {
		const schema = new SchemaRegistry(this.host.db);
		const ownership = new PluginStorageRepository<{ ready: boolean }>(
			this.host.db,
			"plugin-puck",
			"migration",
			[],
		);
		const state = await ownership.get("site-sections");
		if (state?.ready) return;
		const locks = new PluginStorageRepository<{ owner: string }>(
			this.host.db,
			"plugin-puck",
			"locks",
			[],
		);
		const lock = await locks.compareAndSet("site-schema", null, { owner: crypto.randomUUID() });
		if (!lock.applied)
			throw new PluginRouteError("CONFLICT", "Shared section setup is in progress; retry.", 409);
		try {
			const claimed = await ownership.get("site-sections");
			if (claimed?.ready) return;
			if (!claimed) {
				if (await schema.getCollection(SITE_COLLECTION))
					throw new PluginRouteError(
						"CONFLICT",
						"The shared section collection already exists and is not owned by Puck.",
						409,
					);
				await ownership.put("site-sections", { ready: false });
			}
			if (!(await schema.getCollection(SITE_COLLECTION)))
				await schema.createSeedCollection(
					{
						slug: SITE_COLLECTION,
						label: "Shared site sections",
						supports: ["drafts", "revisions"],
						hidden: true,
						editLocking: false,
						routable: false,
						description: "plugin-puck managed shared header and footer",
					},
					[
						{ slug: "title", label: "Title", type: "string", required: true },
						{
							slug: "document",
							label: "Section content",
							type: "json",
							required: true,
							widget: "plugin-puck:visual",
						},
					],
				);
			await ownership.put("site-sections", { ready: true });
		} finally {
			await locks.compareAndDelete("site-schema", lock.revision);
		}
	}
	async save(kind: SiteKind, revision: string | null, input: unknown) {
		const media = createMediaAccess(this.host.db);
		const document = await resolveImages(
			parseSharedDocument(kind, input, this.extensions),
			(id) => media.get(id),
			this.extensions,
		);
		await this.setup();
		const locks = new PluginStorageRepository<{ owner: string }>(
			this.host.db,
			"plugin-puck",
			"locks",
			[],
		);
		const lock = await locks.compareAndSet(`site:${kind}`, null, { owner: crypto.randomUUID() });
		if (!lock.applied)
			throw new PluginRouteError(
				"CONFLICT",
				"Shared section is changing; reload before saving.",
				409,
			);
		try {
			const current = await this.get(kind);
			if (revision !== current.revision)
				throw new PluginRouteError(
					"CONFLICT",
					"Shared section changed; reload before saving.",
					409,
				);
			if (current.id)
				unwrap(
					await this.host.handleContentUpdate(SITE_COLLECTION, current.id, {
						data: { title: kind, document },
						_rev: revision!,
						actor: this.actor,
					}),
				);
			else {
				// Recover a create whose response or mapping write was interrupted.
				const existing = await new ContentRepository(this.host.db).findByIdOrSlug(
					SITE_COLLECTION,
					kind,
				);
				if (existing) {
					await this.mappings.put(kind, { id: existing.id });
					throw new PluginRouteError(
						"CONFLICT",
						"Shared section creation was interrupted; reload the saved section.",
						409,
					);
				}
				const saved = unwrap(
					await this.host.handleContentCreate(SITE_COLLECTION, {
						slug: kind,
						data: { title: kind, document },
						authorId: this.actor.id,
						actor: this.actor,
					}),
				);
				await this.mappings.put(kind, { id: saved.item.id });
			}
			return await this.get(kind);
		} finally {
			await locks.compareAndDelete(`site:${kind}`, lock.revision);
		}
	}
	async publish(kind: SiteKind, revision: string, unpublish = false) {
		const current = await this.get(kind);
		if (!current.id) throw new PluginRouteError("NOT_FOUND", "Save the section first.", 404);
		if (current.revision !== revision)
			throw new PluginRouteError(
				"CONFLICT",
				"Shared section changed; reload before publishing.",
				409,
			);
		if (!unpublish) {
			const media = createMediaAccess(this.host.db);
			await resolveImages(
				parseSharedDocument(kind, current.draft, this.extensions),
				(id) => media.get(id),
				this.extensions,
			);
		}
		const options = {
			_rev: revision,
			actor: this.actor,
			origin: { source: "visual-editor" as const },
		};
		unwrap(
			await (unpublish
				? this.host.handleContentUnpublish(SITE_COLLECTION, current.id, options)
				: this.host.handleContentPublish(SITE_COLLECTION, current.id, options)),
		);
		return this.get(kind);
	}
	async history(kind: SiteKind) {
		const current = await this.get(kind);
		if (!current.id) return { items: [] };
		const rows = await this.host.db
			.selectFrom("revisions")
			.select(["id", "created_at as createdAt", "author_id as authorId"])
			.where("collection", "=", SITE_COLLECTION)
			.where("entry_id", "=", current.id)
			.orderBy("id", "desc")
			.limit(50)
			.execute();
		return { items: rows };
	}
	async restore(kind: SiteKind, revision: string, revisionId: string) {
		const current = await this.get(kind);
		const snapshot = current.id
			? await new RevisionRepository(this.host.db).findVisibleById(
					SITE_COLLECTION,
					current.id,
					revisionId,
				)
			: null;
		if (!snapshot) throw new PluginRouteError("NOT_FOUND", "Section revision not found.", 404);
		return this.save(kind, revision, snapshot.data.document);
	}
	async affected(cursor?: string, kind: SiteKind = "header") {
		if (kind === "theme") return this.themeAffected(cursor);
		if (!(await new SchemaRegistry(this.host.db).getField(PAGE_COLLECTION, "site_shell")))
			return { items: [], total: 0 };
		const base = this.host.db
			.withTables<{
				ec_puck_pages: {
					id: string;
					slug: string;
					title: string;
					routing: unknown;
					site_shell: string | null;
					status: string;
					deleted_at: string | null;
				};
			}>()
			.selectFrom("ec_puck_pages")
			.where("status", "=", "published")
			.where("deleted_at", "is", null)
			.where("site_shell", "=", "shared");
		const count = await base
			.select(({ fn }) => fn.countAll<number>().as("count"))
			.executeTakeFirstOrThrow();
		const hasRouting = !!(await new SchemaRegistry(this.host.db).getField(
			PAGE_COLLECTION,
			"routing",
		));
		let query = base
			.select(["id", "slug", "title"])
			.$if(hasRouting, (q) => q.select("routing"))
			.orderBy("id")
			.limit(51);
		if (cursor) query = query.where("id", ">", cursor);
		const rows = await query.execute();
		return {
			total: Number(count.count),
			items: rows.slice(0, 50).map((row) => ({
				id: row.id,
				title: row.title ?? row.slug,
				path:
					readRouting(typeof row.routing === "string" ? JSON.parse(row.routing) : row.routing)
						?.path ?? pageAddress(row.slug)!,
			})),
			cursor: rows.length > 50 ? String(rows[49]!.id) : undefined,
		};
	}
	private async themeAffected(cursor?: string) {
		const schema = new SchemaRegistry(this.host.db);
		if (!(await schema.getCollection(PAGE_COLLECTION))) return { items: [], total: 0 };
		const sections = await Promise.all([this.get("header"), this.get("footer")]);
		const shared = sections.some((section) => section.published?.theme.site);
		const hasShell = !!(await schema.getField(PAGE_COLLECTION, "site_shell"));
		const hasRouting = !!(await schema.getField(PAGE_COLLECTION, "routing"));
		const base = this.host.db
			.withTables<{
				ec_puck_pages: {
					id: string;
					slug: string;
					title: string;
					status: string;
					deleted_at: string | null;
					document: unknown;
					routing: unknown;
					site_shell: string | null;
				};
			}>()
			.selectFrom("ec_puck_pages")
			.select(["id", "slug", "title", "document"])
			.$if(hasShell, (q) => q.select("site_shell"))
			.$if(hasRouting, (q) => q.select("routing"))
			.where("status", "=", "published")
			.where("deleted_at", "is", null)
			.orderBy("id")
			.limit(100);
		// Site-wide publication affects every locale; scan bounded batches without loading drafts.
		let after: string | undefined;
		let total = 0;
		const items: Array<{ id: string; title: string; path: string }> = [];
		for (;;) {
			const rows = await (after ? base.where("id", ">", after) : base).execute();
			for (const row of rows) {
				const value = (
					typeof row.document === "string" ? JSON.parse(row.document) : row.document
				) as { theme?: { site?: boolean } };
				if (!value.theme?.site && !(shared && row.site_shell === "shared")) continue;
				total++;
				if ((!cursor || row.id > cursor) && items.length < 51)
					items.push({
						id: row.id,
						title: row.title ?? row.slug,
						path:
							readRouting(typeof row.routing === "string" ? JSON.parse(row.routing) : row.routing)
								?.path ?? pageAddress(row.slug)!,
					});
			}
			if (rows.length < 100) break;
			after = rows.at(-1)!.id;
		}
		return {
			items: items.slice(0, 50),
			total,
			cursor: items.length > 50 ? items[49]!.id : undefined,
		};
	}
}
