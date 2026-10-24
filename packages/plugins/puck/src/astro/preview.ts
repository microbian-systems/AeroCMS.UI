import type { APIContext } from "astro";

import type { VisualDocument } from "../core/document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import type { VisualPage } from "../core/pages.js";
import { pageAddress } from "../core/routing.js";
import type { SiteSection } from "../core/site.js";
import type { PageTheme } from "../core/theme.js";
import { handleNativeRequest } from "./api.js";
const PAGE_ID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

export interface VisualPreview {
	page: VisualPage["draft"];
	sections: { header: VisualDocument | null; footer: VisualDocument | null };
	theme: PageTheme | null;
	sharedDrafts: boolean;
}

export const previewHeaders = {
	"Cache-Control": "private, no-store, max-age=0",
	"X-Robots-Tag": "noindex, nofollow, noarchive",
	"Referrer-Policy": "no-referrer",
	Vary: "Cookie",
};

/** Resolve saved drafts through the same activation and permission checks as the editor. */
export async function resolveVisualPreview(
	context: Pick<APIContext, "locals" | "request" | "url" | "params" | "cache"> & {
		response: { headers: Headers };
	},
	extensions: PuckExtensions = NO_EXTENSIONS,
): Promise<VisualPreview | Response> {
	for (const [name, value] of Object.entries(previewHeaders))
		context.response.headers.set(name, value);
	if (context.cache?.enabled) context.cache.set(false);
	const fail = (status: number, message: string) =>
		new Response(message, { status, headers: previewHeaders });
	if (context.request.method !== "GET" && context.request.method !== "HEAD")
		return fail(405, "Unsupported method");
	const id = context.params.id;
	if (!id || !PAGE_ID.test(id)) return fail(404, "Preview not found");
	const shared = context.url.searchParams.get("shared") ?? "published";
	if (shared !== "published" && shared !== "draft") return fail(400, "Invalid preview selection");
	const read = async (path: string) => {
		const host = context.locals as {
			emdash?: Parameters<typeof handleNativeRequest>[0];
			user?: Parameters<typeof handleNativeRequest>[2];
		};
		const request = new Request(new URL(`/_emdash/api/plugins/plugin-puck/${path}`, context.url));
		if (!host.emdash) throw fail(503, "EmDash is unavailable");
		const response = await handleNativeRequest(
			host.emdash,
			request,
			host.user,
			context.cache,
			extensions,
		);
		if (!response.ok)
			throw fail(
				response.status,
				"Preview unavailable. Sign in with visual-page editing access and check that the page exists.",
			);
		return (await response.json()).data;
	};
	try {
		const saved = (await read(`page?id=${id}`)) as VisualPage;
		const page = { ...saved.draft, path: pageAddress(saved.slug, saved.draft)! };
		const sharedDrafts = shared === "draft";
		const section = async (kind: "header" | "footer" | "theme") => {
			const value = (await read(`site-section?kind=${kind}`)) as SiteSection;
			return sharedDrafts ? (value.id ? value.draft : null) : value.published;
		};
		const [header, footer] =
			page.shell === "shared"
				? await Promise.all([section("header"), section("footer")])
				: [null, null];
		const inherits = [page.document, header, footer].some((document) => document?.theme.site);
		const theme = inherits ? ((await section("theme"))?.theme ?? null) : null;
		return { page, sections: { header, footer }, theme, sharedDrafts };
	} catch (error) {
		if (error instanceof Response) return error;
		console.error("Puck full-page preview failed", error);
		return fail(500, "Preview unavailable");
	}
}
