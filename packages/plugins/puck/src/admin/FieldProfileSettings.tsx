import { Checkbox, Button } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";

import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import {
	defaultFieldProfile,
	fieldBlocks,
	readFieldProfile,
	type FieldProfile,
} from "../core/field-profile.js";
import { starterFieldProfile } from "../core/field-transfer.js";
import type { ComponentSet } from "../core/registry.js";
import { blockLabels } from "./block-labels.js";

export function FieldProfileSettings({
	options,
	onChange,
	disabled,
	componentSet = "fragment",
	extensions = NO_EXTENSIONS,
}: {
	options: Record<string, unknown>;
	onChange: (options: Record<string, unknown>) => void;
	disabled?: boolean;
	componentSet?: ComponentSet;
	extensions?: PuckExtensions;
}) {
	const { i18n } = useLingui();
	const labels: Record<string, string> = blockLabels(i18n);
	const reset = () => {
		const { puckProfile: _, ...rest } = options;
		onChange(rest);
	};
	let profile: FieldProfile | undefined;
	try {
		profile = readFieldProfile(options, componentSet, extensions);
	} catch {
		return (
			<div role="alert">
				{i18n._({
					id: "puck.profile.invalid",
					message: "This field has an invalid editing profile. Reset it to edit these settings.",
				})}
				<Button onClick={reset} disabled={disabled}>
					{i18n._({ id: "puck.profile.reset", message: "Reset editing profile" })}
				</Button>
			</div>
		);
	}
	const change = (patch: Partial<FieldProfile>) =>
		onChange({ ...options, puckProfile: { ...profile!, ...patch } });
	return (
		<div className="grid gap-3">
			<div className="flex flex-wrap gap-2">
				<Button
					type="button"
					disabled={disabled}
					onClick={() =>
						onChange({
							...options,
							puckProfile: starterFieldProfile("article", componentSet, extensions),
						})
					}
				>
					{i18n._({ id: "puck.profile.articleStarter", message: "Article starter profile" })}
				</Button>
				<Button
					type="button"
					disabled={disabled}
					onClick={() =>
						onChange({
							...options,
							puckProfile: starterFieldProfile("marketing", componentSet, extensions),
						})
					}
				>
					{i18n._({ id: "puck.profile.marketingStarter", message: "Marketing starter profile" })}
				</Button>
			</div>
			<Checkbox
				label={i18n._({ id: "puck.profile.enabled", message: "Use an editing profile" })}
				checked={!!profile}
				disabled={disabled}
				onCheckedChange={(checked) =>
					checked
						? onChange({ ...options, puckProfile: defaultFieldProfile(componentSet, extensions) })
						: reset()
				}
			/>
			{profile && (
				<>
					<p>
						{i18n._({
							id: "puck.profile.explanation",
							message:
								"These rules apply when saving and publishing this field. Existing content is retained; conflicting values must be corrected or the profile relaxed. Theme defaults apply only to empty fields.",
						})}
					</p>
					<fieldset disabled={disabled} className="grid grid-cols-2 gap-2">
						<legend>{i18n._({ id: "puck.profile.blocks", message: "Allowed blocks" })}</legend>
						{fieldBlocks(componentSet, extensions).map((name) => (
							<Checkbox
								key={name}
								label={labels[name] ?? extensions.components[name]?.config.label ?? name}
								checked={profile.allowedBlocks.includes(name)}
								onCheckedChange={(checked) =>
									change({
										allowedBlocks: checked
											? [...profile.allowedBlocks, name]
											: profile.allowedBlocks.filter((n) => n !== name),
									})
								}
							/>
						))}
					</fieldset>
					<Checkbox
						disabled={disabled}
						label={i18n._({ id: "puck.profile.appearance", message: "Allow Appearance overrides" })}
						checked={profile.allowAppearance}
						onCheckedChange={(checked) => change({ allowAppearance: checked })}
					/>
					<Checkbox
						disabled={disabled}
						label={i18n._({ id: "puck.profile.layout", message: "Allow Layout overrides" })}
						checked={profile.allowLayout}
						onCheckedChange={(checked) => change({ allowLayout: checked })}
					/>
					<Checkbox
						disabled={disabled}
						label={i18n._({
							id: "puck.profile.site",
							message: "New field values use the published global theme",
						})}
						checked={profile.defaultTheme === "site"}
						onCheckedChange={(checked) => change({ defaultTheme: checked ? "site" : "local" })}
					/>
				</>
			)}
		</div>
	);
}
