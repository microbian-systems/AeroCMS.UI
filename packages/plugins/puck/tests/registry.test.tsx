import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { componentConfig } from "../src/components/config.js";
import { Renderer } from "../src/components/Renderer.js";
import { appearanceStyle, parseAppearance } from "../src/core/appearance.js";
import { emptyDocument, parseDocument, resolveImages } from "../src/core/document.js";
import { allowedBlocks, BLOCK_TYPES, COMPONENTS } from "../src/core/registry.js";

describe("shared component contracts and appearance", () => {
	it("round-trips every palette default through server validation and SSR", () => {
		for (const set of ["page", "fragment"] as const) {
			const config = componentConfig(set);
			for (const type of allowedBlocks(set)) {
				const doc = {
					...emptyDocument(set),
					data: {
						root: { props: {} },
						content: [{ type, props: { id: type, ...COMPONENTS[type].defaultProps } }],
					},
				};
				expect(parseDocument(doc).data).toEqual(doc.data);
				expect(() => renderToStaticMarkup(<Renderer document={doc} />)).not.toThrow();
				expect(config.components[type].render).toBeTypeOf("function");
			}
			expect(config.categories?.content?.components).toEqual(allowedBlocks(set));
		}
		expect(BLOCK_TYPES).toContain("Section");
		expect(allowedBlocks("fragment")).not.toContain("Hero");
	});
	it("preserves legacy markup when appearance is absent or reset", () => {
		const doc = emptyDocument();
		doc.data.content = [{ type: "Button", props: { id: "cta", label: "Read", href: "/" } }];
		const original = renderToStaticMarkup(<Renderer document={doc} />);
		expect(original).toContain('<a class="puck-button" href="/">Read</a>');
		doc.data.content[0].props.appearance = {};
		expect(renderToStaticMarkup(<Renderer document={doc} />)).toBe(original);
	});
	it.each(["start", "center", "end"] as const)(
		"positions images with logical %s alignment",
		(align) => {
			const doc = emptyDocument();
			doc.data.content = [
				{
					type: "Image",
					props: { id: "photo", image: { id: "media", url: "/tree.png" }, alt: "Tree" },
				},
			];
			const original = renderToStaticMarkup(<Renderer document={doc} />);
			doc.data.content[0].props.appearance = {};
			expect(renderToStaticMarkup(<Renderer document={doc} />)).toBe(original);
			doc.data.content[0].props.appearance = { align, width: 50 };
			const html = renderToStaticMarkup(<Renderer document={doc} />);
			expect(html).toContain(`margin-inline-start:${align === "start" ? "0" : "auto"}`);
			expect(html).toContain(`margin-inline-end:${align === "end" ? "0" : "auto"}`);
			expect(html).toContain("inline-size:50%");
		},
	);
	it("renders nested sections with token colors and explicit style overrides", () => {
		const doc = emptyDocument();
		doc.data.content = [
			{
				type: "Section",
				props: {
					id: "section",
					appearance: {
						backgroundColor: "surface",
						padding: 24,
						radius: 16,
						borderWidth: 2,
						borderColor: "accent",
						width: 80,
					},
					content: [
						{
							type: "Heading",
							props: {
								id: "heading",
								text: "Nested content",
								level: "h2",
								appearance: {
									textColor: "#7040a0",
									align: "center",
									spaceBefore: 0,
									spaceAfter: 24,
								},
							},
						},
						{
							type: "Button",
							props: {
								id: "button",
								label: "Read",
								href: "/",
								appearance: { backgroundColor: "accent", align: "end" },
							},
						},
					],
				},
			},
		];
		const normalized = parseDocument(JSON.parse(JSON.stringify(doc)));
		expect(normalized).toEqual(doc);
		const html = renderToStaticMarkup(<Renderer document={normalized} />);
		expect(html).toContain('class="puck-section"');
		expect(html).toContain("background-color:var(--puck-page-surface)");
		expect(html).toContain("padding:24px");
		expect(html).toContain("border-width:2px");
		expect(html).toContain("inline-size:80%");
		expect(html).toContain("color:#7040a0;text-align:center");
		expect(html).toContain("text-align:end");
		expect(html).toContain("Nested content");
	});
	it("enforces fragment permissions, unique IDs and media resolution inside new slots", async () => {
		const doc = {
			...emptyDocument("fragment"),
			data: {
				root: { props: {} },
				content: [
					{
						type: "Section",
						props: {
							id: "section",
							content: [{ type: "Hero", props: { id: "hero", title: "No", text: "" } }],
						},
					},
				],
			},
		};
		expect(() => parseDocument(doc)).toThrow(/component/);
		const image = {
			type: "Image",
			props: { id: "image", image: { id: "media", url: "/untrusted" }, alt: "Tree" },
		};
		const valid = {
			...doc,
			data: {
				root: { props: {} },
				content: [{ type: "Section", props: { id: "section", content: [image] } }],
			},
		};
		const resolved = await resolveImages(parseDocument(valid), async () => ({
			mimeType: "image/png",
			url: "/tree.png",
		}));
		expect(JSON.stringify(resolved)).toContain("/tree.png");
		expect(JSON.stringify(valid)).toContain("/untrusted");
		valid.data.content[0].props.content.push(image);
		expect(() => parseDocument(valid)).toThrow(/unique/);
	});
	it.each([
		{ padding: -1 },
		{ padding: 161 },
		{ borderWidth: 13 },
		{ radius: "12" },
		{ width: 0 },
		{ width: 101 },
		{ spaceAfter: 3.5 },
		{ align: "left" },
		{ textColor: "url(https://example.com)" },
		{ backgroundColor: "#123" },
		{ css: "display:none" },
		{ borderColor: "red;position:fixed" },
	])("rejects invalid block appearance %j", (appearance) => {
		expect(() => parseAppearance(appearance)).toThrow();
		const doc = {
			...emptyDocument(),
			data: {
				root: { props: {} },
				content: [{ type: "Heading", props: { id: "h", text: "Title", level: "h2", appearance } }],
			},
		};
		expect(() => parseDocument(doc)).toThrow();
	});
	it("resolves zero spacing and zero borders without falling back to defaults", () => {
		expect(
			appearanceStyle(parseAppearance({ padding: 0, spaceBefore: 0, borderWidth: 0, radius: 0 })),
		).toMatchObject({ padding: 0, marginBlockStart: 0, borderWidth: 0, borderRadius: 0 });
	});
});
