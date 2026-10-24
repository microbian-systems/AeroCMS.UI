import type { CSSProperties } from "react";

import { DocumentValidationError } from "./errors.js";
import { parseResponsive, type Responsive } from "./responsive.js";
import { record } from "./validation.js";

export const LAYOUT_TYPES = ["Container", "Stack", "Row", "Grid", "Column"] as const;
export type LayoutType = (typeof LAYOUT_TYPES)[number];
export type Layout = {
	gap?: number;
	maxWidth?: number;
	columns?: number;
	span?: number;
	direction?: "row" | "column";
	justify?: "start" | "center" | "end" | "space-between";
	items?: "start" | "center" | "end" | "stretch";
	wrap?: "wrap" | "nowrap";
};
export const LAYOUT_LIMITS = {
	gap: [0, 160],
	maxWidth: [160, 2400],
	columns: [1, 12],
	span: [1, 12],
} as const;
export const LAYOUT_KEYS: Record<LayoutType, (keyof Layout)[]> = {
	Container: ["maxWidth"],
	Stack: ["gap", "direction", "justify", "items", "wrap"],
	Row: ["gap", "direction", "justify", "items", "wrap"],
	Grid: ["columns", "gap", "items"],
	Column: ["span", "gap"],
};
export const LAYOUT_DEFAULTS: Record<LayoutType, Layout> = {
	Container: { maxWidth: 1100 },
	Stack: { gap: 24, direction: "column", justify: "start", items: "stretch", wrap: "nowrap" },
	Row: { gap: 24, direction: "row", justify: "start", items: "stretch", wrap: "wrap" },
	Grid: { columns: 2, gap: 24, items: "stretch" },
	Column: { span: 1, gap: 16 },
};
const options = {
	direction: ["row", "column"],
	justify: ["start", "center", "end", "space-between"],
	items: ["start", "center", "end", "stretch"],
	wrap: ["wrap", "nowrap"],
};
export function parseLayout(value: unknown, type: LayoutType): Responsive<Layout> {
	return parseResponsive(value, (input) => {
		const result: Record<string, unknown> = {};
		for (const [key, val] of Object.entries(record(input))) {
			if (!LAYOUT_KEYS[type].includes(key as keyof Layout))
				throw new DocumentValidationError(`Unknown ${type} layout property: ${key}`);
			if (Object.hasOwn(LAYOUT_LIMITS, key)) {
				const [min, max] = LAYOUT_LIMITS[key as keyof typeof LAYOUT_LIMITS];
				if (typeof val !== "number" || !Number.isInteger(val) || val < min || val > max)
					throw new DocumentValidationError(`Layout ${key} must be ${min}–${max}`);
			} else if (typeof val !== "string" || !options[key as keyof typeof options].includes(val))
				throw new DocumentValidationError(`Invalid layout ${key}`);
			result[key] = val;
		}
		return result;
	});
}
export function layoutProps(
	props: Record<string, unknown>,
	type: LayoutType,
): { layout?: Responsive<Layout> } {
	return props.layout === undefined ? {} : { layout: parseLayout(props.layout, type) };
}
export function layoutStyle(
	value: Layout = {},
): CSSProperties & { [key: `--${string}`]: string | number | undefined } {
	return {
		gap: value.gap,
		maxInlineSize: value.maxWidth,
		flexDirection: value.direction,
		justifyContent: value.justify,
		alignItems: value.items,
		flexWrap: value.wrap,
		"--puck-grid-count": value.columns,
		"--puck-column-span": value.span,
	};
}
