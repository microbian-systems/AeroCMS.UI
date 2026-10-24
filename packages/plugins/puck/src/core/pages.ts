import type { StorageCollection } from "emdash";
import { PluginRouteError } from "emdash";

import type { VisualDocument } from "./document.js";

export interface PageDraft {
	seo?: import("./seo.js").PageSeo;
	shell?: import("./site.js").PageShell;
	path?: string;
	title: string;
	description: string;
	document: VisualDocument;
}
export interface VisualPage {
	id?: string;
	slug: string;
	draft: PageDraft;
	published: PageDraft | null;
	createdAt: string;
	updatedAt: string;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function validSlug(slug: string): boolean {
	return SLUG.test(slug) && slug.length <= 100;
}

export class Pages {
	constructor(private readonly storage: StorageCollection<VisualPage>) {}
	async get(slug: string) {
		const item = await this.storage.getVersioned(slug);
		if (!item) throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
		return { ...item.value, revision: item.revision };
	}
	async list(cursor?: string) {
		const result = await this.storage.query({ orderBy: { updatedAt: "desc" }, limit: 50, cursor });
		return {
			items: result.items.map(({ data }) => ({
				slug: data.slug,
				title: data.draft.title,
				published: !!data.published,
				updatedAt: data.updatedAt,
			})),
			cursor: result.cursor,
			hasMore: result.hasMore,
		};
	}
	async write(slug: string, revision: string | null, draft: PageDraft, publish = false) {
		if (!validSlug(slug))
			throw new PluginRouteError(
				"INVALID_SLUG",
				"Use lowercase letters, numbers and single hyphens",
				400,
			);
		const old = revision === null ? null : await this.get(slug);
		const now = new Date().toISOString();
		const value: VisualPage = {
			slug,
			draft,
			published: publish ? draft : (old?.published ?? null),
			createdAt: old?.createdAt ?? now,
			updatedAt: now,
		};
		const result = await this.storage.compareAndSet(slug, revision, value);
		if (!result.applied)
			throw new PluginRouteError(
				"CONFLICT",
				"This page changed in another editor, or the slug is already used. Reload before saving.",
				409,
			);
		return { ...value, revision: result.revision };
	}
	async unpublish(slug: string, revision: string) {
		const page = await this.get(slug);
		const { revision: _revision, ...value } = page;
		const result = await this.storage.compareAndSet(slug, revision, {
			...value,
			published: null,
			updatedAt: new Date().toISOString(),
		});
		if (!result.applied)
			throw new PluginRouteError("CONFLICT", "Page changed; reload before unpublishing", 409);
		return { ...value, published: null, revision: result.revision };
	}
	async delete(slug: string, revision: string) {
		const result = await this.storage.compareAndDelete(slug, revision);
		if (!result.applied)
			throw new PluginRouteError("CONFLICT", "Page changed; reload before deleting", 409);
		return { deleted: true };
	}
	async public(slug: string) {
		return (await this.storage.get(slug))?.published ?? null;
	}
}
