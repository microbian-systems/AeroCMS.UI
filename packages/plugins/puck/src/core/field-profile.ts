import { emptyDocument, parseDocument, type VisualDocument } from "./document.js";
import { DocumentValidationError } from "./errors.js";
import { componentDefinitions, NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
import { LAYOUT_TYPES } from "./layout.js";
import { BLOCK_TYPES, type ComponentSet } from "./registry.js";
import { record } from "./validation.js";

export interface FieldProfile {
	version: 1;
	allowedBlocks: string[];
	allowAppearance: boolean;
	allowLayout: boolean;
	defaultTheme: "local" | "site";
}

export function fieldBlocks(set: ComponentSet, extensions: PuckExtensions = NO_EXTENSIONS) {
	return Object.entries(componentDefinitions(extensions))
		.filter(([, definition]) => definition.sets.includes(set))
		.map(([name]) => name);
}

export function defaultFieldProfile(set: ComponentSet, extensions = NO_EXTENSIONS): FieldProfile {
	return {
		version: 1,
		allowedBlocks: fieldBlocks(set, extensions),
		allowAppearance: true,
		allowLayout: true,
		defaultTheme: "local",
	};
}

export function readFieldProfile(
	options: unknown,
	set: ComponentSet,
	extensions = NO_EXTENSIONS,
): FieldProfile | undefined {
	if (options == null || Array.isArray(options)) return undefined;
	const raw = record(options).puckProfile;
	if (raw === undefined) return undefined;
	const p = raw && typeof raw === "object" && !Array.isArray(raw) ? record(raw) : {};
	const available = fieldBlocks(set, extensions);
	if (
		p.version !== 1 ||
		Object.keys(p).some(
			(key) =>
				!["version", "allowedBlocks", "allowAppearance", "allowLayout", "defaultTheme"].includes(
					key,
				),
		) ||
		!Array.isArray(p.allowedBlocks) ||
		p.allowedBlocks.length > available.length ||
		p.allowedBlocks.some((name) => typeof name !== "string" || !available.includes(name)) ||
		new Set(p.allowedBlocks).size !== p.allowedBlocks.length ||
		typeof p.allowAppearance !== "boolean" ||
		typeof p.allowLayout !== "boolean" ||
		(p.defaultTheme !== "local" && p.defaultTheme !== "site")
	)
		throw new DocumentValidationError("Invalid Puck field profile. Update the field settings.");
	return {
		version: 1,
		allowedBlocks: p.allowedBlocks as string[],
		allowAppearance: p.allowAppearance,
		allowLayout: p.allowLayout,
		defaultTheme: p.defaultTheme,
	};
}

export function emptyFieldDocument(set: ComponentSet, profile?: FieldProfile): VisualDocument {
	const document = emptyDocument(set);
	if (profile?.defaultTheme === "site") document.theme.site = true;
	return document;
}

function hasValues(value: unknown): boolean {
	return (
		value != null &&
		Object.values(record(value)).some((v) =>
			typeof v === "object" && v !== null ? hasValues(v) : v !== undefined,
		)
	);
}

export function validateFieldProfile(
	document: VisualDocument,
	profile: FieldProfile | undefined,
	extensions = NO_EXTENSIONS,
): void {
	if (!profile) return;
	const definitions = componentDefinitions(extensions);
	function visit(nodes: unknown) {
		if (!Array.isArray(nodes)) return;
		for (const raw of nodes) {
			const node = record(raw);
			const type = String(node.type);
			if (!profile!.allowedBlocks.includes(type))
				throw new DocumentValidationError(`This field profile does not allow ${type} blocks.`);
			const props = record(node.props);
			if (
				!profile!.allowAppearance &&
				(BLOCK_TYPES as readonly string[]).includes(type) &&
				hasValues(props.appearance)
			)
				throw new DocumentValidationError(
					`This field profile does not allow Appearance overrides (${type}).`,
				);
			if (
				!profile!.allowLayout &&
				(LAYOUT_TYPES as readonly string[]).includes(type) &&
				hasValues(props.layout)
			)
				throw new DocumentValidationError(
					`This field profile does not allow Layout overrides (${type}).`,
				);
			for (const slot of definitions[type as keyof typeof definitions].slots) visit(props[slot]);
		}
	}
	visit(document.data.content);
}

export function parseFieldDocument(
	value: unknown,
	set: ComponentSet,
	options?: unknown,
	extensions = NO_EXTENSIONS,
) {
	const profile = readFieldProfile(options, set, extensions);
	const document = parseDocument(value, set, extensions);
	validateFieldProfile(document, profile, extensions);
	return document;
}
