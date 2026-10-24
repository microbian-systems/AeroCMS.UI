import { emptyDocument } from "../src/core/document.js";

export function acceptanceDocument() {
	const doc = emptyDocument();
	doc.data.content = [
		{
			type: "Container",
			props: {
				id: "source",
				content: [
					{ type: "Heading", props: { id: "moving", text: "Move this heading", level: "h2" } },
					{
						type: "RichText",
						props: { id: "formatting", html: "<p>Native formatting sample</p>" },
					},
				],
			},
		},
		{
			type: "Container",
			props: {
				id: "destination",
				appearance: { padding: 40 },
				content: [{ type: "Text", props: { id: "destination-text", text: "Destination slot" } }],
			},
		},
		{
			type: "Grid",
			props: {
				id: "restricted",
				content: [{ type: "Column", props: { id: "column", content: [] } }],
			},
		},
	];
	return doc;
}
