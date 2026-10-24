import { bindingFieldName, resolveBoundProps } from "./bindings.js";
import { parseDocument } from "./document.js";
import { componentDefinitions, NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";

/** Read a fragment from an entry already resolved by EmDash's public or preview loader. */
export function entryFieldDocument(
	entry: { data: object },
	field: string,
	extensions: PuckExtensions = NO_EXTENSIONS,
	bindingFields: readonly string[] = [],
) {
	const data = entry.data as Record<string, unknown>;
	const value = Object.hasOwn(data, field) ? data[field] : undefined;
	if (value == null) return null;
	const document = parseDocument(value, "fragment", extensions);
	const values = Object.fromEntries(
		bindingFields
			.filter((name) => bindingFieldName(name) && Object.hasOwn(data, name))
			.map((name) => [name, data[name]]),
	);
	const definitions = componentDefinitions(extensions);
	function visit(nodes: Array<{ type: string; props: Record<string, unknown> }>) {
		for (const node of nodes) {
			node.props = resolveBoundProps(node.type, node.props, values);
			for (const slot of definitions[node.type as keyof typeof definitions].slots)
				if (Array.isArray(node.props[slot])) visit(node.props[slot] as typeof nodes);
		}
	}
	visit(document.data.content);
	return parseDocument(document, "fragment", extensions);
}
