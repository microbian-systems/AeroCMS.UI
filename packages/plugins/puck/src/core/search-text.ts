import sanitizeHtml from "sanitize-html";

import type { VisualDocument } from "./document.js";

const TEXT_FIELDS = new Set([
	"title",
	"text",
	"html",
	"body",
	"quote",
	"author",
	"detail",
	"citation",
	"caption",
	"alt",
	"name",
	"label",
	"eyebrow",
	"code",
]);
const HTML_FIELDS = new Set(["html", "body"]);
const BLOCK_BOUNDARY = /<\/(?:p|div|h[1-6]|li|blockquote|pre|td|th)>|<br\s*\/?\s*>/gi;

/** Index authored text, excluding URLs, IDs, theme values and external menu/form contents. */
export function extractPageText(document: VisualDocument): string {
	const parts: string[] = [];
	function visit(value: unknown, key = "") {
		if (typeof value === "string" && TEXT_FIELDS.has(key)) {
			const text = HTML_FIELDS.has(key)
				? sanitizeHtml(value.replace(BLOCK_BOUNDARY, "$& "), {
						allowedTags: [],
						allowedAttributes: {},
					})
				: value;
			parts.push(
				text.replace(
					/&(?:amp|lt|gt|quot|apos|nbsp);/g,
					(entity) =>
						({
							"&amp;": "&",
							"&lt;": "<",
							"&gt;": ">",
							"&quot;": '"',
							"&apos;": "'",
							"&nbsp;": " ",
						})[entity] ?? entity,
				),
			);
		} else if (Array.isArray(value)) {
			for (const child of value) visit(child, key);
		} else if (value && typeof value === "object") {
			const object = value as Record<string, unknown>;
			if (object.type === "Navigation" || object.type === "Form" || object.type === "Embed") return;
			for (const [name, child] of Object.entries(object)) {
				if (!["theme", "appearance", "style", "image", "media", "poster", "display"].includes(name))
					visit(child, name);
			}
		}
	}
	visit(document.data.content);
	return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 250_000);
}
