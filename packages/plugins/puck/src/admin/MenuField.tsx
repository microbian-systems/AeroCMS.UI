import { useLingui } from "@lingui/react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import { useEffect, useState } from "react";
export function MenuField({
	value,
	onChange,
	disabled,
}: {
	value: string;
	onChange: (name: string) => void;
	disabled: boolean;
}) {
	const { i18n } = useLingui();
	const [menus, setMenus] = useState<Array<{ name: string; label: string; locale: string }>>([]);
	const [error, setError] = useState(false);
	const [generation, setGeneration] = useState(0);
	useEffect(() => {
		let active = true;
		setError(false);
		void apiFetch("/_emdash/api/menus")
			.then((response) => parseApiResponse<typeof menus>(response))
			.then((items) => {
				if (active) setMenus(items);
				return undefined;
			})
			.catch(() => {
				if (active) setError(true);
			});
		return () => {
			active = false;
		};
	}, [generation]);
	return (
		<div className="puck-menu-field">
			<select
				aria-label={i18n._({ id: "puck.menu.select", message: "EmDash menu" })}
				value={value}
				disabled={disabled}
				onChange={(e) => onChange(e.target.value)}
			>
				<option value="">{i18n._({ id: "puck.menu.none", message: "Select a menu" })}</option>
				{value && !menus.some((menu) => menu.name === value) && (
					<option value={value}>{value}</option>
				)}
				{Array.from(new Map(menus.map((menu) => [menu.name, menu])).values(), (menu) => (
					<option key={menu.name} value={menu.name}>
						{menu.label} ({menu.name})
					</option>
				))}
			</select>
			<button type="button" onClick={() => setGeneration((g) => g + 1)}>
				{i18n._({ id: "puck.menu.refresh", message: "Refresh menu list" })}
			</button>
			<a href="/_emdash/admin/menus" target="_blank" rel="noopener noreferrer">
				{i18n._({ id: "puck.menu.manage", message: "Manage EmDash menus" })}
			</a>
			<p>
				{i18n._({
					id: "puck.menu.help",
					message:
						"Menu changes in EmDash apply immediately to every reference. A missing menu renders no links. Use custom URLs for visual pages.",
				})}
			</p>
			{error && (
				<p role="alert">
					{i18n._({
						id: "puck.menu.error",
						message: "Unable to load menus. Check menu access and retry.",
					})}
				</p>
			)}
		</div>
	);
}
