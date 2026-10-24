import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { emptyDocument, parseDocument } from "../src/core/document.js";
import { menuReferences } from "../src/core/navigation.js";
import { THEME_PRESETS } from "../src/core/theme.js";
it("uses published global theme only after opt-in and retains saved fallback values", () => {
	const doc = emptyDocument();
	const original = structuredClone(doc);
	const local = renderToStaticMarkup(<Renderer document={doc} />);
	expect(
		renderToStaticMarkup(<Renderer document={doc} runtime={{ theme: THEME_PRESETS.dark }} />),
	).toBe(local);
	doc.theme.site = true;
	const html = renderToStaticMarkup(
		<Renderer document={doc} runtime={{ theme: THEME_PRESETS.dark }} />,
	);
	expect(html).toContain("--puck-page-background:#111827");
	expect(renderToStaticMarkup(<Renderer document={doc} runtime={{ theme: null }} />)).toBe(local);
	expect(doc.theme.background).toBe(original.theme.background);
	expect(parseDocument(doc).theme.site).toBe(true);
	expect(() => parseDocument({ ...doc, theme: { ...doc.theme, site: false } })).toThrow();
});
it("resolves menu references at render time without copying items and handles unsafe or missing links", () => {
	const doc = emptyDocument();
	doc.data.content = [
		{
			type: "Navigation",
			props: {
				id: "nav",
				menu: "primary",
				label: "Main navigation",
				mobileLabel: "Menu",
				layout: "horizontal",
			},
		},
	];
	const stored = JSON.stringify(doc);
	const menu = {
		id: "menu",
		name: "primary",
		label: "Primary",
		locale: "en",
		translationGroup: null,
		items: [
			{
				id: "parent",
				label: "About",
				url: "/about",
				target: "_blank",
				children: [{ id: "child", label: "Contact", url: "/contact", children: [] }],
			},
			{ id: "bad", label: "Unsafe", url: "javascript:alert(1)", children: [] },
		],
	};
	const html = renderToStaticMarkup(
		<Renderer document={doc} runtime={{ menus: { primary: menu } }} />,
	);
	expect(html).toContain('href="/contact"');
	expect(html).toContain('rel="noopener noreferrer"');
	expect(html).not.toContain("javascript:");
	expect(renderToStaticMarkup(<Renderer document={doc} />)).not.toContain("href=");
	menu.items[0]!.url = "/about-us";
	expect(
		renderToStaticMarkup(<Renderer document={doc} runtime={{ menus: { primary: menu } }} />),
	).toContain('href="/about-us"');
	expect(JSON.stringify(doc)).toBe(stored);
	expect(menuReferences(doc)).toEqual(["primary"]);
	expect(() =>
		parseDocument({
			...doc,
			data: {
				...doc.data,
				content: [
					{ ...doc.data.content[0], props: { ...doc.data.content[0]!.props, items: menu.items } },
				],
			},
		}),
	).toThrow();
});
