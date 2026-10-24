import { DocumentValidationError } from "./errors.js";
import { record, safeUrl, string } from "./validation.js";

export type FieldBindings = Record<string, string>;
export interface EntryField {
	name: string;
	label: string;
	kind: string;
	value: unknown;
}
type Target = "text" | "url" | "image";
export const BINDING_TARGETS: Record<string, Record<string, Target>> = {
	Heading: { text: "text" },
	Text: { text: "text" },
	Hero: { title: "text", text: "text", eyebrow: "text", alt: "text", image: "image" },
	Card: { title: "text", text: "text", alt: "text", image: "image" },
	CTA: { title: "text", text: "text" },
	Button: { label: "text", href: "url" },
	Image: { image: "image", alt: "text", caption: "text" },
	Quote: { text: "text", attribution: "text", citation: "url" },
};
const FIELD_NAME = /^[a-zA-Z][a-zA-Z0-9_]{0,99}$/;
export function bindingFieldName(name: string) {
	return FIELD_NAME.test(name) && !["constructor", "prototype", "__proto__"].includes(name);
}
export function parseBindings(value: unknown, type: string): FieldBindings {
	const bindings = record(value);
	const targets = Object.hasOwn(BINDING_TARGETS, type) ? BINDING_TARGETS[type]! : {};
	return Object.fromEntries(
		Object.entries(bindings).map(([target, raw]) => {
			const field = string(raw, 100);
			if (!Object.hasOwn(targets, target) || (field !== "" && !bindingFieldName(field)))
				throw new DocumentValidationError(`Invalid field binding on ${type}`);
			return [target, field];
		}),
	);
}
export function compatibleField(target: Target, kind: string) {
	return target === "image"
		? kind === "image"
		: target === "url"
			? ["url", "string"].includes(kind)
			: ["string", "number", "select", "datetime"].includes(kind);
}

/** Resolve only explicitly supplied entry fields; never traverse paths or query another entry. */
export function resolveBoundProps(
	type: string,
	props: Record<string, unknown>,
	values: Record<string, unknown> = {},
	editing = false,
): Record<string, unknown> {
	if (!props.bindings || !Object.hasOwn(BINDING_TARGETS, type)) return props;
	const result = { ...props };
	for (const [target, field] of Object.entries(parseBindings(props.bindings, type))) {
		if (!field || !Object.hasOwn(values, field) || values[field] == null) continue;
		const value = values[field];
		try {
			switch (BINDING_TARGETS[type]![target]) {
				case "text": {
					const text = typeof value === "number" && Number.isFinite(value) ? String(value) : value;
					const max =
						target === "title" || target === "eyebrow"
							? 300
							: target === "label"
								? 200
								: target === "alt"
									? 1000
									: target === "caption"
										? 2000
										: target === "text" && type !== "Heading"
											? 10_000
											: 500;
					result[target] = string(text, max);
					break;
				}
				case "url":
					result[target] = safeUrl(value, type === "Button");
					break;
				case "image": {
					const image = record(value);
					const id = string(image.id, 200);
					result[target] = { id, url: editing ? safeUrl(image.previewUrl ?? image.src ?? "") : "" };
					break;
				}
			}
		} catch (error) {
			if (!(error instanceof DocumentValidationError)) throw error;
		}
	}
	return result;
}
