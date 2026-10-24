import type { CSSProperties } from "react";

import { DocumentValidationError } from "./errors.js";
import { record } from "./validation.js";

export type Breakpoint = "base" | "tablet" | "mobile";
export type Responsive<T> = T & { tablet?: T; mobile?: T };
export const BREAKPOINTS = { tablet: 1023, mobile: 600 } as const;

export function parseResponsive<T>(value: unknown, parse: (input: unknown) => T): Responsive<T> {
	const { tablet, mobile, ...base } = record(value);
	return {
		...parse(base),
		...(tablet === undefined ? {} : { tablet: parse(tablet) }),
		...(mobile === undefined ? {} : { mobile: parse(mobile) }),
	};
}

// This allowlist matches the media rules in responsive.css. Values come only from validated props.
const properties: Record<string, string> = {
	color: "color",
	backgroundColor: "background-color",
	textAlign: "text-align",
	padding: "padding",
	marginBlockStart: "margin-block-start",
	marginBlockEnd: "margin-block-end",
	borderWidth: "border-width",
	borderStyle: "border-style",
	borderColor: "border-color",
	borderRadius: "border-radius",
	inlineSize: "inline-size",
	fontSize: "font-size",
	lineHeight: "line-height",
	marginInlineStart: "margin-inline-start",
	marginInlineEnd: "margin-inline-end",
	gap: "gap",
	maxInlineSize: "max-inline-size",
	flexDirection: "flex-direction",
	justifyContent: "justify-content",
	alignItems: "align-items",
	flexWrap: "flex-wrap",
	"--puck-grid-count": "grid-count",
	"--puck-column-span": "column-span",
};
type Styles = CSSProperties & { [key: `--${string}`]: string | number | undefined };
export function responsiveAttributes(
	className: string,
	base: Styles,
	tablet: Styles = {},
	mobile: Styles = {},
): { className?: string; style: CSSProperties } {
	const classes = className ? [className] : [];
	const style: Record<string, string | number | undefined> = { ...base };
	for (const [breakpoint, values] of [
		["t", tablet],
		["m", mobile],
	] as const) {
		for (const [property, value] of Object.entries(values)) {
			if (value === undefined || property === "boxSizing") continue;
			const name = properties[property];
			if (!name) throw new DocumentValidationError(`Unsupported responsive style: ${property}`);
			classes.push(`puck-${breakpoint}-${name}`);
			const unitless = property === "lineHeight" || property.startsWith("--");
			style[`--puck-${breakpoint}-${name}`] =
				typeof value === "number" && !unitless ? `${value}px` : value;
		}
	}
	if (classes.length > (className ? 1 : 0)) style.boxSizing = "border-box";
	return { className: classes.join(" ") || undefined, style };
}
