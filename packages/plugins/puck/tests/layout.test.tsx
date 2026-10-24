import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { parseAppearance } from "../src/core/appearance.js";
import { emptyDocument, parseDocument } from "../src/core/document.js";
import { parseLayout } from "../src/core/layout.js";
import { layoutDocument } from "./layout-fixture.js";

describe("nested layouts and responsive documents", () => {
	it("preserves independent column content and responsive values through reorder and serialization", () => {
		const input = layoutDocument();
		const grid = input.data.content[0].props.content[0];
		grid.props.content.reverse();
		const parsed = parseDocument(JSON.parse(JSON.stringify(input)));
		expect(parsed).toEqual(input);
		const html = renderToStaticMarkup(<Renderer document={parsed} />);
		expect(html.indexOf("Second column")).toBeLessThan(html.indexOf("Responsive layout"));
		expect(html).toContain("First action");
		expect(html).toContain("Second action");
		expect(parsed.data.content[0].props.content[0].props.layout.mobile.columns).toBe(1);
	});
	it("leaves old Columns and version 2 payloads unchanged", () => {
		const doc = emptyDocument();
		doc.data.content = [
			{
				type: "Columns",
				props: {
					id: "old",
					columns: "2",
					content: [{ type: "Text", props: { id: "old-text", text: "Keep this content" } }],
				},
			},
		];
		expect(parseDocument(doc)).toEqual(doc);
		expect(parseDocument({ ...doc, version: 1 })).toEqual(doc);
		const html = renderToStaticMarkup(<Renderer document={doc} />);
		expect(html).toContain("Keep this content");
		expect(html).not.toContain("puck-t-");
	});
	it("requires Column children in Grid, including nested grids", () => {
		const input = layoutDocument();
		input.data.content[0].props.content[0].props.content.push({
			type: "Text",
			props: { id: "invalid-child", text: "No" },
		});
		expect(() => parseDocument(input)).toThrow("Grid accepts Column");
	});
	it.each([
		{ tablet: { padding: -1 } },
		{ mobile: { width: 0 } },
		{ tablet: { mobile: { padding: 1 } } },
		{ desktop: { padding: 2 } },
		{ mobile: null },
		{ fontSize: 400 },
		{ lineHeight: 0 },
		{ tablet: { backgroundColor: "url(https://example.com)" } },
	])("rejects invalid responsive appearance %j", (value) =>
		expect(() => parseAppearance(value)).toThrow(),
	);
	it.each([
		{ columns: 0 },
		{ columns: 13 },
		{ mobile: { columns: 1.5 } },
		{ tablet: { gap: -1 } },
		{ mobile: { direction: "row" } },
		{ tablet: { mobile: {} } },
		{ gap: "16px" },
	])("rejects invalid responsive grid layout %j", (value) =>
		expect(() => parseLayout(value, "Grid")).toThrow(),
	);
	it("retains explicit zero overrides and independent inherited properties", () => {
		expect(parseLayout({ gap: 24, tablet: { gap: 0 }, mobile: { columns: 1 } }, "Grid")).toEqual({
			gap: 24,
			tablet: { gap: 0 },
			mobile: { columns: 1 },
		});
		expect(
			parseAppearance({ padding: 24, tablet: { padding: 0 }, mobile: { fontSize: 18 } }),
		).toEqual({ padding: 24, tablet: { padding: 0 }, mobile: { fontSize: 18 } });
	});
});
