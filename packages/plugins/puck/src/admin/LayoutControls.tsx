import { Input, Select, Button } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";

import {
	LAYOUT_KEYS,
	LAYOUT_LIMITS,
	LAYOUT_DEFAULTS,
	type Layout,
	type LayoutType,
} from "../core/layout.js";
import type { Responsive } from "../core/responsive.js";
import { BreakpointControls } from "./BreakpointControls.js";

export function LayoutControls({
	type,
	value = {},
	onChange,
}: {
	type: LayoutType;
	value?: Responsive<Layout>;
	onChange: (value: Responsive<Layout>) => void;
}) {
	const { i18n } = useLingui();
	const labels = {
		gap: i18n._({ id: "puck.layout.gap", message: "Gap (px)" }),
		maxWidth: i18n._({ id: "puck.layout.maxWidth", message: "Maximum width (px)" }),
		columns: i18n._({ id: "puck.layout.columns", message: "Grid columns" }),
		span: i18n._({ id: "puck.layout.span", message: "Column span" }),
		direction: i18n._({ id: "puck.layout.direction", message: "Direction" }),
		justify: i18n._({ id: "puck.layout.justify", message: "Distribution" }),
		items: i18n._({ id: "puck.layout.items", message: "Item alignment" }),
		wrap: i18n._({ id: "puck.layout.wrap", message: "Wrapping" }),
	};
	const choices = {
		row: i18n._({ id: "puck.layout.horizontal", message: "Horizontal" }),
		column: i18n._({ id: "puck.layout.vertical", message: "Vertical" }),
		start: i18n._({ id: "puck.appearance.start", message: "Start" }),
		center: i18n._({ id: "puck.appearance.center", message: "Center" }),
		end: i18n._({ id: "puck.appearance.end", message: "End" }),
		"space-between": i18n._({ id: "puck.layout.between", message: "Space between" }),
		stretch: i18n._({ id: "puck.layout.stretch", message: "Stretch" }),
		wrap: i18n._({ id: "puck.layout.wrapOn", message: "Wrap" }),
		nowrap: i18n._({ id: "puck.layout.noWrap", message: "No wrap" }),
	};
	const options = {
		direction: ["row", "column"],
		justify: ["start", "center", "end", "space-between"],
		items: ["start", "center", "end", "stretch"],
		wrap: ["wrap", "nowrap"],
	} as const;
	const inherit = i18n._({ id: "puck.appearance.inherit", message: "Inherited" });
	return (
		<BreakpointControls
			panel="layout"
			value={value}
			onChange={onChange}
			defaults={LAYOUT_DEFAULTS[type]}
			label={i18n._({ id: "puck.layout.breakpoint", message: "Layout breakpoint" })}
		>
			{(current, inherited, change) => (
				<div className="puck-appearance">
					{LAYOUT_KEYS[type].map((key) => {
						const update = (v: string | number | undefined) => {
							const next = { ...current };
							if (v === undefined) delete next[key];
							else Object.assign(next, { [key]: v });
							change(next);
						};
						if (Object.hasOwn(LAYOUT_LIMITS, key)) {
							const [min, max] = LAYOUT_LIMITS[key as keyof typeof LAYOUT_LIMITS];
							return (
								<Input
									key={key}
									label={labels[key]}
									type="number"
									min={min}
									max={max}
									step={1}
									value={current[key] ?? ""}
									placeholder={`${inherit}: ${inherited[key]}`}
									onChange={(e) =>
										update(e.target.value === "" ? undefined : Number(e.target.value))
									}
								/>
							);
						}
						const names = options[key as keyof typeof options];
						return (
							<Select
								key={key}
								label={labels[key]}
								hideLabel={false}
								value={String(current[key] ?? "inherit")}
								items={{
									inherit: `${inherit}: ${choices[inherited[key] as keyof typeof choices]}`,
									...Object.fromEntries(names.map((name) => [name, choices[name]])),
								}}
								onValueChange={(v) => update(v === "inherit" ? undefined : (v ?? undefined))}
							/>
						);
					})}
					{type === "Column" && (
						<p>
							{i18n._({
								id: "puck.layout.spanHelp",
								message: "Span is capped at the parent Grid's column count at each width.",
							})}
						</p>
					)}
					<Button type="button" onClick={() => onChange({})}>
						{i18n._({ id: "puck.layout.reset", message: "Reset all layout settings" })}
					</Button>
				</div>
			)}
		</BreakpointControls>
	);
}
