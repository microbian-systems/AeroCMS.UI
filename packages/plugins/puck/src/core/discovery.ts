import {
	ContentRepository,
	FTSManager,
	SchemaRegistry,
	PluginStorageRepository,
	PluginRouteError,
} from "emdash";
import { sql } from "kysely";

import { PAGE_COLLECTION } from "./constants.js";
import type { ContentHost } from "./content-pages.js";
import { parseDocument } from "./document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
import { readRouting } from "./routing.js";
import { extractPageText } from "./search-text.js";

export const DISCOVERY_KEY = "discovery-v1";

/** Admin-triggered, resumable index setup; authored columns and revision pointers are never rewritten. */
export async function setupDiscovery(
	host: ContentHost,
	extensions: PuckExtensions = NO_EXTENSIONS,
) {
	const state = new PluginStorageRepository<{ ready: boolean }>(
		host.db,
		"plugin-puck",
		"migration",
		[],
	);
	const locks = new PluginStorageRepository<{ owner: string }>(host.db, "plugin-puck", "locks", []);
	const lock = await locks.compareAndSet(DISCOVERY_KEY, null, { owner: crypto.randomUUID() });
	if (!lock.applied) throw new PluginRouteError("CONFLICT", "Discovery setup is running", 409);
	try {
		const schema = new SchemaRegistry(host.db);
		if (!(await schema.getField(PAGE_COLLECTION, "search_text")))
			await schema.createField(PAGE_COLLECTION, {
				slug: "search_text",
				label: "Search text",
				type: "text",
				searchable: true,
			});
		for (const field of ["title", "description"]) {
			if (!(await schema.getField(PAGE_COLLECTION, field))?.searchable)
				await schema.updateField(PAGE_COLLECTION, field, { searchable: true });
		}
		const content = new ContentRepository(host.db);
		let cursor: string | undefined;
		let count = 0;
		do {
			const batch = await content.findMany(PAGE_COLLECTION, { limit: 50, cursor });
			for (const item of batch.items) {
				const text = extractPageText(parseDocument(item.data.document, "page", extensions));
				const result =
					await sql`UPDATE ec_puck_pages SET search_text = ${text} WHERE id = ${item.id} AND version = ${item.version}`.execute(
						host.db,
					);
				if (Number(result.numAffectedRows) !== 1)
					throw new PluginRouteError(
						"CONFLICT",
						"A page changed during indexing. Retry setup.",
						409,
					);
				const routing = readRouting(item.data.routing);
				if (routing && item.status === "published") {
					// Older publications did not materialize their routed address in the SEO table.
					await sql`INSERT INTO _emdash_seo (collection, content_id, seo_canonical)
						SELECT ${PAGE_COLLECTION}, id, ${routing.path} FROM ec_puck_pages
						WHERE id = ${item.id} AND version = ${item.version}
							AND status = 'published' AND deleted_at IS NULL
						ON CONFLICT (collection, content_id) DO UPDATE SET seo_canonical = excluded.seo_canonical
						WHERE _emdash_seo.seo_canonical IS NULL OR _emdash_seo.seo_canonical = ''`.execute(
						host.db,
					);
				}
				count++;
			}
			cursor = batch.nextCursor;
		} while (cursor);
		await new FTSManager(host.db).enableSearch(PAGE_COLLECTION, {
			weights: { title: 5, description: 2, search_text: 1 },
		});
		await state.put(DISCOVERY_KEY, { ready: true });
		return { ready: true, indexed: count };
	} finally {
		await locks.compareAndDelete(DISCOVERY_KEY, lock.revision);
	}
}
