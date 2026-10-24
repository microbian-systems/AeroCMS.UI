import { DocumentValidationError } from "./errors.js";
import { mediaReference } from "./media.js";
import { record, safeUrl, string } from "./validation.js";

function items<T>(
	value: unknown,
	keys: string[],
	parse: (item: Record<string, unknown>) => T,
): T[] {
	if (!Array.isArray(value) || value.length > 50)
		throw new DocumentValidationError("A list may contain at most 50 items");
	return value.map((entry) => {
		const item = record(entry);
		if (Object.keys(item).some((key) => !keys.includes(key)))
			throw new DocumentValidationError("Unknown list item property");
		return parse(item);
	});
}

export function featureItems(value: unknown) {
	return items(value, ["title", "text", "href"], (item) => ({
		title: string(item.title, 300),
		text: string(item.text, 4000),
		href: safeUrl(item.href),
	}));
}

export function logoItems(value: unknown) {
	return items(value, ["image", "name", "href"], (item) => {
		const name = string(item.name, 300);
		if (!name.trim()) throw new DocumentValidationError("A logo needs an organization name");
		return { image: mediaReference(item.image), name, href: safeUrl(item.href) };
	});
}
