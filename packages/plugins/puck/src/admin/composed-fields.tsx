import type { I18n } from "@lingui/core";
import { AutoField, type Config } from "@puckeditor/core";

import { defaultImageDisplay } from "../core/media.js";
import type { Blocks } from "../core/registry.js";

export function configureComposedFields(config: Config<Blocks>, i18n: I18n) {
	const stacked = i18n._({ id: "puck.composed.stacked", message: "Stacked" });
	const split = i18n._({ id: "puck.composed.split", message: "Split image and text" });
	const label = i18n._({ id: "puck.composed.variant", message: "Composition" });
	config.components.Hero.fields!.variant = {
		type: "custom",
		label,
		render: ({ value, onChange, id, readOnly }) => (
			<AutoField
				id={id}
				value={value ?? "legacy"}
				onChange={(next) => {
					if (!readOnly) onChange(next);
				}}
				readOnly={readOnly}
				field={{
					type: "select",
					label,
					options: [
						{
							label: i18n._({ id: "puck.composed.legacy", message: "Original (legacy)" }),
							value: "legacy",
						},
						{ label: stacked, value: "stacked" },
						{ label: split, value: "split" },
						{
							label: i18n._({ id: "puck.composed.background", message: "Background image" }),
							value: "background",
						},
					],
				}}
			/>
		),
	};
	config.components.Hero.resolveFields = ({ props }, { fields }) => {
		if (!props.variant || props.variant === "legacy")
			return {
				title: fields.title,
				text: fields.text,
				variant: fields.variant!,
				appearance: fields.appearance!,
				...(fields.bindings ? { bindings: fields.bindings } : {}),
			};
		// Background images are decorative; only crop focus applies to their full-size canvas.
		if (props.variant === "background") {
			const { alt: _alt, display: _display, ...rest } = fields;
			return {
				...rest,
				display: {
					type: "custom",
					key: "hero-background-focus",
					label: i18n._({ id: "puck.composed.focus", message: "Background focus" }),
					render: ({ value, onChange, id, readOnly }) => (
						<AutoField
							id={id}
							value={value ?? defaultImageDisplay}
							onChange={(next) => {
								if (!readOnly) onChange(next);
							}}
							readOnly={readOnly}
							field={{
								type: "object",
								objectFields: {
									focalX: {
										type: "number",
										label: i18n._({
											id: "puck.media.focalX",
											message: "Focal point horizontal (%)",
										}),
										min: 0,
										max: 100,
									},
									focalY: {
										type: "number",
										label: i18n._({ id: "puck.media.focalY", message: "Focal point vertical (%)" }),
										min: 0,
										max: 100,
									},
								},
							}}
						/>
					),
				},
			};
		}
		return fields;
	};
	config.components.Card.fields!.variant = {
		type: "select",
		label,
		options: [
			{ label: stacked, value: "stacked" },
			{ label: split, value: "split" },
		],
	};
	config.components.CTA.fields!.variant = {
		type: "select",
		label,
		options: [
			{ label: stacked, value: "stacked" },
			{
				label: i18n._({ id: "puck.composed.inline", message: "Text beside actions" }),
				value: "inline",
			},
		],
	};
	config.components.Card.defaultProps!.title = i18n._({
		id: "puck.card.initialTitle",
		message: "Card title",
	});
	config.components.Card.defaultProps!.text = i18n._({
		id: "puck.card.initialText",
		message: "Describe this item.",
	});
	config.components.CTA.defaultProps!.title = i18n._({
		id: "puck.cta.initialTitle",
		message: "Take the next step",
	});
	config.components.CTA.defaultProps!.text = i18n._({
		id: "puck.cta.initialText",
		message: "Tell visitors what to do next.",
	});
}
