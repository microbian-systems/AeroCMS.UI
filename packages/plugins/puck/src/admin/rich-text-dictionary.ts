import { useLingui } from "@lingui/react";
import type { Dictionary } from "@puckeditor/core";
import { useMemo } from "react";

export function usePuckDictionary(): Dictionary {
	const { i18n } = useLingui();
	return useMemo(
		() => ({
			"header-publish": i18n._({ id: "puck.header-publish", message: "Publish" }),
			"header-undo": i18n._({ id: "puck.header-undo", message: "undo" }),
			"header-redo": i18n._({ id: "puck.header-redo", message: "redo" }),
			"header-toggle-leftsidebar": i18n._({
				id: "puck.header-toggle-leftsidebar",
				message: "Toggle left sidebar",
			}),
			"header-toggle-rightsidebar": i18n._({
				id: "puck.header-toggle-rightsidebar",
				message: "Toggle right sidebar",
			}),
			"header-toggle-menubar": i18n._({
				id: "puck.header-toggle-menubar",
				message: "Toggle menu bar",
			}),
			"action-selectparent": i18n._({ id: "puck.action-selectparent", message: "Select parent" }),
			"action-duplicate": i18n._({ id: "puck.action-duplicate", message: "Duplicate" }),
			"action-delete": i18n._({ id: "puck.action-delete", message: "Delete" }),
			"label-page": i18n._({ id: "puck.label-page", message: "Page" }),
			"label-component": i18n._({ id: "puck.label-component", message: "Component" }),
			"outline-empty": i18n._({ id: "puck.outline-empty", message: "No items" }),
			"outline-item-collapse": i18n._({ id: "puck.outline-item-collapse", message: "Collapse" }),
			"outline-item-expand": i18n._({ id: "puck.outline-item-expand", message: "Expand" }),
			"outline-header-title": i18n._({ id: "puck.outline-header-title", message: "Outline" }),
			"outline-header-collapseall": i18n._({
				id: "puck.outline-header-collapseall",
				message: "Collapse all",
			}),
			"outline-item-duplicate": i18n._({ id: "puck.outline-item-duplicate", message: "Duplicate" }),
			"outline-item-delete": i18n._({ id: "puck.outline-item-delete", message: "Delete" }),
			"drawer-category-collapse": i18n._({
				id: "puck.drawer-category-collapse",
				message: "Collapse {title}",
				values: { title: "{title}" },
			}),
			"drawer-category-expand": i18n._({
				id: "puck.drawer-category-expand",
				message: "Expand {title}",
				values: { title: "{title}" },
			}),
			"drawer-category-other": i18n._({ id: "puck.drawer-category-other", message: "Other" }),
			"canvas-noconfig": i18n._({
				id: "puck.canvas-noconfig",
				message: "No configuration for {type}",
				values: { type: "{type}" },
			}),
			"field-readonly": i18n._({ id: "puck.field-readonly", message: "Read-only" }),
			"field-arrayitem-summary": i18n._({
				id: "puck.field-arrayitem-summary",
				message: "Item #{index}",
				values: { index: "{index}" },
			}),
			"field-arrayitem-duplicate": i18n._({
				id: "puck.field-arrayitem-duplicate",
				message: "Duplicate",
			}),
			"field-arrayitem-delete": i18n._({ id: "puck.field-arrayitem-delete", message: "Delete" }),
			"field-external-selectdata": i18n._({
				id: "puck.field-external-selectdata",
				message: "Select data",
			}),
			"field-external-search": i18n._({ id: "puck.field-external-search", message: "Search" }),
			"field-external-togglefilters": i18n._({
				id: "puck.field-external-togglefilters",
				message: "Toggle filters",
			}),
			"field-external-item": i18n._({ id: "puck.field-external-item", message: "External item" }),
			"field-external-result-singular": i18n._({
				id: "puck.field-external-result-singular",
				message: "{count} result",
				values: { count: "{count}" },
			}),
			"field-external-result-plural": i18n._({
				id: "puck.field-external-result-plural",
				message: "{count} results",
				values: { count: "{count}" },
			}),
			"field-richtext-bold": i18n._({ id: "puck.field-richtext-bold", message: "Bold" }),
			"field-richtext-italic": i18n._({ id: "puck.field-richtext-italic", message: "Italic" }),
			"field-richtext-underline": i18n._({
				id: "puck.field-richtext-underline",
				message: "Underline",
			}),
			"field-richtext-strikethrough": i18n._({
				id: "puck.field-richtext-strikethrough",
				message: "Strikethrough",
			}),
			"field-richtext-blockquote": i18n._({
				id: "puck.field-richtext-blockquote",
				message: "Blockquote",
			}),
			"field-richtext-code-inline": i18n._({
				id: "puck.field-richtext-code-inline",
				message: "Inline code",
			}),
			"field-richtext-code-block": i18n._({
				id: "puck.field-richtext-code-block",
				message: "Code block",
			}),
			"field-richtext-list-bullet": i18n._({
				id: "puck.field-richtext-list-bullet",
				message: "Bullet list",
			}),
			"field-richtext-list-ordered": i18n._({
				id: "puck.field-richtext-list-ordered",
				message: "Ordered list",
			}),
			"field-richtext-horizontalrule": i18n._({
				id: "puck.field-richtext-horizontalrule",
				message: "Horizontal rule",
			}),
			"field-richtext-align-left": i18n._({
				id: "puck.field-richtext-align-left",
				message: "Align left",
			}),
			"field-richtext-align-center": i18n._({
				id: "puck.field-richtext-align-center",
				message: "Align center",
			}),
			"field-richtext-align-right": i18n._({
				id: "puck.field-richtext-align-right",
				message: "Align right",
			}),
			"field-richtext-align-justify": i18n._({
				id: "puck.field-richtext-align-justify",
				message: "Justify",
			}),
			"field-richtext-select": i18n._({ id: "puck.field-richtext-select", message: "Select" }),
			"field-richtext-headingselect-1": i18n._({
				id: "puck.field-richtext-headingselect-1",
				message: "Heading 1",
			}),
			"field-richtext-headingselect-2": i18n._({
				id: "puck.field-richtext-headingselect-2",
				message: "Heading 2",
			}),
			"field-richtext-headingselect-3": i18n._({
				id: "puck.field-richtext-headingselect-3",
				message: "Heading 3",
			}),
			"field-richtext-headingselect-4": i18n._({
				id: "puck.field-richtext-headingselect-4",
				message: "Heading 4",
			}),
			"field-richtext-headingselect-5": i18n._({
				id: "puck.field-richtext-headingselect-5",
				message: "Heading 5",
			}),
			"field-richtext-headingselect-6": i18n._({
				id: "puck.field-richtext-headingselect-6",
				message: "Heading 6",
			}),
			"field-richtext-alignselect-left": i18n._({
				id: "puck.field-richtext-alignselect-left",
				message: "Left",
			}),
			"field-richtext-alignselect-center": i18n._({
				id: "puck.field-richtext-alignselect-center",
				message: "Center",
			}),
			"field-richtext-alignselect-right": i18n._({
				id: "puck.field-richtext-alignselect-right",
				message: "Right",
			}),
			"field-richtext-alignselect-justify": i18n._({
				id: "puck.field-richtext-alignselect-justify",
				message: "Justify",
			}),
			"field-richtext-listselect-bullet": i18n._({
				id: "puck.field-richtext-listselect-bullet",
				message: "Bullet list",
			}),
			"field-richtext-listselect-ordered": i18n._({
				id: "puck.field-richtext-listselect-ordered",
				message: "Ordered list",
			}),
			"viewport-zoom-in": i18n._({ id: "puck.viewport-zoom-in", message: "Zoom viewport in" }),
			"viewport-zoom-out": i18n._({ id: "puck.viewport-zoom-out", message: "Zoom viewport out" }),
			"viewport-zoom-auto": i18n._({
				id: "puck.viewport-zoom-auto",
				message: "{zoom}% (Auto)",
				values: { zoom: "{zoom}" },
			}),
			"viewport-toggle-menu": i18n._({
				id: "puck.viewport-toggle-menu",
				message: "Toggle viewport menu",
			}),
			"viewport-switch": i18n._({
				id: "puck.viewport-switch",
				message: "Switch to {label} viewport",
				values: { label: "{label}" },
			}),
			"viewport-switch-default": i18n._({
				id: "puck.viewport-switch-default",
				message: "Switch viewport",
			}),
			"plugin-blocks": i18n._({ id: "puck.plugin-blocks", message: "Blocks" }),
			"plugin-outline": i18n._({ id: "puck.plugin-outline", message: "Outline" }),
			"plugin-fields": i18n._({ id: "puck.plugin-fields", message: "Fields" }),
			"plugin-components": i18n._({ id: "puck.plugin-components", message: "Components" }),
			"layout-maximize": i18n._({ id: "puck.layout-maximize", message: "maximize" }),
			"layout-minimize": i18n._({ id: "puck.layout-minimize", message: "minimize" }),
			"loader-loading": i18n._({ id: "puck.loader-loading", message: "loading" }),
		}),
		[i18n, i18n.locale],
	);
}
