import { PluginRouteError, type StorageCollection } from "emdash";

import type { TemplateContent } from "./templates.js";

export interface SavedTemplate extends TemplateContent {
	id: string;
	name: string;
	active: boolean;
	createdAt: string;
	updatedAt: string;
}
export type TemplateSummary = Pick<SavedTemplate, "id" | "name" | "kind" | "updatedAt">;

export class Templates {
	constructor(private readonly storage: StorageCollection<SavedTemplate>) {}
	async list(cursor?: string) {
		const result = await this.storage.query({
			where: { active: true },
			orderBy: { updatedAt: "desc" },
			limit: 20,
			cursor,
		});
		return {
			...result,
			items: result.items.map(
				({ data: { id, name, kind, updatedAt } }): TemplateSummary => ({
					id,
					name,
					kind,
					updatedAt,
				}),
			),
		};
	}
	async get(id: string) {
		const result = await this.storage.getVersioned(id);
		if (!result?.value.active) throw new PluginRouteError("NOT_FOUND", "Template not found", 404);
		return { ...result.value, revision: result.revision };
	}
	async create(id: string, name: string, content: TemplateContent) {
		const now = new Date().toISOString();
		const value: SavedTemplate = {
			...content,
			id,
			name,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		return this.write(id, null, value);
	}
	async change(id: string, revision: string, update: { name: string } | { active: false }) {
		const { revision: _revision, ...value } = await this.get(id);
		return this.write(id, revision, { ...value, ...update, updatedAt: new Date().toISOString() });
	}
	private async write(id: string, revision: string | null, value: SavedTemplate) {
		const result = await this.storage.compareAndSet(id, revision, value);
		if (!result.applied)
			throw new PluginRouteError(
				"CONFLICT",
				"Template changed; reload the library before trying again",
				409,
			);
		return { ...value, revision: result.revision };
	}
}
