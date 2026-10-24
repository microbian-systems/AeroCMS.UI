import type { CSSProperties } from "react";

import { DocumentValidationError } from "./errors.js";

export interface PageTheme {
	site?: true;
	background: string;
	text: string;
	surface: string;
	accent: string;
	onAccent: string;
	bodyFont: "inherit" | "system" | "serif" | "mono";
	headingFont: "inherit" | "system" | "serif" | "mono";
	contentWidth: number;
}

export const LEGACY_THEME: Readonly<PageTheme> = Object.freeze({
	background: "transparent",
	text: "#172033",
	surface: "#eaf0ff",
	accent: "#234ac7",
	onAccent: "#ffffff",
	bodyFont: "system",
	headingFont: "inherit",
	contentWidth: 1200,
});

export const THEME_PRESETS = {
	legacy: LEGACY_THEME,
	light: { ...LEGACY_THEME, background: "#ffffff", headingFont: "system" },
	dark: {
		...LEGACY_THEME,
		background: "#111827",
		headingFont: "system",
		text: "#f9fafb",
		surface: "#1f2937",
		accent: "#93c5fd",
		onAccent: "#111827",
	},
	forest: {
		...LEGACY_THEME,
		background: "#f8faf5",
		text: "#173b2c",
		surface: "#e2f0e7",
		accent: "#236b46",
		onAccent: "#ffffff",
		headingFont: "serif",
	},
} satisfies Record<string, Readonly<PageTheme>>;

const COLOR = /^#[0-9a-fA-F]{6}$/;
const FONTS = {
	inherit: "inherit",
	system: "system-ui, sans-serif",
	serif: "Georgia, 'Times New Roman', serif",
	mono: "ui-monospace, monospace",
};

export function parseTheme(value: unknown): PageTheme {
	if (!value || typeof value !== "object" || Array.isArray(value))
		throw new DocumentValidationError("A page theme is required");
	const theme = value as Record<string, unknown>;
	if (Object.keys(theme).some((key) => key !== "site" && !Object.hasOwn(LEGACY_THEME, key)))
		throw new DocumentValidationError("Unknown theme property");
	if (theme.site !== undefined && theme.site !== true)
		throw new DocumentValidationError("Invalid global theme inheritance");
	for (const key of ["background", "text", "surface", "accent", "onAccent"] as const) {
		if (key === "background" && theme[key] === "transparent") continue;
		if (typeof theme[key] !== "string" || !COLOR.test(theme[key]))
			throw new DocumentValidationError(`Theme ${key} must be a six-digit hex color`);
	}
	for (const key of ["bodyFont", "headingFont"] as const) {
		if (typeof theme[key] !== "string" || !Object.hasOwn(FONTS, theme[key]))
			throw new DocumentValidationError(`Unsupported theme ${key}`);
	}
	if (
		typeof theme.contentWidth !== "number" ||
		!Number.isInteger(theme.contentWidth) ||
		theme.contentWidth < 320 ||
		theme.contentWidth > 1920
	)
		throw new DocumentValidationError("Theme content width must be 320–1920 pixels");
	return { ...theme } as unknown as PageTheme;
}

export function themeStyle(theme: PageTheme): CSSProperties {
	return {
		"--puck-page-background": theme.background,
		"--puck-page-text": theme.text,
		"--puck-page-surface": theme.surface,
		"--puck-page-accent": theme.accent,
		"--puck-page-on-accent": theme.onAccent,
		"--puck-page-body-font": FONTS[theme.bodyFont],
		"--puck-page-heading-font": FONTS[theme.headingFont],
		"--puck-page-width": `${theme.contentWidth}px`,
	} as CSSProperties;
}
