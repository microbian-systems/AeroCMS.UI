import type { ContentSeo } from "emdash";
import { z } from "zod";

import type { PageDraft } from "./pages.js";

const UNSAFE_URL = /[\s\\]/;
const HTTP_URL = /^https?:\/\//;

export const pageSeoSchema = z
	.object({
		title: z.string().max(200).default(""),
		canonical: z
			.string()
			.max(2000)
			.refine((value) => {
				if (!value) return true;
				if (UNSAFE_URL.test(value) || value.includes("#")) return false;
				try {
					const url = new URL(value, "https://example.invalid");
					return (
						((value.startsWith("/") && !value.startsWith("//")) || HTTP_URL.test(value)) &&
						["http:", "https:"].includes(url.protocol) &&
						!url.username &&
						!url.password
					);
				} catch {
					return false;
				}
			}, "Use an HTTP(S) URL or root-relative path without a fragment.")
			.default(""),
		image: z
			.object({ id: z.string().max(200), url: z.string().max(2000) })
			.default({ id: "", url: "" }),
		noIndex: z.boolean().default(false),
	})
	.strict();
export type PageSeo = z.infer<typeof pageSeoSchema>;
export const emptyPageSeo = (): PageSeo => ({
	title: "",
	canonical: "",
	image: { id: "", url: "" },
	noIndex: false,
});

export function contentSeo(page: PageDraft, path?: string): ContentSeo {
	return {
		title: page.seo?.title || page.title,
		description: page.description,
		image: page.seo?.image.url || null,
		canonical: page.seo?.canonical || path || page.path || null,
		noIndex: page.seo?.noIndex ?? false,
	};
}
