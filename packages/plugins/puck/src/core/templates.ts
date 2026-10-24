import { emptyDocument, parseDocument, type VisualDocument } from "./document.js";
import { DocumentValidationError } from "./errors.js";
import { componentDefinitions, NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
import { COMPONENTS } from "./registry.js";

export type TemplateKind = "page" | "section";
export interface TemplateContent {
	kind: TemplateKind;
	document: VisualDocument;
}
type Node = { type: string; props: Record<string, unknown> & { id: string } };

function walk(nodes: Node[], extensions: PuckExtensions, visit: (node: Node) => void) {
	const definitions = componentDefinitions(extensions);
	for (const node of nodes) {
		visit(node);
		for (const slot of definitions[node.type as keyof typeof definitions].slots)
			walk((node.props[slot] ?? []) as Node[], extensions, visit);
	}
}

export function captureTemplate(
	document: VisualDocument,
	kind: TemplateKind,
	selectedId?: string,
	extensions: PuckExtensions = NO_EXTENSIONS,
): TemplateContent {
	const parsed = parseDocument(document, undefined, extensions);
	if (kind === "page" && parsed.componentSet !== "page")
		throw new DocumentValidationError("Page templates require a page editor");
	if (kind === "section") {
		let selected: Node | undefined;
		walk(parsed.data.content, extensions, (node) => {
			if (node.props.id === selectedId) selected = node;
		});
		if (!selected) throw new DocumentValidationError("Select a block to save as a section");
		parsed.data.content = [selected] as VisualDocument["data"]["content"];
	}
	if (!parsed.data.content.length) throw new DocumentValidationError("The template is empty");
	return { kind, document: parsed };
}

/** Only registered component IDs are remapped; media IDs and authored links remain intact. */
export function insertTemplate(
	target: VisualDocument,
	template: TemplateContent,
	extensions: PuckExtensions = NO_EXTENSIONS,
	newId: () => string = () => crypto.randomUUID(),
): VisualDocument {
	const result = parseDocument(target, undefined, extensions);
	if (template.kind === "page" && target.componentSet !== "page")
		throw new DocumentValidationError("Page templates cannot be inserted into fragment fields");
	const source = parseDocument(template.document, undefined, extensions);
	const used = new Set<string>();
	walk(result.data.content, extensions, (node) => used.add(node.props.id));
	// Reserve source IDs too so every inserted component receives a genuinely new identity.
	walk(source.data.content, extensions, (node) => used.add(node.props.id));
	walk(source.data.content, extensions, (node) => {
		let id = "";
		for (let attempt = 0; attempt < 20; attempt++) {
			id = newId();
			if (!used.has(id)) break;
		}
		if (used.has(id)) throw new DocumentValidationError("Could not allocate unique block IDs");
		used.add(id);
		node.props.id = id;
	});
	result.data.content.push(...source.data.content);
	return parseDocument(result, target.componentSet, extensions);
}

function block(
	type: keyof typeof COMPONENTS,
	id: string,
	props: Record<string, unknown> = {},
): Node {
	return { type, props: { ...structuredClone(COMPONENTS[type].defaultProps), ...props, id } };
}
function starter(kind: TemplateKind, nodes: Node[]): TemplateContent {
	const document = emptyDocument(kind === "page" ? "page" : "fragment");
	document.data.content = nodes as VisualDocument["data"]["content"];
	return { kind, document: parseDocument(document) };
}

export const STARTER_TEMPLATES = {
	landing: starter("page", [
		block("Hero", "starter-hero"),
		block("FeatureList", "starter-features"),
		block("CTA", "starter-cta"),
	]),
	about: starter("page", [
		block("Heading", "starter-heading"),
		block("Text", "starter-text"),
		block("Testimonial", "starter-quote"),
	]),
	features: starter("section", [
		block("Container", "starter-container", {
			content: [block("Heading", "starter-heading"), block("FeatureList", "starter-features")],
		}),
	]),
	cta: starter("section", [
		block("CTA", "starter-cta", { actions: [block("Button", "starter-button")] }),
	]),
};
