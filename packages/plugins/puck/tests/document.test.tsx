import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { emptyDocument, parseDocument, resolveImages, safeUrl } from "../src/core/document.js";

describe("visual document boundary", () => {
	it("renders nested slots on the server and escapes user text", () => {
		const doc = emptyDocument();
		doc.data.content = [
			{
				type: "Columns",
				props: {
					id: "columns-1",
					columns: "2",
					content: [{ type: "Text", props: { id: "text-1", text: '<script>alert("x")</script>' } }],
				},
			},
		];
		const html = renderToStaticMarkup(<Renderer document={doc} />);
		expect(html).toContain("&lt;script&gt;");
		expect(html).toContain("puck-columns");
		expect(html).not.toContain("<script");
	});
	it.each([
		"javascript:alert(1)",
		"data:text/html,evil",
		"//evil.test/x",
		"/\\evil.test",
		" https://example.com",
		"java\nscript:alert(1)",
	])("rejects unsafe URL %s", (url) => {
		expect(() => safeUrl(url)).toThrow();
	});
	it("rejects unknown versions, unknown components, extra props and duplicate IDs", () => {
		expect(() => parseDocument({ ...emptyDocument(), version: 999 })).toThrow(/version/);
		const doc = emptyDocument();
		doc.data.content = [{ type: "Text", props: { id: "text-1", text: "Hello" } }];
		expect(() =>
			parseDocument({
				...doc,
				data: { ...doc.data, content: [{ type: "Script", props: { id: "a" } }] },
			}),
		).toThrow(/component/);
		expect(() =>
			parseDocument({
				...doc,
				data: {
					...doc.data,
					content: [{ type: "Text", props: { id: "a", text: "hi", html: "evil" } }],
				},
			}),
		).toThrow(/property/);
		doc.data.content.push(doc.data.content[0]);
		expect(() => parseDocument(doc)).toThrow(/unique/);
	});
	it("separates fragment and page component sets", () => {
		const doc = emptyDocument("fragment");
		doc.data.content = [{ type: "Hero", props: { id: "hero-1", title: "Hero", text: "" } }];
		expect(() => parseDocument(doc, "fragment")).toThrow(/component/);
		expect(() => parseDocument(emptyDocument(), "fragment")).toThrow(/fragment/);
	});
	it("bounds document size, component count and nesting", () => {
		const doc = emptyDocument();
		doc.data.content = Array.from({ length: 201 }, (_, i) => ({
			type: "Text",
			props: { id: `text-${i}`, text: "x" },
		}));
		expect(() => parseDocument(doc)).toThrow(/200/);
		expect(() => parseDocument({ ...emptyDocument(), padding: "x".repeat(1_000_001) })).toThrow(
			/1 MB/,
		);
		let content: unknown[] = [];
		for (let i = 0; i < 10; i++)
			content = [{ type: "Columns", props: { id: `col-${i}`, columns: "2", content } }];
		expect(() =>
			parseDocument({ ...emptyDocument(), data: { root: { props: {} }, content } }),
		).toThrow(/nested/);
	});
	it("resolves media IDs and replaces untrusted URLs without mutating editor data", async () => {
		const doc = emptyDocument();
		doc.data.content = [
			{
				type: "Image",
				props: {
					id: "image-1",
					image: { id: "media-1", url: "https://untrusted.example/pic" },
					alt: "A tree",
				},
			},
		];
		const resolved = await resolveImages(doc, async () => ({
			url: "/_emdash/api/media/file/tree.png",
			mimeType: "image/png",
		}));
		expect(JSON.stringify(resolved)).toContain("/_emdash/api/media/file/tree.png");
		expect(JSON.stringify(doc)).toContain("untrusted.example");
		await expect(resolveImages(doc, async () => null)).rejects.toThrow(/missing/);
		await expect(
			resolveImages(doc, async () => ({ url: "/file", mimeType: "text/html" })),
		).rejects.toThrow(/not an image/);
	});
});
