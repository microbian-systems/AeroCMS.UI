import type { Data } from "@puckeditor/core";

import type { VisualDocument, Blocks } from "./document.js";
import { componentDefinitions, NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
import type { PageTheme } from "./theme.js";

export type EditorRoot = { theme: PageTheme };
export type EditorData = Data<Blocks, EditorRoot>;

/** Puck owns root edits/history; the version-2 envelope remains the persisted contract. */
export function toEditorData(
	document: VisualDocument,
	extensions: PuckExtensions = NO_EXTENSIONS,
): EditorData & { root: { props: EditorRoot } } {
	return {
		...document.data,
		content: heroModes(document.data.content, true, extensions),
		root: { props: { theme: document.theme } },
	};
}

export function fromEditorData(
	document: VisualDocument,
	data: EditorData,
	extensions: PuckExtensions = NO_EXTENSIONS,
): VisualDocument {
	return {
		...document,
		theme: data.root.props?.theme ?? document.theme,
		data: {
			...data,
			content: heroModes(data.content, false, extensions, document.data.content),
			root: { props: {} },
		},
	};
}

// Puck merges defaults into canvas render props. Explicit editor mode prevents a legacy
// Hero from acquiring the new insertion default; persistence keeps its absent mode.
function heroModes(
	content: EditorData["content"],
	editing: boolean,
	extensions: PuckExtensions,
	baseline?: EditorData["content"],
): EditorData["content"] {
	const definitions = componentDefinitions(extensions);
	const existingActions = new Set<unknown>();
	function remember(nodes: Array<{ type: string; props: Record<string, unknown> }>) {
		for (const node of nodes) {
			if (node.type === "Hero" && node.props.actions !== undefined)
				existingActions.add(node.props.id);
			for (const slot of definitions[node.type as keyof typeof definitions]?.slots ?? [])
				if (Array.isArray(node.props[slot])) remember(node.props[slot] as typeof nodes);
		}
	}
	if (baseline) remember(baseline);
	function visit(nodes: Array<{ type: string; props: Record<string, unknown> }>): typeof nodes {
		return nodes.map((node) => {
			const props = { ...node.props };
			if (node.type === "Hero") {
				if (editing && props.variant === undefined) props.variant = "legacy";
				else if (!editing && props.variant === "legacy") {
					delete props.variant;
					// Puck initializes native slot fields even when old records omit them.
					if (
						!existingActions.has(props.id) &&
						Array.isArray(props.actions) &&
						props.actions.length === 0
					)
						delete props.actions;
				}
			}
			for (const slot of definitions[node.type as keyof typeof definitions]?.slots ?? []) {
				if (Array.isArray(props[slot])) props[slot] = visit(props[slot] as typeof nodes);
			}
			return { ...node, props };
		});
	}
	return visit(content) as EditorData["content"];
}
