import { Button, Input, Select } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";

import {
	APPEARANCE_LIMITS,
	COLOR_KEYS,
	COLOR_TOKENS,
	type Appearance,
} from "../core/appearance.js";
import type { Responsive } from "../core/responsive.js";
import { BreakpointControls } from "./BreakpointControls.js";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function AppearanceControls({
	value = {},
	onChange,
}: {
	value?: Responsive<Appearance>;
	onChange: (value: Responsive<Appearance>) => void;
}) {
	const { i18n } = useLingui();
	return (
		<BreakpointControls
			panel="appearance"
			value={value}
			onChange={onChange}
			defaults={{}}
			label={i18n._({ id: "puck.appearance.breakpoint", message: "Appearance breakpoint" })}
		>
			{(current, inherited, change) => (
				<AppearanceValues
					value={current}
					inherited={inherited}
					onChange={change}
					onReset={() => onChange({})}
				/>
			)}
		</BreakpointControls>
	);
}

function AppearanceValues({
	value = {},
	onChange,
	inherited,
	onReset,
}: {
	value?: Appearance;
	inherited: Appearance;
	onReset: () => void;
	onChange: (value: Appearance) => void;
}) {
	const { i18n } = useLingui();
	const inherit = i18n._({ id: "puck.appearance.inherit", message: "Inherited" });
	const labels = {
		textColor: i18n._({ id: "puck.appearance.text", message: "Block text color" }),
		backgroundColor: i18n._({ id: "puck.appearance.background", message: "Block background" }),
		borderColor: i18n._({ id: "puck.appearance.borderColor", message: "Border color" }),
		padding: i18n._({ id: "puck.appearance.padding", message: "Padding (px)" }),
		spaceBefore: i18n._({ id: "puck.appearance.before", message: "Space before (px)" }),
		spaceAfter: i18n._({ id: "puck.appearance.after", message: "Space after (px)" }),
		borderWidth: i18n._({ id: "puck.appearance.border", message: "Border width (px)" }),
		radius: i18n._({ id: "puck.appearance.radius", message: "Corner radius (px)" }),
		fontSize: i18n._({ id: "puck.appearance.fontSize", message: "Font size (px)" }),
		lineHeight: i18n._({ id: "puck.appearance.lineHeight", message: "Line height (%)" }),
		width: i18n._({ id: "puck.appearance.width", message: "Width (%)" }),
	};
	const colorOptions = {
		inherit,
		text: i18n._({ id: "puck.appearance.themeText", message: "Theme text" }),
		background: i18n._({ id: "puck.appearance.themeBackground", message: "Theme background" }),
		surface: i18n._({ id: "puck.appearance.themeSurface", message: "Theme surface" }),
		accent: i18n._({ id: "puck.appearance.themeAccent", message: "Theme accent" }),
		onAccent: i18n._({ id: "puck.appearance.themeOnAccent", message: "Theme button text" }),
		transparent: i18n._({ id: "puck.appearance.transparent", message: "Transparent" }),
		custom: i18n._({ id: "puck.appearance.custom", message: "Custom color" }),
	};
	const alignmentOptions = {
		start: i18n._({ id: "puck.appearance.start", message: "Start" }),
		center: i18n._({ id: "puck.appearance.center", message: "Center" }),
		end: i18n._({ id: "puck.appearance.end", message: "End" }),
	};
	function change(key: keyof Appearance, next: string | number | null | undefined) {
		const copy = { ...value };
		if (next == null) delete copy[key];
		else Object.assign(copy, { [key]: next });
		onChange(copy);
	}
	return (
		<div className="puck-appearance">
			<p>
				{i18n._({
					id: "puck.appearance.help",
					message: "Empty values use the block default. Theme colors follow this page's theme.",
				})}
			</p>
			{COLOR_KEYS.map((key) => {
				const current = value[key];
				const custom =
					current !== undefined &&
					current !== "transparent" &&
					!(COLOR_TOKENS as readonly string[]).includes(current);
				return (
					<div key={key} className="puck-appearance-color">
						<Select
							label={labels[key]}
							hideLabel={false}
							items={{
								...colorOptions,
								inherit: inherited[key]
									? `${inherit}: ${colorOptions[inherited[key] as keyof typeof colorOptions] ?? inherited[key]}`
									: inherit,
							}}
							value={custom ? "custom" : (current ?? "inherit")}
							onValueChange={(v) =>
								change(key, v === "inherit" ? undefined : v === "custom" ? "#172033" : v)
							}
						/>
						{custom && (
							<Input
								aria-label={labels[key]}
								value={current}
								maxLength={7}
								spellCheck={false}
								variant={HEX_COLOR.test(current ?? "") ? "default" : "error"}
								onChange={(e) => change(key, e.target.value)}
							/>
						)}
					</div>
				);
			})}
			<Select
				label={i18n._({ id: "puck.appearance.align", message: "Alignment" })}
				hideLabel={false}
				value={value.align ?? "inherit"}
				onValueChange={(v) => change("align", v === "inherit" ? undefined : v)}
				items={{
					inherit: inherited.align ? `${inherit}: ${alignmentOptions[inherited.align]}` : inherit,
					...alignmentOptions,
				}}
			/>
			{(Object.keys(APPEARANCE_LIMITS) as (keyof typeof APPEARANCE_LIMITS)[]).map((key) => (
				<Input
					key={key}
					label={labels[key]}
					type="number"
					placeholder={inherited[key] === undefined ? inherit : `${inherit}: ${inherited[key]}`}
					min={APPEARANCE_LIMITS[key][0]}
					max={APPEARANCE_LIMITS[key][1]}
					step={1}
					value={value[key] ?? ""}
					onChange={(e) => change(key, e.target.value === "" ? undefined : Number(e.target.value))}
				/>
			))}
			<Button type="button" onClick={onReset}>
				{i18n._({ id: "puck.appearance.reset", message: "Reset block styles" })}
			</Button>
		</div>
	);
}
