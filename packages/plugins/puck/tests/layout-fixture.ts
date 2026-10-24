import { emptyDocument } from "../src/core/document.js";

export function layoutDocument() {
	const doc = emptyDocument();
	doc.data.content = [
		{
			type: "Container",
			props: {
				id: "container",
				layout: { maxWidth: 1100 },
				content: [
					{
						type: "Grid",
						props: {
							id: "grid",
							layout: {
								columns: 3,
								gap: 24,
								tablet: { columns: 2, gap: 16 },
								mobile: { columns: 1, gap: 8 },
							},
							content: [
								{
									type: "Column",
									props: {
										id: "primary",
										layout: { span: 2 },
										appearance: {
											backgroundColor: "surface",
											padding: 24,
											tablet: { padding: 16 },
											mobile: { padding: 8 },
										},
										content: [
											{
												type: "Stack",
												props: {
													id: "stack",
													layout: { gap: 16 },
													content: [
														{
															type: "Heading",
															props: {
																id: "headline",
																text: "Responsive layout",
																level: "h2",
																appearance: {
																	fontSize: 36,
																	lineHeight: 120,
																	tablet: { fontSize: 28 },
																	mobile: { fontSize: 22 },
																},
															},
														},
														{
															type: "Text",
															props: {
																id: "body",
																text: "Independent columns, readable on every screen.",
															},
														},
														{
															type: "Row",
															props: {
																id: "actions",
																layout: { gap: 12, mobile: { direction: "column" } },
																content: [
																	{
																		type: "Button",
																		props: { id: "first", label: "First action", href: "/" },
																	},
																	{
																		type: "Button",
																		props: { id: "second", label: "Second action", href: "/" },
																	},
																],
															},
														},
													],
												},
											},
										],
									},
								},
								{
									type: "Column",
									props: {
										id: "secondary",
										appearance: { padding: 16, backgroundColor: "accent", textColor: "onAccent" },
										content: [
											{
												type: "Heading",
												props: { id: "aside", text: "Second column", level: "h3" },
											},
										],
									},
								},
							],
						},
					},
				],
			},
		},
	];
	return doc;
}
