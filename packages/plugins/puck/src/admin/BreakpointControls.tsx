import { Button, Select } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";
import { createContext, useContext, useState, type ReactNode } from "react";

import type { Breakpoint, Responsive } from "../core/responsive.js";

type Panel = "layout" | "appearance";
const BreakpointContext = createContext<{
	selected: Record<Panel, Breakpoint>;
	select: (panel: Panel, breakpoint: Breakpoint) => void;
} | null>(null);
export function BreakpointProvider({ children }: { children: ReactNode }) {
	const [selected, setSelected] = useState<Record<Panel, Breakpoint>>({
		layout: "base",
		appearance: "base",
	});
	return (
		<BreakpointContext.Provider
			value={{
				selected,
				select: (panel, breakpoint) => setSelected((old) => ({ ...old, [panel]: breakpoint })),
			}}
		>
			{children}
		</BreakpointContext.Provider>
	);
}

export function BreakpointControls<T extends object>({
	value,
	onChange,
	label,
	defaults,
	children,
	panel,
}: {
	value: Responsive<T>;
	onChange: (value: Responsive<T>) => void;
	label: string;
	defaults: T;
	panel: Panel;
	children: (
		current: T,
		inherited: T,
		change: (value: T) => void,
		breakpoint: Breakpoint,
	) => ReactNode;
}) {
	const { i18n } = useLingui();
	const context = useContext(BreakpointContext);
	if (!context) throw new Error("Breakpoint controls require the editor provider");
	const breakpoint = context.selected[panel];
	const { tablet, mobile, ...base } = value;
	const inherited = {
		...defaults,
		...(breakpoint !== "base" ? base : {}),
		...(breakpoint === "mobile" ? tablet : {}),
	};
	const current = (breakpoint === "base" ? base : (value[breakpoint] ?? {})) as T;
	function change(next: T) {
		if (breakpoint === "base")
			onChange({ ...next, ...(tablet ? { tablet } : {}), ...(mobile ? { mobile } : {}) });
		else {
			const updated = { ...value };
			if (Object.keys(next).length) updated[breakpoint] = next;
			else delete updated[breakpoint];
			onChange(updated);
		}
	}
	return (
		<div className="puck-breakpoint-controls">
			<Select
				label={label}
				hideLabel={false}
				value={breakpoint}
				onValueChange={(v) => context.select(panel, v as Breakpoint)}
				items={{
					base: i18n._({ id: "puck.breakpoint.base", message: "Desktop / base" }),
					tablet: i18n._({ id: "puck.breakpoint.tablet", message: "Tablet (601–1023px)" }),
					mobile: i18n._({ id: "puck.breakpoint.mobile", message: "Mobile (600px and below)" }),
				}}
			/>
			<p>
				{i18n._({
					id: "puck.breakpoint.help",
					message:
						"Base applies at every width. Tablet inherits base; mobile inherits tablet. Preview buttons change the canvas width only.",
				})}
			</p>
			{children(current, inherited, change, breakpoint)}
			{breakpoint !== "base" && (
				<Button type="button" onClick={() => change({} as T)}>
					{i18n._({ id: "puck.breakpoint.reset", message: "Reset this breakpoint" })}
				</Button>
			)}
		</div>
	);
}
