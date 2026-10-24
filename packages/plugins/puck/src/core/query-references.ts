import { parseContentQuery, queryKey, QUERY_BUDGET } from "./content-query.js";
import type { VisualDocument } from "./document.js";
import { DocumentValidationError } from "./errors.js";
import { componentDefinitions, NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";

export function queryReferences(
	document: VisualDocument,
	extensions: PuckExtensions = NO_EXTENSIONS,
) {
	const definitions = componentDefinitions(extensions);
	const queries = new Map<string, ReturnType<typeof parseContentQuery>>();
	function visit(nodes: Array<{ type: string; props: Record<string, unknown> }>) {
		for (const node of nodes) {
			if (node.type === "ContentList" && node.props.source) {
				const query = parseContentQuery(node.props);
				queries.set(queryKey(query), query);
			}
			for (const slot of definitions[node.type as keyof typeof definitions]?.slots ?? [])
				if (Array.isArray(node.props[slot])) visit(node.props[slot] as typeof nodes);
		}
	}
	visit(document.data.content);
	if (queries.size > QUERY_BUDGET)
		throw new DocumentValidationError("Use at most five distinct content queries per document");
	return [...queries.values()].toSorted((a, b) => queryKey(a).localeCompare(queryKey(b)));
}
