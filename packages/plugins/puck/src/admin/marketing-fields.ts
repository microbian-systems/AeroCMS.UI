import type { I18n } from "@lingui/core";
import type { Config } from "@puckeditor/core";

import { emptyMedia } from "../core/media.js";
import type { Blocks } from "../core/registry.js";

export function configureMarketingFields(config: Config<Blocks>, i18n: I18n) {
	const title = i18n._({ id: "puck.features.initialTitle", message: "A useful feature" });
	const text = i18n._({
		id: "puck.features.initialText",
		message: "Describe how this helps your audience.",
	});
	config.components.FeatureList.defaultProps!.items = [{ title, text, href: "" }];
	config.components.FeatureList.fields!.items = {
		type: "array",
		max: 50,
		label: i18n._({ id: "puck.features.items", message: "Features" }),
		defaultItemProps: { title, text, href: "" },
		getItemSummary: (item) => item.title || title,
		arrayFields: {
			title: { type: "text", label: i18n._({ id: "puck.title", message: "Title" }) },
			text: { type: "textarea", label: i18n._({ id: "puck.text", message: "Text" }) },
			href: { type: "text", label: i18n._({ id: "puck.href", message: "Link URL" }) },
		},
	};
	const organization = i18n._({ id: "puck.logos.organization", message: "Organization" });
	config.components.LogoGrid.defaultProps!.items = [
		{ image: emptyMedia(), name: organization, href: "" },
	];
	config.components.LogoGrid.fields!.items = {
		type: "array",
		max: 50,
		label: i18n._({ id: "puck.logos.items", message: "Logos" }),
		defaultItemProps: { image: emptyMedia(), name: organization, href: "" },
		getItemSummary: (item) => item.name || organization,
		arrayFields: {
			image: config.components.Card.fields!.image,
			name: {
				type: "text",
				label: i18n._({ id: "puck.logos.name", message: "Organization name (required)" }),
			},
			href: { type: "text", label: i18n._({ id: "puck.href", message: "Link URL" }) },
		},
	};
	for (const type of ["FeatureList", "LogoGrid"] as const)
		config.components[type].fields!.gap.label = i18n._({
			id: "puck.marketing.gap",
			message: "Item gap (px)",
		});
	const fields = config.components.Testimonial.fields!;
	fields.image = {
		...config.components.Card.fields!.image,
		label: i18n._({ id: "puck.testimonial.portrait", message: "Portrait" }),
	};
	fields.display = config.components.Card.fields!.display!;
	fields.quote.label = i18n._({ id: "puck.testimonial.quote", message: "Quotation" });
	fields.author.label = i18n._({ id: "puck.testimonial.author", message: "Author name" });
	fields.detail.label = i18n._({ id: "puck.testimonial.detail", message: "Role and organization" });
	Object.assign(config.components.Testimonial.defaultProps!, {
		quote: i18n._({
			id: "puck.testimonial.initialQuote",
			message: "Share a customer's experience.",
		}),
		author: i18n._({ id: "puck.testimonial.initialAuthor", message: "Customer name" }),
		detail: i18n._({ id: "puck.testimonial.initialDetail", message: "Role, organization" }),
	});
}
