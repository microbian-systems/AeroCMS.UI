import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { parseDocument } from "../src/core/document.js";
import { fromEditorData, toEditorData } from "../src/core/editor-data.js";
import { embedSource } from "../src/core/structured.js";
import { structuredDocument } from "./structured-fixture.js";

describe("structured blocks", () => {
	it("round trips all blocks and nested fragments without migrations", () => {
		const doc = structuredDocument();
		expect(fromEditorData(doc, toEditorData(doc))).toEqual(doc);
		doc.componentSet = "fragment";
		doc.data.content = [{ type: "Section", props: { id: "section", content: doc.data.content } }];
		expect(parseDocument(doc)).toEqual(doc);
	});
	it("renders a caption, column and row headers, retaining cells beyond header count", () => {
		const doc = structuredDocument();
		const table = doc.data.content[0];
		if (table.type !== "Table") throw new Error("fixture");
		table.props.columns = [{ label: "Feature" }];
		const html = renderToStaticMarkup(<Renderer document={doc} />);
		expect(html).toContain("<caption>Plan comparison</caption>");
		expect(html).toContain('<th scope="col">Feature</th>');
		expect(html).toContain('<th scope="row">Feature name</th>');
		expect(html).toContain("<td>Description</td>");
	});
	it("renders native disclosures and complete tab content before enhancement", () => {
		const html = renderToStaticMarkup(<Renderer document={structuredDocument()} />);
		expect(html).toContain("<details><summary>How does publishing work?</summary>");
		expect(html).toContain("Drafts stay private until publication.");
		expect(html).toContain("More detailed information.");
		expect(html).toContain("Contact the support team.");
		expect(html).not.toContain('role="tab"');
		expect(html).not.toContain("hidden=");
	});
	it("creates unique tab anchors when the same document renders twice", () => {
		const html = renderToStaticMarkup(
			<>
				<Renderer document={structuredDocument()} />
				<Renderer document={structuredDocument()} />
			</>,
		);
		const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), (m) => m[1]);
		expect(new Set(ids).size).toBe(ids.length);
	});
	it("renders provider-only frames and the existing form adapter path", () => {
		const html = renderToStaticMarkup(<Renderer document={structuredDocument()} />);
		expect(html).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
		expect(html).toContain('title="Example video"');
		expect(html).toContain('src="/_emdash/puck-form/puck-missing-test-form"');
		expect(html).not.toContain("<form");
		expect(embedSource("vimeo", "https://vimeo.com/123456?autoplay=1")).toBe(
			"https://player.vimeo.com/video/123456",
		);
	});
	it.each([
		"javascript:alert(1)",
		"https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
		"https://user:pass@youtube.com/watch?v=dQw4w9WgXcQ",
		"https://youtube.com/redirect?q=https://evil.example",
		"https://vimeo.com/123",
		"https://youtu.be/dQw4w9WgXcQ/extra",
		"http://youtu.be/dQw4w9WgXcQ",
	])("rejects unapproved embed URL %s", (url) => {
		expect(() => embedSource("youtube", url)).toThrow();
	});
	it("sanitizes panel content and bounds nested arrays and form identifiers", () => {
		const doc = structuredDocument();
		const accordion = doc.data.content[1];
		if (accordion.type !== "Accordion") throw new Error("fixture");
		accordion.props.items[0].body = '<p onclick="alert(1)">Safe<script>alert(1)</script></p>';
		expect(JSON.stringify(parseDocument(doc))).not.toContain("onclick");
		accordion.props.items = Array.from({ length: 21 }, () => ({
			title: "Question",
			body: "<p>Answer</p>",
		}));
		expect(() => parseDocument(doc)).toThrow(/20/);
		const fresh = structuredDocument();
		const form = fresh.data.content[4];
		if (form.type !== "Form") throw new Error("fixture");
		form.props.formId = "../admin";
		expect(() => parseDocument(fresh)).toThrow(/form ID/);
	});
});
