import type { CSSProperties } from "react";

import { DocumentValidationError } from "./errors.js";
import { parseResponsive, responsiveAttributes, type Responsive } from "./responsive.js";
import { record } from "./validation.js";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const COLOR_TOKENS = ["text", "background", "surface", "accent", "onAccent"] as const;
export type Appearance = {
	textColor?: string;
	backgroundColor?: string;
	borderColor?: string;
	align?: "start" | "center" | "end";
	padding?: number;
	spaceBefore?: number;
	spaceAfter?: number;
	borderWidth?: number;
	radius?: number;
	width?: number;
	fontSize?: number;
	lineHeight?: number;
};

export const APPEARANCE_LIMITS = {
	padding: [0, 160],
	spaceBefore: [0, 240],
	spaceAfter: [0, 240],
	borderWidth: [0, 12],
	radius: [0, 120],
	width: [1, 100],
	fontSize: [8, 160],
	lineHeight: [100, 240],
} as const;
export const COLOR_KEYS = ["textColor", "backgroundColor", "borderColor"] as const;

function parseAppearanceValues(value: unknown): Appearance {
	const input = record(value);
	const result: Record<string, unknown> = {};
	for (const [key, val] of Object.entries(input)) {
		if ((COLOR_KEYS as readonly string[]).includes(key)) {
			if (
				typeof val !== "string" ||
				!(
					HEX_COLOR.test(val) ||
					val === "transparent" ||
					(COLOR_TOKENS as readonly string[]).includes(val)
				)
			)
				throw new DocumentValidationError(`Invalid appearance ${key}`);
		} else if (key === "align") {
			if (typeof val !== "string" || !["start", "center", "end"].includes(val))
				throw new DocumentValidationError("Invalid appearance alignment");
		} else if (Object.hasOwn(APPEARANCE_LIMITS, key)) {
			const [min, max] = APPEARANCE_LIMITS[key as keyof typeof APPEARANCE_LIMITS];
			if (typeof val !== "number" || !Number.isInteger(val) || val < min || val > max)
				throw new DocumentValidationError(`Appearance ${key} must be ${min}–${max}`);
		} else throw new DocumentValidationError(`Unknown appearance property: ${key}`);
		result[key] = val;
	}
	return result;
}

export function parseAppearance(value: unknown): Responsive<Appearance> {
	return parseResponsive(value, parseAppearanceValues);
}

export function appearanceProps(props: Record<string, unknown>): {
	appearance?: Responsive<Appearance>;
} {
	return props.appearance === undefined ? {} : { appearance: parseAppearance(props.appearance) };
}

const colors: Record<string, string> = {
	text: "var(--puck-page-text)",
	background: "var(--puck-page-background)",
	surface: "var(--puck-page-surface)",
	accent: "var(--puck-page-accent)",
	onAccent: "var(--puck-page-on-accent)",
};

export function appearanceStyle(value: Appearance = {}): CSSProperties {
	const color = (v?: string) => v && (Object.hasOwn(colors, v) ? colors[v] : v);
	return {
		color: color(value.textColor),
		backgroundColor: color(value.backgroundColor),
		textAlign: value.align,
		padding: value.padding,
		marginBlockStart: value.spaceBefore,
		marginBlockEnd: value.spaceAfter,
		borderWidth: value.borderWidth,
		borderStyle: value.borderWidth === undefined ? undefined : "solid",
		borderColor: color(value.borderColor),
		borderRadius: value.radius,
		inlineSize: value.width === undefined ? undefined : `${value.width}%`,
		fontSize: value.fontSize,
		lineHeight: value.lineHeight === undefined ? undefined : value.lineHeight / 100,
		boxSizing: Object.keys(value).length ? "border-box" : undefined,
	};
}

export function appearanceAttributes(
	className: string,
	value: Responsive<Appearance> = {},
	base: CSSProperties = {},
	image = false,
) {
	const styles = (v: Appearance = {}) => ({
		...appearanceStyle(v),
		...(image && v.align
			? {
					marginInlineStart: v.align === "start" ? 0 : "auto",
					marginInlineEnd: v.align === "end" ? 0 : "auto",
				}
			: {}),
	});
	return responsiveAttributes(
		className,
		{ ...base, ...styles(value) },
		styles(value.tablet),
		styles(value.mobile),
	);
}
