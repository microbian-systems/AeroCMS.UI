import {
	ContentRepository,
	createMediaAccess,
	MediaRepository,
	PluginStorageRepository,
	RevisionRepository,
	SchemaRegistry,
	PluginRouteError,
} from "emdash";

import { EmDashContentAdapter, type ContentHost } from "../host/content.js";
export type { ContentHost } from "../host/content.js";

import {
	PAGE_COLLECTION,
	PAGE_WIDGET,
	MIGRATION_KEY,
	type MigrationState,
	type PageMapping,
} from "./constants.js";
import { parseDocument, resolveImages } from "./document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
import type { PageDraft, VisualPage } from "./pages.js";
import { validSlug } from "./pages.js";
import {
	validPagePath,
	pageAddress,
	readRouting,
	LEGACY_ROUTING,
	type RoutingPolicy,
	type PathClaim,
} from "./routing.js";
import { extractPageText } from "./search-text.js";
import { contentSeo, pageSeoSchema, emptyPageSeo } from "./seo.js";
import { reserveNativePages, SHARED_PAGES_KEY } from "./shared-pages.js";
import { parseShell } from "./site.js";
import { safeUrl } from "./validation.js";
type PageInput = Omit<PageDraft, "document"> & { document: unknown };
type Result = { success: boolean; data?: unknown; error?: { code: string; message: string } };
const SQLITE_TIMESTAMP = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/;
const PAGE_ID = /^[0-9A-HJKMNP-TV-Z]{26}$/;
function revisionTimestamp(value: string): string {
	// SQLite CURRENT_TIMESTAMP is UTC but omits the zone.
	return SQLITE_TIMESTAMP.test(value) ? `${value.replace(" ", "T")}Z` : value;
}

function unwrap(result: Result): { item: { id: string; [key: string]: unknown }; _rev: string } {
	if (!result.success) {
		const error = result.error!;
		throw new PluginRouteError(
			error.code,
			error.message,
			error.code === "CONFLICT" ? 409 : error.code === "NOT_FOUND" ? 404 : 400,
		);
	}
	return result.data as { item: { id: string; [key: string]: unknown }; _rev: string };
}

export function pageDraft(
	data: Record<string, unknown>,
	extensions: PuckExtensions = NO_EXTENSIONS,
): PageDraft {
	const routing = readRouting(data.routing);
	return {
		...(data.page_seo != null ? { seo: pageSeoSchema.parse(data.page_seo) } : {}),
		...(routing ? { path: routing.path } : {}),
		...(data.site_shell != null ? { shell: parseShell(data.site_shell) } : {}),
		title: typeof data.title === "string" ? data.title : "",
		description: typeof data.description === "string" ? data.description : "",
		document: parseDocument(data.document, "page", extensions),
	};
}

export class ContentPages {
	readonly mappings;
	readonly migration;
	readonly legacy;
	private readonly content;
	private readonly mutations;
	constructor(
		private host: ContentHost,
		private actor: { id: string; role: number },
		private extensions: PuckExtensions = NO_EXTENSIONS,
		private routing: RoutingPolicy = LEGACY_ROUTING,
	) {
		this.mutations = new EmDashContentAdapter(host);
		this.mappings = new PluginStorageRepository<PageMapping>(
			host.db,
			"plugin-puck",
			"contentPages",
			[],
		);
		this.migration = new PluginStorageRepository<MigrationState>(
			host.db,
			"plugin-puck",
			"migration",
			[],
		);
		this.legacy = new PluginStorageRepository<VisualPage>(host.db, "plugin-puck", "pages", [
			"updatedAt",
		]);
		this.content = new ContentRepository(host.db);
	}
	async requireReady() {
		if (!(await this.migration.get(MIGRATION_KEY))?.ready)
			throw new PluginRouteError(
				"SETUP_REQUIRED",
				"An administrator must migrate visual pages before editing.",
				409,
			);
	}
	async validateInput(draft: PageInput): Promise<PageDraft> {
		const media = createMediaAccess(this.host.db);
		if (draft.seo) {
			draft = { ...draft, seo: pageSeoSchema.parse(draft.seo) };
			const ref = draft.seo!.image;
			if (ref.id) {
				const asset = await new MediaRepository(this.host.db).findById(ref.id);
				if (!asset || asset.status !== "ready" || !asset.mimeType.startsWith("image/"))
					throw new PluginRouteError("INVALID_IMAGE", "Choose an available image", 400);
				ref.url = safeUrl(
					this.host.getPublicMediaUrl?.(asset.storageKey) ??
						`/_emdash/api/media/file/${asset.storageKey.split("/").map(encodeURIComponent).join("/")}`,
				);
			} else if (ref.url)
				throw new PluginRouteError("INVALID_IMAGE", "Choose an image from EmDash media", 400);
		}
		return {
			...draft,
			document: await resolveImages(
				parseDocument(draft.document, "page", this.extensions),
				(id) => media.get(id),
				this.extensions,
			),
		};
	}

	async get(slug: string) {
		if (PAGE_ID.test(slug)) {
			const item = await this.content.findById(PAGE_COLLECTION, slug);
			if (!item?.slug) throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
			const mapping = await this.mappings.get(item.slug);
			if (!mapping?.complete || mapping.id !== item.id)
				throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
			return this.read(item.slug, item.id);
		}
		const mapping = await this.mappings.get(slug);
		if (!mapping?.complete) throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
		return this.read(slug, mapping.id);
	}
	private async read(slug: string, id: string) {
		const result = unwrap(await this.host.handleContentGet(PAGE_COLLECTION, id));
		const item = result.item as unknown as import("emdash").ContentItem;
		if (!item) throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
		const revision = item.draftRevisionId
			? await new RevisionRepository(this.host.db).findById(item.draftRevisionId)
			: null;
		if (item.draftRevisionId && !revision) throw new Error("Draft revision is missing");
		return {
			id,
			slug,
			revision: result._rev,
			draft: pageDraft(revision?.data ?? item.data, this.extensions),
			published:
				item.status === "published" ? pageDraft(item.liveData ?? item.data, this.extensions) : null,
			createdAt: item.createdAt,
			updatedAt: item.updatedAt,
		};
	}
	async list(cursor?: string) {
		await this.requireReady();
		const result = await this.mappings.query({ limit: 50, cursor });
		const pages = await Promise.all(
			result.items
				.filter(({ data }) => data.complete)
				.map(async ({ id, data }) => {
					try {
						return await this.read(id, data.id);
					} catch (e) {
						if (e instanceof PluginRouteError && e.status === 404) return null;
						throw e;
					}
				}),
		);
		return {
			items: pages
				.filter((page) => page !== null)
				.map((page) => ({
					id: page.id,
					slug: page.slug,
					path: pageAddress(page.slug, page.published ?? page.draft),
					title: page.draft.title,
					published: !!page.published,
					updatedAt: page.updatedAt,
				})),
			cursor: result.cursor,
		};
	}
	async history(slug: string, cursor?: string) {
		await this.requireReady();
		const page = await this.get(slug);
		const item = await this.content.findById(PAGE_COLLECTION, page.id);
		if (!item) throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
		let query = this.host.db
			.selectFrom("revisions")
			.leftJoin("users", "users.id", "revisions.author_id")
			.select(["revisions.id", "revisions.created_at as createdAt", "users.name as author"])
			.where("revisions.collection", "=", PAGE_COLLECTION)
			.where("revisions.entry_id", "=", page.id)
			.orderBy("revisions.id", "desc")
			.limit(21);
		if (cursor) query = query.where("revisions.id", "<", cursor);
		const rows = await query.execute();
		return {
			items: rows
				.slice(0, 20)
				.map((row) => ({ ...row, createdAt: revisionTimestamp(row.createdAt) })),
			nextCursor: rows.length > 20 ? rows[19]!.id : undefined,
			draftId: item.draftRevisionId,
			publishedId: item.liveRevisionId,
		};
	}
	async historicalDraft(slug: string, revisionId: string) {
		await this.requireReady();
		const page = await this.get(slug);
		const revision = await new RevisionRepository(this.host.db).findVisibleById(
			PAGE_COLLECTION,
			page.id,
			revisionId,
		);
		if (!revision) throw new PluginRouteError("NOT_FOUND", "Page revision not found", 404);
		return {
			id: revision.id,
			createdAt: revisionTimestamp(revision.createdAt),
			draft: pageDraft(revision.data, this.extensions),
		};
	}
	async restoreRevision(slug: string, revision: string, revisionId: string) {
		const snapshot = await this.historicalDraft(slug, revisionId);
		const current = await this.get(slug);
		// Restore through draft staging so validation, actor attribution, retention,
		// and the caller's revision fence also apply to historical content.
		return this.write(slug, revision, {
			...snapshot.draft,
			...(current.draft.seo ? { seo: snapshot.draft.seo ?? emptyPageSeo() } : {}),
			...(current.draft.shell ? { shell: snapshot.draft.shell ?? "host" } : {}),
			...(current.draft.path ? { path: pageAddress(current.slug, snapshot.draft)! } : {}),
		});
	}
	async write(slug: string, revision: string | null, input: PageInput, publish = false) {
		// Creation spans the core entry and the URL mapping. A durable CAS reservation
		// prevents concurrent creates from leaving two entries for one public URL.
		const locks = new PluginStorageRepository<{ owner: string }>(
			this.host.db,
			"plugin-puck",
			"locks",
			[],
		);
		const lock =
			revision === null
				? await locks.compareAndSet(`create:${slug}`, null, { owner: crypto.randomUUID() })
				: null;
		if (lock && !lock.applied)
			throw new PluginRouteError(
				"CONFLICT",
				"This URL is being created. Reload before retrying.",
				409,
			);
		try {
			return await this.save(slug, revision, input, publish);
		} finally {
			if (lock?.applied) await locks.compareAndDelete(`create:${slug}`, lock.revision);
		}
	}
	private async save(
		slug: string,
		revision: string | null,
		input: PageInput,
		publish: boolean,
	): Promise<Awaited<ReturnType<ContentPages["get"]>> & { publicationError?: string }> {
		await this.requireReady();
		const existing = revision === null ? null : await this.get(slug);
		if (this.routing.sharedPages && !(await this.migration.get(SHARED_PAGES_KEY))?.ready)
			throw new PluginRouteError(
				"SETUP_REQUIRED",
				"An administrator must set up shared page routing first",
				409,
			);
		if (existing && existing.revision !== revision)
			throw new PluginRouteError("CONFLICT", "Page changed; reload before saving", 409);
		slug = existing?.slug ?? slug;
		if (!validSlug(slug)) throw new PluginRouteError("INVALID_SLUG", "Invalid page slug", 400);
		const draft = await this.validateInput({
			...input,
			...(input.seo === undefined && existing?.draft.seo ? { seo: existing.draft.seo } : {}),
		});
		// Older clients omit path. Keep the saved draft address when they edit content.
		const path = draft.path ?? pageAddress(slug, existing?.draft)!;
		if (!validPagePath(path, this.routing))
			throw new PluginRouteError(
				"INVALID_PATH",
				"This path is reserved or unsupported by the host. Use lowercase path segments separated by slashes, without a trailing slash, query or fragment.",
				400,
			);
		const originalPath = pageAddress(slug)!;
		if (this.routing.sharedPages && path.startsWith("/pages/")) await reserveNativePages(this.host);
		const claims = new PluginStorageRepository<PathClaim>(this.host.db, "plugin-puck", "paths", []);
		for (const address of new Set([originalPath, path])) {
			const legacy =
				address.startsWith("/visual/") && validSlug(address.slice(8))
					? await this.mappings.get(address.slice(8))
					: null;
			if (legacy && address !== originalPath)
				throw new PluginRouteError(
					"PATH_CONFLICT",
					"This path belongs to another page, including retained trash.",
					409,
				);
			const claimed = await claims.compareAndSet(address, null, { slug });
			const owner = claimed.applied ? null : await claims.get(address);
			if (!claimed.applied && (owner?.collection || owner?.slug !== slug))
				throw new PluginRouteError("PATH_CONFLICT", "This path is reserved by another page.", 409);
		}
		const { path: _path, shell: _shell, seo, ...content } = draft;
		let data: Record<string, unknown> = content;
		if (seo) {
			await this.ensureRoutingField("page_seo");
			data.page_seo = seo;
		}
		if (await new SchemaRegistry(this.host.db).getField(PAGE_COLLECTION, "search_text"))
			data.search_text = extractPageText(draft.document);
		const shell = parseShell(draft.shell ?? existing?.draft.shell);
		if (shell !== undefined) {
			await this.ensureRoutingField("site_shell");
			data.site_shell = shell;
		}
		if (input.path !== undefined || existing?.draft.path !== undefined) {
			// Create the routing field before the first content write. The host caches
			// writable fields per request, including across the create/update/publish sequence.
			await this.ensureRoutingField();
		}
		if (existing && (input.path !== undefined || existing.draft.path !== undefined)) {
			const item = existing ? await this.content.findById(PAGE_COLLECTION, existing.id) : null;
			const live = readRouting(item?.data.routing);
			// Aliases travel with the published snapshot. Draft-only reservations never redirect.
			const aliases = [
				...new Set([originalPath, ...(live?.aliases ?? []), ...(live ? [live.path] : [])]),
			];
			data = { ...data, routing: { path, aliases } };
		}
		let saved;
		if (revision === null) {
			if (await this.mappings.get(slug))
				throw new PluginRouteError("CONFLICT", "This URL is already used.", 409);
			if (await this.content.findByIdOrSlug(PAGE_COLLECTION, slug))
				throw new PluginRouteError("CONFLICT", "This URL is already used.", 409);
			saved = unwrap(
				await this.host.handleContentCreate(PAGE_COLLECTION, {
					slug,
					data,
					seo: { title: draft.title, description: draft.description },
					authorId: this.actor.id,
					actor: this.actor,
				}),
			);
			await this.mappings.put(slug, { id: saved.item.id, complete: true });
			if (path !== originalPath || input.path !== undefined)
				return this.save(saved.item.id, saved._rev, { ...draft, path }, publish);
		} else {
			saved = unwrap(
				await this.host.handleContentUpdate(PAGE_COLLECTION, existing!.id, {
					data,
					_rev: revision,
					actor: this.actor,
				}),
			);
		}
		if (publish) {
			const result = await this.mutations.publish(PAGE_COLLECTION, saved.item.id, {
				_rev: saved._rev,
				actor: this.actor,
				origin: { source: "visual-editor" },
				seo: contentSeo(draft, path),
			});
			if (!result.success)
				return {
					...(await this.read(slug, saved.item.id)),
					publicationError: result.error?.message ?? "Publication failed",
				};
		}
		return this.read(slug, saved.item.id);
	}
	private async ensureRoutingField(field = "routing") {
		const schema = new SchemaRegistry(this.host.db);
		if (await schema.getField(PAGE_COLLECTION, field)) return;
		const locks = new PluginStorageRepository<{ owner: string }>(
			this.host.db,
			"plugin-puck",
			"locks",
			[],
		);
		const lock = await locks.compareAndSet(`${field}-schema`, null, { owner: crypto.randomUUID() });
		if (!lock.applied)
			throw new PluginRouteError("CONFLICT", "Routing setup is in progress; retry saving.", 409);
		try {
			if (!(await schema.getField(PAGE_COLLECTION, field)))
				await schema.createField(PAGE_COLLECTION, {
					slug: field,
					label:
						field === "routing" ? "Page routing" : field === "page_seo" ? "Page SEO" : "Page shell",
					type: field === "routing" || field === "page_seo" ? "json" : "string",
					translatable: false,
				});
		} finally {
			await locks.compareAndDelete(`${field}-schema`, lock.revision);
		}
	}
	async unpublish(slug: string, revision: string) {
		await this.requireReady();
		const page = await this.get(slug);
		unwrap(
			await this.host.handleContentUnpublish(PAGE_COLLECTION, page.id, {
				_rev: revision,
				actor: this.actor,
				origin: { source: "visual-editor" },
			}),
		);
		return this.get(slug);
	}
	async delete(slug: string, revision: string) {
		await this.requireReady();
		const page = await this.get(slug);
		if (page.revision !== revision)
			throw new PluginRouteError("CONFLICT", "Page changed; reload before deleting", 409);
		// Retain the mapping as a tombstone so an old URL cannot reveal legacy storage.
		unwrap(await this.mutations.trash(PAGE_COLLECTION, page.id, revision));
		return { deleted: true, id: page.id };
	}
	async migrate() {
		const lock = new PluginStorageRepository<{ owner: string }>(
			this.host.db,
			"plugin-puck",
			"locks",
			[],
		);
		const acquired = await lock.compareAndSet("migration", null, { owner: crypto.randomUUID() });
		if (!acquired.applied)
			throw new PluginRouteError(
				"CONFLICT",
				"Migration is running. If the server stopped during migration, inspect the incomplete import before clearing its lock.",
				409,
			);
		try {
			return await this.importPages();
		} finally {
			await lock.compareAndDelete("migration", acquired.revision);
		}
	}
	private async importPages() {
		const state = await this.migration.get(MIGRATION_KEY);
		if (state && state.owner !== "plugin-puck")
			throw new PluginRouteError("CONFLICT", "Migration ownership mismatch", 409);
		if (state?.ready) return { ready: true };
		const schema = new SchemaRegistry(this.host.db);
		if (!state) {
			if (await schema.getCollection(PAGE_COLLECTION))
				throw new PluginRouteError(
					"CONFLICT",
					"The puck_pages collection already exists and is not owned by this migration.",
					409,
				);
			const claim = await this.migration.compareAndSet(MIGRATION_KEY, null, {
				ready: false,
				owner: "plugin-puck",
			});
			if (!claim.applied)
				throw new PluginRouteError("CONFLICT", "Migration already started; retry.", 409);
		}
		if (!(await schema.getCollection(PAGE_COLLECTION))) {
			await schema.createSeedCollection(
				{
					slug: PAGE_COLLECTION,
					label: "Visual Pages",
					supports: ["drafts", "revisions"],
					hasSeo: true,
					hidden: true,
					editLocking: false,
					routable: true,
					urlPattern: "/visual/{slug}",
					description: "plugin-puck managed visual pages",
				},
				[
					{ slug: "title", label: "Title", type: "string", required: true },
					{ slug: "description", label: "Description", type: "text" },
					{
						slug: "document",
						label: "Visual page",
						type: "json",
						required: true,
						widget: PAGE_WIDGET,
					},
				],
			);
		}
		let cursor: string | undefined;
		do {
			const batch = await this.legacy.query({ limit: 50, cursor });
			for (const { id: slug, data: source } of batch.items) {
				const original = await this.legacy.getVersioned(slug);
				const mapping = await this.mappings.get(slug);
				if (mapping?.complete) {
					if (mapping.sourceRevision !== original?.revision)
						throw new PluginRouteError("CONFLICT", "Legacy page changed during migration.", 409);
					const imported = await this.read(slug, mapping.id);
					if (
						JSON.stringify(imported.draft) !==
							JSON.stringify(await this.validateInput(source.draft)) ||
						JSON.stringify(imported.published) !==
							JSON.stringify(source.published ? await this.validateInput(source.published) : null)
					)
						throw new PluginRouteError(
							"CONFLICT",
							"Imported page changed before migration completed.",
							409,
						);
					continue;
				}
				let item = await this.content.findByIdOrSlug(PAGE_COLLECTION, slug);
				if (!item) {
					const initial = await this.validateInput(source.published ?? source.draft);
					const created = unwrap(
						await this.host.handleContentCreate(PAGE_COLLECTION, {
							slug,
							data: { ...initial },
							seo: { title: initial.title, description: initial.description },
							createdAt: source.createdAt,
							authorId: this.actor.id,
							actor: this.actor,
						}),
					);
					item = await this.content.findById(PAGE_COLLECTION, created.item.id);
				}
				if (!item) throw new Error("Migration entry was not created");
				await this.mappings.put(slug, {
					id: item.id,
					complete: false,
					sourceRevision: original!.revision,
				});
				let current = unwrap(await this.host.handleContentGet(PAGE_COLLECTION, item.id));
				if (source.published && item.status !== "published") {
					const expected = await this.validateInput(source.published);
					if (JSON.stringify((await this.read(slug, item.id)).draft) !== JSON.stringify(expected))
						throw new PluginRouteError(
							"CONFLICT",
							"Incomplete migration content changed; inspect before retrying.",
							409,
						);
					unwrap(
						await this.mutations.publish(PAGE_COLLECTION, item.id, {
							_rev: current._rev,
							actor: this.actor,
							origin: { source: "visual-editor" },
						}),
					);
					current = unwrap(await this.host.handleContentGet(PAGE_COLLECTION, item.id));
				}
				const draft = await this.validateInput(source.draft);
				const imported = await this.read(slug, item.id);
				if (JSON.stringify(imported.draft) !== JSON.stringify(draft))
					unwrap(
						await this.host.handleContentUpdate(PAGE_COLLECTION, item.id, {
							data: { ...draft },
							seo: { title: draft.title, description: draft.description },
							_rev: current._rev,
							actor: this.actor,
						}),
					);
				const verified = await this.read(slug, item.id);
				if (
					JSON.stringify(verified.draft) !== JSON.stringify(draft) ||
					JSON.stringify(verified.published) !==
						JSON.stringify(source.published ? await this.validateInput(source.published) : null)
				)
					throw new Error("Migrated snapshots do not match the source");
				await this.mappings.put(slug, {
					id: item.id,
					complete: true,
					sourceRevision: original!.revision,
				});
			}
			cursor = batch.cursor;
		} while (cursor);
		await this.migration.put(MIGRATION_KEY, { ready: true, owner: "plugin-puck" });
		return { ready: true };
	}
}
