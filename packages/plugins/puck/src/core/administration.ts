import { ContentRepository, PluginRouteError } from "emdash";
import { sql } from "kysely";

import { EmDashContentAdapter, encodeContentRevision } from "../host/content.js";
import { PAGE_COLLECTION, type PageMapping } from "./constants.js";
import type { ContentPages, ContentHost } from "./content-pages.js";
import { NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
import { pageAddress, newPagePath, type RoutingPolicy } from "./routing.js";
import { insertTemplate } from "./templates.js";

export type PageFilter = "all" | "published" | "draft" | "trash";
interface AdministrationRow extends Record<string, unknown> {
	id: string;
	slug: string;
	title: string | null;
	status: string;
	version: number;
	updated_at: string;
	deleted_at: string | null;
	draft_revision_id: string | null;
	draft_data: unknown;
	mapping_data: unknown;
}
export interface PageSummary {
	id: string;
	slug: string;
	title: string;
	path: string;
	published: boolean;
	updatedAt: string;
	revision: string;
	deletedAt: string | null;
	draftShared: boolean;
	liveShared: boolean;
	draftTheme: boolean;
	liveTheme: boolean;
}
function record(value: unknown): Record<string, unknown> {
	const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
	return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
}
function sharedTheme(value: unknown) {
	return record(record(value).theme).site === true;
}

/** Administration scans bounded batches, including private draft metadata without parsing block documents. */
export class PageAdministration {
	constructor(
		private host: ContentHost,
		private pages: ContentPages,
		private routing: RoutingPolicy,
		private extensions: PuckExtensions = NO_EXTENSIONS,
	) {}
	async list(options: { cursor?: string; search?: string; status?: PageFilter } = {}) {
		await this.pages.requireReady();
		const status = options.status ?? "all";
		const search = (options.search ?? "").trim().toLocaleLowerCase();
		const items: PageSummary[] = [];
		let after = options.cursor;
		for (;;) {
			const rows = (
				await sql<AdministrationRow>`
    SELECT p.*, r.data AS draft_data, m.data AS mapping_data
    FROM ec_puck_pages p
    JOIN _plugin_storage m ON m.plugin_id = 'plugin-puck' AND m.collection = 'contentPages' AND m.id = p.slug
    LEFT JOIN revisions r ON r.id = p.draft_revision_id AND r.collection = ${PAGE_COLLECTION} AND r.entry_id = p.id
    WHERE ${status === "trash" ? sql`p.deleted_at IS NOT NULL` : sql`p.deleted_at IS NULL`}
    ${status === "published" ? sql`AND p.status = 'published'` : status === "draft" ? sql`AND p.status <> 'published'` : sql``}
    ${after ? sql`AND p.id < ${after}` : sql``}
    ORDER BY p.id DESC LIMIT 100
   `.execute(this.host.db)
			).rows;
			for (const row of rows) {
				const mapping = record(row.mapping_data);
				if (!mapping.complete || mapping.id !== row.id) continue;
				const draft = row.draft_revision_id ? record(row.draft_data) : row;
				const slug = String(row.slug);
				const title = typeof draft.title === "string" ? draft.title : String(row.title ?? slug);
				const livePath = pageAddress(slug, {
					path: record(row.routing).path as string | undefined,
				})!;
				const draftPath = pageAddress(slug, {
					path: record(draft.routing).path as string | undefined,
				})!;
				if (
					search &&
					![title, String(row.title ?? ""), slug, livePath, draftPath].some((value) =>
						value.toLocaleLowerCase().includes(search),
					)
				)
					continue;
				const published = row.status === "published" && !row.deleted_at;
				items.push({
					id: String(row.id),
					slug,
					title,
					path: published ? livePath : draftPath,
					published,
					updatedAt: String(row.updated_at),
					deletedAt: row.deleted_at ? String(row.deleted_at) : null,
					revision: encodeContentRevision({
						version: Number(row.version),
						updatedAt: String(row.updated_at),
					}),
					draftShared: draft.site_shell === "shared",
					liveShared: published && row.site_shell === "shared",
					draftTheme: sharedTheme(draft.document),
					liveTheme: published && sharedTheme(row.document),
				});
				if (items.length === 51) return { items: items.slice(0, 50), cursor: items[49]!.id };
			}
			if (rows.length < 100) return { items, cursor: undefined };
			after = String(rows.at(-1)!.id);
		}
	}
	async duplicate(id: string, revision: string, slug: string, title: string) {
		const source = await this.pages.get(id);
		if (source.revision !== revision)
			throw new PluginRouteError("CONFLICT", "Page changed; reload before duplicating", 409);
		const target = structuredClone(source.draft.document);
		target.data.content = [];
		const draft = {
			...source.draft,
			title,
			path: newPagePath(slug, this.routing)!,
			document: insertTemplate(
				target,
				{ kind: "page", document: source.draft.document },
				this.extensions,
			),
			...(source.draft.seo ? { seo: { ...source.draft.seo, canonical: "" } } : {}),
		};
		return this.pages.write(slug, null, draft);
	}
	async trashed(id: string, revision: string) {
		await this.pages.requireReady();
		const item = await new ContentRepository(this.host.db).findByIdIncludingTrashed(
			PAGE_COLLECTION,
			id,
		);
		const mapping: PageMapping | null = item?.slug
			? await this.pages.mappings.get(item.slug)
			: null;
		if (!item?.deletedAt || !mapping?.complete || mapping.id !== id)
			throw new PluginRouteError("NOT_FOUND", "Trashed visual page not found", 404);
		if (encodeContentRevision(item) !== revision)
			throw new PluginRouteError(
				"CONFLICT",
				"Page changed; refresh the list before continuing",
				409,
			);
		return item;
	}
	async restore(id: string, revision: string) {
		await this.trashed(id, revision);
		const result = await new EmDashContentAdapter(this.host).restore(PAGE_COLLECTION, id, revision);
		if (!result.success)
			throw new PluginRouteError(
				result.error!.code,
				result.error!.message,
				result.error!.code === "CONFLICT" ? 409 : 400,
			);
		return this.pages.get(id);
	}
	async purge(id: string, revision: string, confirmation: string) {
		const item = await this.trashed(id, revision);
		if (confirmation !== item.slug)
			throw new PluginRouteError(
				"CONFIRMATION_REQUIRED",
				"Enter the page slug to permanently delete it",
				400,
			);
		const result = await new EmDashContentAdapter(this.host).purge(PAGE_COLLECTION, id, revision);
		if (!result.success)
			throw new PluginRouteError(
				result.error!.code,
				result.error!.message,
				result.error!.code === "CONFLICT" ? 409 : 400,
			);
		return { deleted: true, id };
	}
}
