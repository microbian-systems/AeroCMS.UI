import type { VisualDocument } from "./document.js";
import { componentDefinitions, NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
export function menuReferences(
	document: VisualDocument,
	extensions: PuckExtensions = NO_EXTENSIONS,
) {
	const names = new Set<string>();
	const definitions = componentDefinitions(extensions);
	function visit(nodes: Array<{ type: string; props: Record<string, unknown> }>) {
		for (const node of nodes) {
			if (node.type === "Navigation" && typeof node.props.menu === "string" && node.props.menu)
				names.add(node.props.menu);
			for (const slot of definitions[node.type as keyof typeof definitions]?.slots ?? [])
				visit((node.props[slot] ?? []) as typeof nodes);
		}
	}
	visit(document.data.content);
	return [...names].toSorted();
}
