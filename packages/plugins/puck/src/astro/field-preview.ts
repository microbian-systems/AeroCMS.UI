import type { APIContext } from "astro";

/** Call in page frontmatter before rendering a template containing draft fields. */
export function protectEntryPreview(
	context: Pick<APIContext, "url" | "cache"> & { response: { headers: Headers } },
) {
	if (!context.url.searchParams.has("_preview")) return;
	context.response.headers.set("Cache-Control", "private, no-store");
	context.response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
	context.response.headers.set("Referrer-Policy", "no-referrer");
	if (context.cache?.enabled) context.cache.set(false);
}
