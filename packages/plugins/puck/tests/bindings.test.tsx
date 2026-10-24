import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EntryBindings } from "../src/components/EntryBindings.js";
import { Renderer } from "../src/components/Renderer.js";
import { parseBindings, resolveBoundProps } from "../src/core/bindings.js";
import { emptyDocument, parseDocument, resolveImages } from "../src/core/document.js";
import { fromEditorData, toEditorData } from "../src/core/editor-data.js";
import { entryFieldDocument } from "../src/core/field-content.js";

function fragment() {
	const document = emptyDocument("fragment");
	document.data.content = [
		{
			type: "Section",
			props: {
				id: "section",
				content: [
					{
						type: "Heading",
						props: {
							id: "heading",
							text: "Authored fallback",
							level: "h2",
							bindings: { text: "title" },
						},
					},
					{
						type: "Button",
						props: {
							id: "link",
							label: "Read more",
							href: "/fallback",
							bindings: { href: "website" },
						},
					},
				],
			},
		},
	];
	return document;
}

describe("entry field bindings", () => {
	it("resolves nested blocks only from host-exposed fields without changing stored values", () => {
		const visual = fragment();
		const before = JSON.stringify(visual);
		const entry = {
			data: { visual, title: "Published title", website: "/published", privateNote: "secret" },
		};
		const resolved = entryFieldDocument(entry, "visual", undefined, ["title"]);
		const html = renderToStaticMarkup(<Renderer document={resolved} />);
		expect(html).toContain("Published title");
		expect(html).toContain('href="/fallback"');
		expect(html).not.toContain("secret");
		expect(JSON.stringify(visual)).toBe(before);
		expect(fromEditorData(visual, toEditorData(visual))).toEqual(visual);
	});
	it("renders editor entry values while keeping authored props intact", () => {
		const visual = fragment();
		const html = renderToStaticMarkup(
			<EntryBindings.Provider value={{ title: "Draft <script>" }}>
				<Renderer document={visual} />
			</EntryBindings.Provider>,
		);
		expect(html).toContain("Draft &lt;script&gt;");
		expect(JSON.stringify(visual)).toContain("Authored fallback");
		expect(JSON.stringify(visual)).not.toContain("Draft");
	});
	it("falls back for absent, incompatible, oversized and unsafe values", () => {
		const props = { text: "Fallback", bindings: { text: "title" } };
		for (const values of [
			{},
			{ title: null },
			{ title: {} },
			{ title: "x".repeat(501) },
			Object.create({ title: "Inherited" }),
		])
			expect(resolveBoundProps("Heading", props, values).text).toBe("Fallback");
		expect(resolveBoundProps("Heading", props, { title: 0 }).text).toBe("0");
		expect(resolveBoundProps("Heading", props, { title: "" }).text).toBe("");
		for (const href of ["javascript:alert(1)", "//evil.test", "https://user:pass@example.com"])
			expect(
				resolveBoundProps("Button", { href: "/safe", bindings: { href: "link" } }, { link: href })
					.href,
			).toBe("/safe");
	});
	it("rejects unsupported targets, nested paths and prototype selectors", () => {
		for (const binding of [
			{ level: "title" },
			{ text: "author.password" },
			{ text: "__proto__" },
			{ text: "constructor" },
		])
			expect(() => parseBindings(binding, "Heading")).toThrow();
		const visual = fragment();
		visual.data.content[0]!.props.bindings = { content: "title" };
		expect(() => parseDocument(visual)).toThrow("Invalid field binding");
	});
	it("resolves bound media IDs through the authoritative media lookup", async () => {
		const visual = emptyDocument("fragment");
		visual.data.content = [
			{
				type: "Image",
				props: {
					id: "image",
					image: { id: "", url: "" },
					alt: "Cover",
					bindings: { image: "cover" },
				},
			},
		];
		const resolved = entryFieldDocument(
			{ data: { visual, cover: { id: "asset", src: "https://untrusted.test/forged.png" } } },
			"visual",
			undefined,
			["cover"],
		);
		const final = await resolveImages(resolved!, async (id) =>
			id === "asset" ? { url: "/media/asset.png", mimeType: "image/png" } : null,
		);
		const html = renderToStaticMarkup(<Renderer document={final} />);
		expect(html).toContain("/media/asset.png");
		expect(html).not.toContain("untrusted");
	});
	it("keeps published and draft entry values independent", () => {
		const visual = fragment();
		const publicDoc = entryFieldDocument(
			{ data: { visual, title: "Public" } },
			"visual",
			undefined,
			["title"],
		);
		const draftDoc = entryFieldDocument(
			{ data: { visual, title: "Private" } },
			"visual",
			undefined,
			["title"],
		);
		expect(renderToStaticMarkup(<Renderer document={publicDoc} />)).not.toContain("Private");
		expect(renderToStaticMarkup(<Renderer document={draftDoc} />)).toContain("Private");
	});
});
