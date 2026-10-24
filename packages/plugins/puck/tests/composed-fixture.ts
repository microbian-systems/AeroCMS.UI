import { emptyDocument } from "../src/core/document.js";
import type { MediaReference } from "../src/core/media.js";
import { COMPONENTS } from "../src/core/registry.js";

export function composedDocument(image: MediaReference = { id: "photo", url: "/untrusted.png" }) {
	const doc = emptyDocument();
	doc.theme = { ...doc.theme, background: "#ffffff", text: "#172033" };
	doc.data.content = [
		{ type: "Hero", props: { id: "legacy", title: "Legacy welcome", text: "Legacy copy" } },
		{
			type: "Hero",
			props: {
				...structuredClone(COMPONENTS.Hero.defaultProps),
				id: "hero",
				title: "Build something useful",
				text: "A responsive introduction.",
				eyebrow: "THE NEXT CHAPTER",
				image,
				alt: "Hero test pattern",
				actions: [
					{
						type: "Button",
						props: { id: "hero-action", label: "Explore the original page", href: "/visual/test" },
					},
				],
			},
		},
		{
			type: "Card",
			props: {
				...structuredClone(COMPONENTS.Card.defaultProps),
				id: "card",
				title: "A considered detail",
				text: "Card description",
				image,
				alt: "Card test pattern",
				content: [{ type: "Text", props: { id: "card-content", text: "Nested card content" } }],
				actions: [
					{
						type: "Button",
						props: { id: "card-action", label: "Read more", href: "/visual/test" },
					},
				],
			},
		},
		{
			type: "CTA",
			props: {
				...structuredClone(COMPONENTS.CTA.defaultProps),
				id: "cta",
				title: "Ready to begin?",
				text: "Choose your next step.",
				actions: [
					{
						type: "Button",
						props: { id: "cta-action", label: "Get started", href: "/visual/test" },
					},
				],
			},
		},
		{
			type: "CTA",
			props: {
				...structuredClone(COMPONENTS.CTA.defaultProps),
				id: "empty-cta",
				title: "Add your first action",
				text: "Text remains readable while the native button slot is empty.",
			},
		},
	];
	return doc;
}
