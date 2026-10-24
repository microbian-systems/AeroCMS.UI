import { emptyDocument, parseDocument } from "../src/core/document.js";
import { COMPONENTS } from "../src/core/registry.js";

export function structuredDocument() {
	const doc = emptyDocument();
	doc.data.content = [
		{
			type: "Table",
			props: {
				...structuredClone(COMPONENTS.Table.defaultProps),
				id: "table",
				caption: "Plan comparison",
			},
		},
		{
			type: "Accordion",
			props: {
				id: "accordion",
				items: [
					{
						title: "How does publishing work?",
						body: "<p>Drafts stay private until publication.</p>",
					},
					{
						title: "Can I keep existing links?",
						body: '<p>Yes. <a href="/visual/test">View the original page</a>.</p>',
					},
				],
			},
		},
		{
			type: "Tabs",
			props: {
				id: "tabs",
				label: "Product information",
				items: [
					{ title: "Overview", body: "<p>A clear overview.</p>" },
					{ title: "Details", body: "<p>More detailed information.</p>" },
					{ title: "Support", body: "<p>Contact the support team.</p>" },
				],
			},
		},
		{
			type: "Embed",
			props: {
				id: "embed",
				provider: "youtube",
				url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
				title: "Example video",
			},
		},
		{
			type: "Form",
			props: {
				id: "form",
				formId: "puck-missing-test-form",
				title: "Contact the team",
				height: 300,
			},
		},
	];
	return parseDocument(doc);
}
