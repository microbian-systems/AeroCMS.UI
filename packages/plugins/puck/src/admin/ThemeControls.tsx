import { useLingui } from "@lingui/react";

import { THEME_PRESETS, type PageTheme } from "../core/theme.js";

const PARTIAL_COLOR = /^#[0-9a-fA-F]{0,6}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;

export function ThemeControls({
	theme,
	onChange,
	disabled,
	allowSite = true,
}: {
	theme: PageTheme;
	onChange: (theme: PageTheme) => void;
	disabled: boolean;
	allowSite?: boolean;
}) {
	const { i18n } = useLingui();
	const colors = {
		background: i18n._({ id: "puck.theme.background", message: "Page background" }),
		text: i18n._({ id: "puck.theme.text", message: "Text color" }),
		surface: i18n._({ id: "puck.theme.surface", message: "Hero background" }),
		accent: i18n._({ id: "puck.theme.accent", message: "Button background" }),
		onAccent: i18n._({ id: "puck.theme.onAccent", message: "Button text" }),
	};
	const fonts = {
		inherit: i18n._({ id: "puck.theme.inherit", message: "Inherit site font" }),
		system: i18n._({ id: "puck.theme.system", message: "System sans serif" }),
		serif: i18n._({ id: "puck.theme.serif", message: "Georgia serif" }),
		mono: i18n._({ id: "puck.theme.mono", message: "Monospace" }),
	};
	const presets = {
		legacy: i18n._({ id: "puck.theme.legacy", message: "Original (legacy)" }),
		light: i18n._({ id: "puck.theme.light", message: "Light" }),
		dark: i18n._({ id: "puck.theme.dark", message: "Dark" }),
		forest: i18n._({ id: "puck.theme.forest", message: "Forest" }),
	};
	const selected =
		Object.entries(THEME_PRESETS).find(([, preset]) =>
			Object.keys(preset).every(
				(key) => theme[key as keyof PageTheme] === preset[key as keyof PageTheme],
			),
		)?.[0] ?? "custom";
	return (
		<details className="puck-theme">
			<summary>{i18n._({ id: "puck.theme.title", message: "Page theme" })}</summary>
			<p>
				{i18n._({
					id: "puck.theme.help",
					message:
						"Save keeps these theme values in your draft. Each page, header and footer chooses its theme independently. Global values apply only after publication and explicit opt-in.",
				})}
			</p>
			{allowSite && (
				<label className="puck-theme-check">
					<input
						type="checkbox"
						checked={!!theme.site}
						disabled={disabled}
						onChange={(e) => {
							const { site: _site, ...local } = theme;
							onChange(e.target.checked ? { ...local, site: true } : local);
						}}
					/>
					{i18n._({ id: "puck.theme.site", message: "Use published global theme" })}
				</label>
			)}
			{theme.site && (
				<p>
					{i18n._({
						id: "puck.theme.fallback",
						message:
							"The published global theme supplies these values. Your local theme is kept as a fallback if it is unpublished. Block appearance overrides still apply.",
					})}
				</p>
			)}
			<fieldset disabled={disabled || !!theme.site} className="puck-theme-fields">
				<label>
					{i18n._({ id: "puck.theme.preset", message: "Theme preset" })}
					<select
						value={selected}
						onChange={(e) => {
							const preset = THEME_PRESETS[e.target.value as keyof typeof THEME_PRESETS];
							if (preset) onChange({ ...preset });
						}}
					>
						<option value="custom" disabled>
							{i18n._({ id: "puck.theme.custom", message: "Custom" })}
						</option>
						{Object.entries(presets).map(([value, label]) => (
							<option key={value} value={value}>
								{label}
							</option>
						))}
					</select>
				</label>
				<label className="puck-theme-check">
					<input
						type="checkbox"
						checked={theme.background === "transparent"}
						onChange={(e) =>
							onChange({ ...theme, background: e.target.checked ? "transparent" : "#ffffff" })
						}
					/>
					{i18n._({ id: "puck.theme.transparent", message: "Transparent page background" })}
				</label>
				{Object.entries(colors).map(([key, label]) => {
					const colorKey = key as keyof typeof colors;
					const transparent = theme[colorKey] === "transparent";
					return (
						<label key={key}>
							{label}
							<span className="puck-color-field">
								<input
									type="color"
									aria-label={`${label} ${i18n._({ id: "puck.theme.picker", message: "picker" })}`}
									disabled={transparent}
									value={COLOR.test(theme[colorKey]) ? theme[colorKey] : "#ffffff"}
									onChange={(e) => onChange({ ...theme, [key]: e.target.value })}
								/>
								<input
									type="text"
									aria-label={label}
									disabled={transparent}
									value={theme[colorKey]}
									maxLength={7}
									spellCheck={false}
									aria-invalid={!transparent && !COLOR.test(theme[colorKey])}
									onChange={(e) => {
										if (PARTIAL_COLOR.test(e.target.value) || e.target.value === "")
											onChange({ ...theme, [key]: e.target.value });
									}}
								/>
							</span>
						</label>
					);
				})}
				{(["bodyFont", "headingFont"] as const).map((key) => (
					<label key={key}>
						{key === "bodyFont"
							? i18n._({ id: "puck.theme.bodyFont", message: "Body font" })
							: i18n._({ id: "puck.theme.headingFont", message: "Heading font" })}
						<select
							value={theme[key]}
							onChange={(e) =>
								onChange({ ...theme, [key]: e.target.value as PageTheme[typeof key] })
							}
						>
							{Object.entries(fonts).map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
					</label>
				))}
				<label>
					{i18n._({ id: "puck.theme.width", message: "Content width" })}: {theme.contentWidth}px
					<input
						type="range"
						aria-label={i18n._({ id: "puck.theme.width", message: "Content width" })}
						min={320}
						max={1920}
						step={40}
						value={theme.contentWidth}
						onChange={(e) => onChange({ ...theme, contentWidth: Number(e.target.value) })}
					/>
				</label>
			</fieldset>
		</details>
	);
}
