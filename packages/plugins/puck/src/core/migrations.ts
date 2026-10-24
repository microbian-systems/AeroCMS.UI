import { DocumentValidationError } from "./errors.js";
import { LEGACY_THEME } from "./theme.js";

export const DOCUMENT_VERSION = 2;
type RawDocument = Record<string, unknown>;

const migrations: Record<number, (document: RawDocument) => RawDocument> = {
	1: (document) => ({ ...document, version: 2, theme: { ...LEGACY_THEME } }),
};

/** Upgrade a copy; reading an older document must never rewrite the stored value. */
export function migrateDocument(document: RawDocument): RawDocument {
	if (
		typeof document.version !== "number" ||
		!Number.isInteger(document.version) ||
		document.version < 1 ||
		document.version > DOCUMENT_VERSION
	)
		throw new DocumentValidationError(
			"Unsupported visual document version. Keep the saved document and use a compatible plugin version.",
		);
	let result = { ...document };
	while (result.version !== DOCUMENT_VERSION) {
		const migration = migrations[result.version as number];
		if (!migration) throw new DocumentValidationError("Missing visual document migration");
		result = migration(result);
	}
	return result;
}
