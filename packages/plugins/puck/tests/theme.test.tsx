import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { emptyDocument, parseDocument } from "../src/core/document.js";
import { publicPagePath } from "../src/core/public-url.js";
import { LEGACY_THEME, THEME_PRESETS } from "../src/core/theme.js";

describe("document upgrades and page themes", () => {
	it.each(["page", "fragment"] as const)(
		"upgrades a version 1 %s without mutating or losing nested content",
		(componentSet) => {
			const old = {
				version: 1,
				componentSet,
				data: {
					root: { props: {} },
					content: [
						{
							type: "Columns",
							props: {
								id: "columns-1",
								columns: "2",
								content: [{ type: "Text", props: { id: "text-1", text: "Existing content" } }],
							},
						},
					],
				},
			};
			const original = JSON.stringify(old);
			const upgraded = parseDocument(old);
			expect(upgraded.version).toBe(2);
			expect(upgraded.data).toEqual(old.data);
			expect(upgraded.theme).toEqual(LEGACY_THEME);
			expect(parseDocument(upgraded)).toEqual(upgraded);
			expect(JSON.stringify(old)).toBe(original);
			expect(renderToStaticMarkup(<Renderer document={old} />)).toEqual(
				renderToStaticMarkup(<Renderer document={upgraded} />),
			);
			expect(renderToStaticMarkup(<Renderer document={old} />)).toContain("Existing content");
		},
	);
	it("renders selected theme values through the shared renderer", () => {
		const doc = emptyDocument();
		doc.theme = { ...THEME_PRESETS.dark, headingFont: "serif", contentWidth: 960 };
		doc.data.content = [{ type: "Hero", props: { id: "hero", title: "Theme", text: "Text" } }];
		const html = renderToStaticMarkup(<Renderer document={doc} />);
		expect(html).toContain("--puck-page-background:#111827");
		expect(html).toContain("--puck-page-width:960px");
		expect(html).toContain("Georgia");
		expect(parseDocument(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
	});
	it.each([
		{ accent: "url(https://example.com/track)" },
		{ text: "red;display:none" },
		{ surface: "#123" },
		{ bodyFont: "external-font" },
		{ contentWidth: 9000 },
		{ contentWidth: 320.5 },
		{ contentWidth: "960" },
		{ css: "body{}" },
		{ accent: undefined },
	])("rejects invalid theme properties: %j", (change) => {
		const doc = emptyDocument();
		expect(() => parseDocument({ ...doc, theme: { ...doc.theme, ...change } })).toThrow();
	});
	it("rejects missing themes and future versions without rewriting their payloads", () => {
		const doc = { ...emptyDocument(), version: 42 };
		const original = JSON.stringify(doc);
		expect(() => parseDocument(doc)).toThrow(/compatible plugin/);
		expect(JSON.stringify(doc)).toBe(original);
		expect(() => parseDocument({ ...emptyDocument(), theme: undefined })).toThrow(/theme/);
	});
	it("uses the demo route and refuses invalid path segments", () => {
		expect(publicPagePath("test")).toBe("/visual/test");
		for (const slug of ["", "../admin", "a/b", "//evil", "Test", "a".repeat(101)])
			expect(publicPagePath(slug)).toBeNull();
	});
});
