import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { parseDocument, resolveImages } from "../src/core/document.js";
import { fromEditorData, toEditorData } from "../src/core/editor-data.js";
import { marketingDocument } from "./marketing-fixture.js";

describe("feature list, testimonial and logo grid", () => {
	it("round trips pages and nested fragments through the editor without changing data", () => {
		const doc = marketingDocument();
		expect(fromEditorData(doc, toEditorData(doc))).toEqual(doc);
		doc.componentSet = "fragment";
		doc.data.content = [{ type: "Section", props: { id: "wrapper", content: doc.data.content } }];
		expect(parseDocument(doc)).toEqual(doc);
		expect(fromEditorData(doc, toEditorData(doc))).toEqual(doc);
	});
	it("resolves shared assets once and renders semantic markup with accessible links", async () => {
		const doc = marketingDocument();
		const get = vi.fn(async () => ({ url: "/public/photo.png", mimeType: "image/png" }));
		const resolved = await resolveImages(doc, get);
		expect(get).toHaveBeenCalledTimes(1);
		const html = renderToStaticMarkup(<Renderer document={resolved} />);
		expect(html).not.toContain("/untrusted.png");
		expect(html).toContain('<h3><a href="/visual/test">Build visually</a></h3>');
		expect(html).toContain('<blockquote cite="/visual/test">');
		expect(html).toContain("<figcaption>");
		expect(html).toContain('alt="Example organization"');
		expect(html).toContain('<a href="/visual/test"><span>Text fallback</span></a>');
		expect(doc).toEqual(marketingDocument());
	});
	it.each([0, 1, 2])("rejects unsafe links on block %s", (index) => {
		const doc = marketingDocument();
		const block = doc.data.content[index];
		if (block.type === "Testimonial") block.props.citation = "javascript:alert(1)";
		else if (block.type === "FeatureList" || block.type === "LogoGrid")
			block.props.items[0].href = "javascript:alert(1)";
		expect(() => parseDocument(doc)).toThrow(/protocol/);
	});
	it("bounds lists and rejects unknown item properties and unnamed logos", () => {
		for (const index of [0, 2]) {
			const doc = marketingDocument();
			const block = doc.data.content[index];
			if (block.type !== "FeatureList" && block.type !== "LogoGrid") throw new Error("fixture");
			const item = block.props.items[0];
			Object.assign(block.props, { items: Array.from({ length: 51 }).fill(item) });
			expect(() => parseDocument(doc)).toThrow(/50/);
			Object.assign(block.props, { items: [{ ...item, onclick: "evil" }] });
			expect(() => parseDocument(doc)).toThrow(/Unknown list item/);
		}
		const doc = marketingDocument();
		const logos = doc.data.content[2];
		if (logos.type !== "LogoGrid") throw new Error("fixture");
		logos.props.items[0].name = "  ";
		expect(() => parseDocument(doc)).toThrow(/organization name/);
	});
	it("rejects missing and incompatible images, even when nested in a fragment", async () => {
		for (const index of [1, 2]) {
			const doc = marketingDocument();
			doc.componentSet = "fragment";
			doc.data.content = [
				{ type: "Section", props: { id: "wrapper", content: [doc.data.content[index]] } },
			];
			await expect(resolveImages(doc, async () => null)).rejects.toThrow(/missing/);
			await expect(
				resolveImages(doc, async () => ({ url: "/sound.wav", mimeType: "audio/wav" })),
			).rejects.toThrow(/not an image/);
		}
	});
	it("escapes copy, clears forged empty media URLs and permits empty lists", async () => {
		const doc = marketingDocument({ id: "", url: "/untrusted.png" });
		const testimonial = doc.data.content[1];
		if (testimonial.type !== "Testimonial") throw new Error("fixture");
		testimonial.props.quote = "<script>example</script>";
		const get = vi.fn();
		const resolved = await resolveImages(doc, get);
		expect(get).not.toHaveBeenCalled();
		const html = renderToStaticMarkup(<Renderer document={resolved} />);
		expect(html).toContain("&lt;script&gt;example&lt;/script&gt;");
		expect(html).not.toContain("<img");
		Object.assign(doc.data.content[0].props, { items: [] });
		Object.assign(doc.data.content[2].props, { items: [] });
		expect(parseDocument(doc)).toEqual(doc);
	});
});
