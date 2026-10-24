import { emptyDocument } from "../src/core/document.js";
import type { MediaReference } from "../src/core/media.js";
import { COMPONENTS } from "../src/core/registry.js";

export function marketingDocument(image: MediaReference = { id: "photo", url: "/untrusted.png" }) {
	const doc = emptyDocument();
	doc.data.content = [
		{
			type: "FeatureList",
			props: {
				...structuredClone(COMPONENTS.FeatureList.defaultProps),
				id: "features",
				items: [
					{
						title: "Build visually",
						text: "Arrange content with native Puck controls.",
						href: "/visual/test",
					},
					{
						title: "Publish confidently",
						text: "Keep drafts separate from the live page.",
						href: "",
					},
					{ title: "Make it yours", text: "Use shared themes and responsive styles.", href: "" },
				],
			},
		},
		{
			type: "Testimonial",
			props: {
				...structuredClone(COMPONENTS.Testimonial.defaultProps),
				id: "testimonial",
				quote: "Our team can shape a page and review it before publishing.",
				author: "Example customer",
				detail: "Demonstration testimonial",
				image: { ...image },
				alt: "Sample portrait",
				citation: "/visual/test",
			},
		},
		{
			type: "LogoGrid",
			props: {
				...structuredClone(COMPONENTS.LogoGrid.defaultProps),
				id: "logos",
				items: [
					{ image: { ...image }, name: "Example organization", href: "/visual/test" },
					{ image: { ...image }, name: "Second organization", href: "" },
					{ image: { id: "", url: "" }, name: "Text fallback", href: "/visual/test" },
				],
			},
		},
	];
	return doc;
}
