import type { I18n } from "@lingui/core";
import type { Config } from "@puckeditor/core";

import type { Blocks } from "../core/registry.js";

export function configureStructuredFields(config: Config<Blocks>, i18n: I18n) {
	const richtext = config.components.RichText.fields!.html;
	if (richtext.type !== "richtext") throw new Error("Rich text field configuration is missing");
	const title = i18n._({ id: "puck.title", message: "Title" });
	const section = i18n._({ id: "puck.structured.section", message: "Section" });
	for (const type of ["Accordion", "Tabs"] as const) {
		config.components[type].fields!.items = {
			type: "array",
			max: 20,
			label: i18n._({ id: "puck.structured.sections", message: "Sections" }),
			defaultItemProps: { title: section, body: "<p></p>" },
			getItemSummary: (item) => item.title || section,
			arrayFields: {
				title: { type: "text", label: title },
				body: {
					...richtext,
					label: i18n._({ id: "puck.richText", message: "Rich text" }),
					contentEditable: false,
				},
			},
		};
		config.components[type].defaultProps!.items = [{ title: section, body: "<p></p>" }];
	}
	config.components.Tabs.fields!.label.label = i18n._({
		id: "puck.tabs.label",
		message: "Tab group label",
	});
	config.components.Tabs.defaultProps!.label = i18n._({
		id: "puck.tabs.initialLabel",
		message: "Information",
	});
	const table = config.components.Table.fields!;
	const column = i18n._({ id: "puck.table.column", message: "Column" });
	const cell = i18n._({ id: "puck.table.cell", message: "Cell text" });
	const row = i18n._({ id: "puck.table.row", message: "Row" });
	const caption = i18n._({ id: "puck.table.caption", message: "Table caption" });
	table.caption.label = caption;
	table.columns = {
		type: "array",
		max: 12,
		label: i18n._({ id: "puck.table.columns", message: "Column headers" }),
		defaultItemProps: { label: column },
		getItemSummary: (item) => item.label || column,
		arrayFields: { label: { type: "text", label: column } },
	};
	table.rows = {
		type: "array",
		max: 100,
		label: i18n._({ id: "puck.table.rows", message: "Rows" }),
		defaultItemProps: { cells: [{ text: "" }] },
		getItemSummary: (item) => item.cells[0]?.text || row,
		arrayFields: {
			cells: {
				type: "array",
				max: 12,
				label: i18n._({ id: "puck.table.cells", message: "Cells" }),
				defaultItemProps: { text: "" },
				getItemSummary: (item) => item.text || cell,
				arrayFields: { text: { type: "textarea", label: cell } },
			},
		},
	};
	table.rowHeaders = {
		type: "radio",
		label: i18n._({ id: "puck.table.rowHeaders", message: "First column contains row headers" }),
		options: [
			{ label: i18n._({ id: "puck.off", message: "Off" }), value: "off" },
			{ label: i18n._({ id: "puck.on", message: "On" }), value: "on" },
		],
	};
	Object.assign(config.components.Table.defaultProps!, {
		caption,
		columns: [{ label: column }],
		rows: [{ cells: [{ text: row }] }],
	});
	config.components.Embed.fields!.provider.label = i18n._({
		id: "puck.embed.provider",
		message: "Video provider",
	});
	config.components.Embed.fields!.url.label = i18n._({
		id: "puck.embed.url",
		message: "HTTPS YouTube or Vimeo video URL",
	});
	config.components.Embed.defaultProps!.title = i18n._({ id: "puck.video", message: "Video" });
	config.components.Form.fields!.formId.label = i18n._({
		id: "puck.form.id",
		message: "Active EmDash form ID or slug (requires Forms plugin)",
	});
	config.components.Form.defaultProps!.title = i18n._({
		id: "puck.form.initial",
		message: "Contact form",
	});
}
