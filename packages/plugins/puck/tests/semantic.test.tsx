import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { parseDocument } from "../src/core/document.js";
import { sanitizeRichText } from "../src/core/rich-text.js";
import { semanticDocument } from "./semantic-fixture.js";

describe("rich text and semantic content", () => {
	it("preserves every enabled rich-text mark and node through validation and Puck rendering", () => {
		const markup = [
			...Array.from(
				{ length: 6 },
				(_, index) => `<h${index + 1}>Heading ${index + 1}</h${index + 1}>`,
			),
			'<p><strong>Bold</strong><em>Italic</em><u>Underline</u><s>Strike</s><code>Code</code><br /><a href="/visual/test">Link</a></p>',
			"<blockquote><p>Quote</p></blockquote>",
			"<ul><li><p>Bullet</p></li></ul>",
			'<ol start="3"><li><p>Numbered</p></li></ol>',
			"<pre><code>const safe = true;</code></pre><hr />",
		].join("");
		const doc = semanticDocument();
		const rich = doc.data.content.find((node) => node.type === "RichText")!;
		rich.props.html = markup;
		const parsed = parseDocument(doc);
		const html = sanitizeRichText(renderToStaticMarkup(<Renderer document={parsed} />));
		expect(html).toContain(sanitizeRichText(markup));
		expect(parseDocument(JSON.parse(JSON.stringify(parsed)))).toEqual(parsed);
	});
	it.each(["left", "center", "right", "justify"])(
		"round trips native %s paragraph and heading alignment",
		(align) => {
			const doc = semanticDocument();
			const rich = doc.data.content.find((node) => node.type === "RichText")!;
			rich.props.html = `<p style="text-align:${align}"><strong>مرحبا Hello</strong></p><h2 style="text-align:${align}">Heading</h2>`;
			const parsed = parseDocument(doc);
			expect(parsed).toEqual(doc);
			expect(parseDocument(parsed)).toEqual(parsed);
			expect(sanitizeRichText(renderToStaticMarkup(<Renderer document={parsed} />))).toContain(
				rich.props.html,
			);
		},
	);
	it("allows only native alignment values and tags while removing other pasted styling", () => {
		expect(
			sanitizeRichText(
				'<p style="text-align:center;color:red;background:url(https://evil.example/a)">Safe</p>',
			),
		).toBe('<p style="text-align:center">Safe</p>');
		for (const alignment of ["inherit", "expression(alert(1))", "var(--external)"]) {
			expect(sanitizeRichText(`<p style="text-align:${alignment}">Safe</p>`)).toBe("<p>Safe</p>");
		}
		expect(sanitizeRichText('<strong style="text-align:center">Safe</strong>')).toBe(
			"<strong>Safe</strong>",
		);
	});
	it("round trips semantic structure, formatting and links in pages and fragments", () => {
		for (const componentSet of ["page", "fragment"] as const) {
			const doc = { ...semanticDocument(), componentSet };
			expect(parseDocument(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
			const html = renderToStaticMarkup(<Renderer document={doc} />);
			expect(html).toContain("<strong>Bold</strong>");
			expect(html).toContain("<em>italic</em>");
			expect(html).toContain('href="/visual/test"');
			expect(html).toContain('<ol class="puck-list" start="3"><li>First semantic item</li>');
			expect(html).toContain('<blockquote cite="https://example.com/source">');
			expect(html).toContain('<hr class="puck-divider"');
			expect(html).toContain("&lt;script&gt;alert(");
			expect(html).not.toContain("<script>");
		}
	});
	it.each([
		'<script>alert(1)</script><p onclick="alert(1)">Keep me</p>',
		'<svg><a onload="alert(1)">hidden</a></svg><p>Keep me</p>',
		'<iframe srcdoc="<script>alert(1)</script>"></iframe><p>Keep me</p>',
		'<p style="background:url(javascript:alert(1))" class="host-admin" id="admin">Keep me</p>',
	])("removes executable content and foreign styling: %s", (html) => {
		expect(sanitizeRichText(html)).toBe("<p>Keep me</p>");
	});
	it.each([
		"javascript:alert(1)",
		"jav&#x61;script:alert(1)",
		"data:text/html,boom",
		"//evil.example",
		"https://user:password@example.com",
		"java&#10;script:alert(1)",
	])("removes unsafe links while keeping their text: %s", (href) => {
		expect(
			sanitizeRichText(`<p><a href="${href}" target="_blank" onclick="x()">Keep me</a></p>`),
		).toBe("<p><a>Keep me</a></p>");
	});
	it("normalizes safe external links, lists and entities idempotently", () => {
		const input =
			'<ol start="4"><li><a href="https://example.com/?a=1&amp;b=2" target="_blank">A &amp; B</a></li></ol><p><u>Underlined</u><s>Removed</s><code>&lt;div&gt;</code><br></p>';
		const clean = sanitizeRichText(input);
		expect(clean).toContain('rel="noopener noreferrer"');
		expect(clean).toContain('start="4"');
		expect(clean).toContain("&amp;");
		expect(sanitizeRichText(clean)).toBe(clean);
	});
	it("rejects oversized rich text and invalid list items before saving", () => {
		expect(() => sanitizeRichText("x".repeat(50_001))).toThrow();
		const doc = semanticDocument();
		const list = doc.data.content.find((node) => node.type === "List")!;
		list.props.items = Array.from({ length: 101 }, () => ({ text: "item" }));
		expect(() => parseDocument(doc)).toThrow("100 items");
		list.props.items = [{ text: "safe" }];
		list.props.start = 0;
		expect(() => parseDocument(doc)).toThrow("start");
	});
});
