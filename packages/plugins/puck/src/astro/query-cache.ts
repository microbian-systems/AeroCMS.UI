import type { APIContext } from "astro";

import { parseDocument } from "../core/document.js";
import type { PuckExtensions } from "../core/extensions.js";
import { queryReferences } from "../core/query-references.js";

/** Call in page frontmatter, after applying entry cache hints and before rendering. */
export function protectContentQueries(
	context: Pick<APIContext, "cache"> & { response: { headers: Headers } },
	value: unknown,
	extensions?: PuckExtensions,
) {
	if (
		value == null ||
		!queryReferences(parseDocument(value, undefined, extensions), extensions).length
	)
		return;
	const cacheControl = context.response.headers.get("Cache-Control");
	context.response.headers.set(
		"Cache-Control",
		cacheControl?.includes("private") ? "private, no-store" : "no-store",
	);
	if (context.cache?.enabled) context.cache.set(false);
}
