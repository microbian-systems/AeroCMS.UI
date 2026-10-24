import { DocumentValidationError } from "./errors.js";

export function record(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== "object" || Array.isArray(value))
		throw new DocumentValidationError("Expected an object");
	return value as Record<string, unknown>;
}

export function string(value: unknown, max = 10_000): string {
	if (typeof value !== "string" || value.length > max)
		throw new DocumentValidationError("Invalid or oversized text");
	return value;
}

/** Only ordinary web links and local paths; never script/data URLs or protocol-relative URLs. */
export function safeUrl(value: unknown, allowMail = false): string {
	const url = string(value, 2_048);
	for (const char of url) {
		if (char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127 || char === "\\")
			throw new DocumentValidationError("Invalid URL");
	}
	if (url === "" || (url.startsWith("/") && !url.startsWith("//")) || url.startsWith("#"))
		return url;
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		throw new DocumentValidationError("Invalid URL");
	}
	if (
		["https:", "http:", ...(allowMail ? ["mailto:"] : [])].includes(parsed.protocol) &&
		!parsed.username &&
		!parsed.password
	)
		return url;
	throw new DocumentValidationError("Unsupported URL protocol");
}
