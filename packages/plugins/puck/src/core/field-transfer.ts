import { MAX_DOCUMENT_BYTES, parseDocument, type VisualDocument } from "./document.js";
import { DocumentValidationError } from "./errors.js";
import { NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";
import {
	validateFieldProfile,
	type FieldProfile,
	defaultFieldProfile,
	fieldBlocks,
} from "./field-profile.js";
import type { ComponentSet } from "./registry.js";
import { record } from "./validation.js";

export function importField(
	text: string,
	set: ComponentSet,
	profile?: FieldProfile,
	extensions = NO_EXTENSIONS,
): VisualDocument {
	if (new TextEncoder().encode(text).length > MAX_DOCUMENT_BYTES + 1000)
		throw new DocumentValidationError("Field import exceeds 1 MB");
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new DocumentValidationError("Invalid JSON field import");
	}
	const envelope = record(raw);
	if (envelope.format !== undefined) {
		if (
			envelope.format !== "emdash-puck-field" ||
			envelope.version !== 1 ||
			Object.keys(envelope).some((key) => !["format", "version", "document"].includes(key))
		)
			throw new DocumentValidationError("Unsupported field export format");
		raw = envelope.document;
	}
	const document = parseDocument(raw, set, extensions);
	validateFieldProfile(document, profile, extensions);
	return document;
}
export function exportField(
	value: VisualDocument,
	profile?: FieldProfile,
	extensions = NO_EXTENSIONS,
) {
	const document = parseDocument(value, value.componentSet, extensions);
	validateFieldProfile(document, profile, extensions);
	return JSON.stringify({ format: "emdash-puck-field", version: 1, document });
}
export function starterFieldProfile(
	kind: "article" | "marketing",
	set: ComponentSet,
	extensions: PuckExtensions = NO_EXTENSIONS,
): FieldProfile {
	const base = defaultFieldProfile(set, extensions);
	return {
		...base,
		defaultTheme: "site",
		...(kind === "article"
			? {
					allowedBlocks: fieldBlocks(set, extensions).filter((name) =>
						[
							"Heading",
							"Text",
							"RichText",
							"List",
							"Quote",
							"Image",
							"Button",
							"ContentList",
							"Divider",
						].includes(name),
					),
					allowAppearance: false,
					allowLayout: false,
				}
			: {}),
	};
}
