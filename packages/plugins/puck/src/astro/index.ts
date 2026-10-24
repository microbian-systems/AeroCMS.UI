import { getPublicPluginApiRouteHandler } from "emdash/plugin-utils";

import { parseDocument } from "../core/document.js";
import type { VisualDocument } from "../core/document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import type { PageDraft } from "../core/pages.js";
import { publicPagePath } from "../core/public-url.js";
import { validPathSyntax } from "../core/routing.js";
import { parseShell, parseSiteDocument } from "../core/site.js";
export { default as PuckContent } from "./PuckContent.astro";
export { default as PuckFieldContent } from "./PuckFieldContent.astro";
export { protectEntryPreview } from "./field-preview.js";
export { protectContentQueries } from "./query-cache.js";
export { resolveVisualPreview, type VisualPreview } from "./preview.js";
export { default as PreviewNotice } from "./PreviewNotice.astro";
export type { PageDraft } from "../core/pages.js";
export { visualSeo } from "./seo.js";

/** Read only the published snapshot through EmDash's activation-aware public boundary. */
export async function getVisualPageAtPath(
	locals: Parameters<typeof getPublicPluginApiRouteHandler>[0],
	path: string,
	url: URL,
	extensions: PuckExtensions = NO_EXTENSIONS,
): Promise<PageDraft | null> {
	if (!validPathSyntax(path)) return null;
	const handler = getPublicPluginApiRouteHandler(locals);
	if (!handler) return null;
	const requestUrl = new URL(
		`/_emdash/api/plugins/plugin-puck/page-public?path=${encodeURIComponent(path)}`,
		url,
	);
	const response = await handler("plugin-puck", "GET", "/page-public", new Request(requestUrl));
	if (!response.success) return null;
	const value = response.data as PageDraft;
	return {
		...(value.seo ? { seo: value.seo } : {}),
		...(value.path ? { path: value.path } : {}),
		...(value.shell ? { shell: parseShell(value.shell) } : {}),
		title: value.title,
		description: value.description,
		document: parseDocument(value.document, "page", extensions),
	};
}

/** Call only for pages opting into the shared shell; legacy pages add no section queries. */
export async function getSharedSiteSections(
	locals: Parameters<typeof getPublicPluginApiRouteHandler>[0],
	url: URL,
	extensions: PuckExtensions = NO_EXTENSIONS,
): Promise<{ header: VisualDocument | null; footer: VisualDocument | null }> {
	const empty = { header: null, footer: null };
	const handler = getPublicPluginApiRouteHandler(locals);
	if (!handler) return empty;
	const response = await handler(
		"plugin-puck",
		"GET",
		"/site-public",
		new Request(new URL("/_emdash/api/plugins/plugin-puck/site-public", url)),
	);
	if (!response.success) return empty;
	const value = response.data as { header: unknown; footer: unknown };
	return {
		header: value.header ? parseSiteDocument(value.header, extensions) : null,
		footer: value.footer ? parseSiteDocument(value.footer, extensions) : null,
	};
}

/** Compatibility lookup by the original slug, even after the published address changes. */
export async function getVisualPage(
	locals: Parameters<typeof getVisualPageAtPath>[0],
	slug: string,
	url: URL,
	extensions: PuckExtensions = NO_EXTENSIONS,
): Promise<PageDraft | null> {
	const path = publicPagePath(slug);
	return path ? getVisualPageAtPath(locals, path, url, extensions) : null;
}

/** Redirect aliases and trailing slashes directly to the current published address. */
export async function resolveVisualPath(
	locals: Parameters<typeof getVisualPageAtPath>[0],
	url: URL,
	extensions: PuckExtensions = NO_EXTENSIONS,
): Promise<{ page: PageDraft | null; redirect: string | null }> {
	const path =
		url.pathname.endsWith("/") && url.pathname !== "/" ? url.pathname.slice(0, -1) : url.pathname;
	const page = await getVisualPageAtPath(locals, path, url, extensions);
	const canonical = page?.path ?? path;
	return {
		page,
		redirect: page && canonical !== url.pathname ? `${canonical}${url.search}` : null,
	};
}

export async function resolveVisualPage(
	locals: Parameters<typeof getVisualPage>[0],
	slug: string,
	url: URL,
	extensions: PuckExtensions = NO_EXTENSIONS,
): Promise<{ page: PageDraft | null; redirect: string | null }> {
	const page = await getVisualPage(locals, slug, url, extensions);
	const canonical = page?.path ?? publicPagePath(slug);
	return {
		page,
		redirect: page && canonical && canonical !== url.pathname ? `${canonical}${url.search}` : null,
	};
}
