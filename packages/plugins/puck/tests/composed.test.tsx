import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { emptyDocument, parseDocument, resolveImages } from "../src/core/document.js";
import { composedDocument } from "./composed-fixture.js";

describe("composed blocks", () => {
	it("preserves legacy Hero properties and exact rendered markup", async () => {
		const doc = emptyDocument();
		doc.data.content = [
			{ type: "Hero", props: { id: "old", title: "Welcome", text: "Original text" } },
		];
		expect(parseDocument(doc)).toEqual(doc);
		expect(await resolveImages(doc, async () => null)).toEqual(doc);
		expect(renderToStaticMarkup(<Renderer document={doc} />)).toContain(
			'<section class="puck-hero"><h1>Welcome</h1><p>Original text</p></section>',
		);
	});
	it("round trips nested actions and content, resolves shared media once and escapes text", async () => {
		const doc = composedDocument();
		doc.data.content[1].props.title = "<script>not code</script>";
		const get = vi.fn(async () => ({ url: "/public/photo.png", mimeType: "image/png" }));
		const resolved = await resolveImages(doc, get);
		expect(get).toHaveBeenCalledTimes(1);
		expect(parseDocument(resolved)).toEqual(resolved);
		const html = renderToStaticMarkup(<Renderer document={resolved} />);
		expect(html).toContain("puck-hero-split");
		expect(html).toContain("<article");
		expect(html).toContain("puck-cta-inline");
		expect(html).toContain("Nested card content");
		expect(html).toContain("&lt;script&gt;not code&lt;/script&gt;");
		expect(html).toContain('href="/visual/test"');
		expect(html).not.toContain("/untrusted.png");
	});
	it("renders a decorative background with focal point and preserves legacy fallback", () => {
		const doc = composedDocument();
		const hero = doc.data.content[1];
		if (hero.type !== "Hero") throw new Error("Expected Hero");
		hero.props.variant = "background";
		hero.props.display = { fit: "cover", aspectRatio: "4/3", focalX: 20, focalY: 80 };
		expect(renderToStaticMarkup(<Renderer document={doc} />)).toContain(
			'alt="" style="object-position:20% 80%"',
		);
		hero.props.variant = "legacy";
		const html = renderToStaticMarkup(<Renderer document={doc} />);
		expect(html).not.toContain("puck-hero-backdrop");
		expect(html).not.toContain("Explore the original page");
	});
	it("enforces action slot restrictions, safe links and nested IDs on the server", () => {
		for (const index of [1, 2, 3]) {
			const doc = composedDocument();
			Object.assign(doc.data.content[index].props, {
				actions: [{ type: "Text", props: { id: "bad", text: "Not an action" } }],
			});
			expect(() => parseDocument(doc)).toThrow("Action slots accept Button");
		}
		const doc = composedDocument();
		Object.assign(doc.data.content[3].props, {
			actions: [{ type: "Button", props: { id: "hero-action", label: "Duplicate", href: "/" } }],
		});
		expect(() => parseDocument(doc)).toThrow("unique");
		Object.assign(doc.data.content[3].props, {
			actions: [
				{ type: "Button", props: { id: "unsafe", label: "Unsafe", href: "javascript:alert(1)" } },
			],
		});
		expect(() => parseDocument(doc)).toThrow();
	});
	it("supports Card and CTA fragments but retains the Hero page-only boundary", () => {
		const doc = composedDocument();
		doc.componentSet = "fragment";
		expect(() => parseDocument(doc)).toThrow("Unsupported component: Hero");
		doc.data.content = doc.data.content.slice(2);
		expect(parseDocument(doc)).toEqual(doc);
	});
	it("rejects wrong media types and missing assets in composed blocks", async () => {
		await expect(
			resolveImages(composedDocument(), async () => ({ url: "/audio.wav", mimeType: "audio/wav" })),
		).rejects.toThrow("not an image");
		await expect(resolveImages(composedDocument(), async () => null)).rejects.toThrow("missing");
	});
});
