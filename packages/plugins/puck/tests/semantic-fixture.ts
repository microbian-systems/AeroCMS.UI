import { emptyDocument } from "../src/core/document.js";

export function semanticDocument() {
	const doc = emptyDocument();
	doc.data.content = [
		{ type: "Heading", props: { id: "heading", text: "Semantic content", level: "h1" } },
		{
			type: "RichText",
			props: {
				id: "rich",
				html: '<p>Rich text starts here.</p><p><strong>Bold</strong>, <em>italic</em> and <a href="/visual/test">existing page</a>.</p>',
			},
		},
		{
			type: "List",
			props: {
				id: "list",
				style: "ordered",
				start: 3,
				items: [{ text: "First semantic item" }, { text: "Second semantic item" }],
			},
		},
		{
			type: "Quote",
			props: {
				id: "quote",
				text: "Words worth keeping.",
				attribution: "A source",
				citation: "https://example.com/source",
			},
		},
		{ type: "Divider", props: { id: "divider" } },
		{
			type: "Code",
			props: {
				id: "code",
				code:
					'<script>alert("shown as text")</script>\nconst message = "' +
					"long code ".repeat(30) +
					'";',
				caption: "Example source",
				wrap: "scroll",
			},
		},
	];
	return doc;
}
