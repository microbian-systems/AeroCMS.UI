import { describe, expect, it } from "vitest";

import { visualSeo } from "../src/astro/seo.js";
import { emptyDocument } from "../src/core/document.js";
import { extractPageText } from "../src/core/search-text.js";
import { emptyPageSeo, pageSeoSchema } from "../src/core/seo.js";

describe("visual page discovery", () => {
	it("extracts nested authored text without exposing markup, links or configuration", () => {
		const document = emptyDocument();
		document.data.content = [
			{
				type: "Container",
				props: {
					id: "notsearchableid",
					content: [
						{
							type: "RichText",
							props: {
								id: "rich",
								html: "<p>Albatross &amp; <strong>Otter</strong></p><p>Habitat</p><script>secret()</script>",
							},
						},
						{
							type: "Button",
							props: { id: "button", label: "Read more", href: "https://unsearchable.example" },
						},
					],
				},
			},
		];
		expect(extractPageText(document)).toBe("Albatross & Otter Habitat Read more");
	});
	it("resolves core SEO metadata and protects preview even when the page is indexable", () => {
		const page = {
			title: "Heading",
			description: "About otters",
			path: "/otters",
			document: emptyDocument(),
			seo: {
				...emptyPageSeo(),
				title: "Otter guide",
				image: { id: "image", url: "/media/otter.webp" },
			},
		};
		expect(visualSeo(page, new URL("https://example.com/otters?q=ignored"))).toMatchObject({
			title: "Otter guide",
			canonical: "https://example.com/otters",
			ogImage: "https://example.com/media/otter.webp",
			robots: null,
		});
		expect(
			visualSeo(page, new URL("https://example.com/_emdash/puck-preview/id"), true).robots,
		).toContain("noindex");
	});
	it("rejects executable, ambiguous and credential-bearing canonical overrides", () => {
		for (const canonical of [
			"javascript:alert(1)",
			"//evil.example",
			"/\\evil.example",
			"https://name:password@example.com",
			"/path#fragment",
		])
			expect(pageSeoSchema.safeParse({ ...emptyPageSeo(), canonical }).success).toBe(false);
		for (const canonical of ["", "/guide", "https://example.com/guide"])
			expect(pageSeoSchema.safeParse({ ...emptyPageSeo(), canonical }).success).toBe(true);
	});
});
