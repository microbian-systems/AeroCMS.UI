import { getSeoMeta } from "emdash/seo";

import type { PageDraft } from "../core/pages.js";
import { contentSeo } from "../core/seo.js";

export function visualSeo(page: PageDraft, url: URL, preview = false) {
	const meta = getSeoMeta(
		{ data: {}, seo: contentSeo(page, page.path ?? (preview ? undefined : url.pathname)) },
		{ siteUrl: url.origin },
	);
	return { ...meta, robots: preview ? "noindex,nofollow,noarchive" : meta.robots };
}
