import type { I18n } from "@lingui/core";
import { AutoField, type Config, type Field } from "@puckeditor/core";

import {
	BINDING_TARGETS,
	bindingFieldName,
	compatibleField,
	type EntryField,
	type FieldBindings,
} from "../core/bindings.js";
import type { EditorData } from "../core/editor-data.js";
import type { Blocks, BlockType } from "../core/registry.js";

/** Puck resolves edits on change; seed native read-only metadata for saved bindings too. */
export function bindingEditorData(data: EditorData, config: Config<Blocks>): EditorData {
	function visit(nodes: EditorData["content"]): EditorData["content"] {
		return nodes.map((node) => {
			const props = { ...node.props } as Record<string, unknown>;
			const fields = config.components[node.type]?.fields ?? {};
			for (const [name, field] of Object.entries(fields))
				if (field.type === "slot" && Array.isArray(props[name]))
					props[name] = visit(props[name] as EditorData["content"]);
			const targets = BINDING_TARGETS[node.type];
			const bindings = props.bindings as FieldBindings | undefined;
			return {
				...node,
				props,
				...(targets && bindings
					? {
							readOnly: {
								...node.readOnly,
								...Object.fromEntries(
									Object.keys(targets).map((target) => [target, !!bindings[target]]),
								),
							},
						}
					: {}),
			} as EditorData["content"][number];
		});
	}
	return { ...data, content: visit(data.content) };
}

export function configureBindingFields(config: Config<Blocks>, fields: EntryField[], i18n: I18n) {
	for (const [name, targets] of Object.entries(BINDING_TARGETS)) {
		const component = config.components[name as BlockType];
		const label = i18n._({ id: "puck.bindings.title", message: "Entry field bindings" });
		component.fields!.bindings = {
			type: "custom",
			label,
			render: ({ value, onChange, readOnly, id }) => {
				const objectFields: Record<string, Field<string>> = {};
				for (const [target, kind] of Object.entries(targets)) {
					const candidates = fields.filter(
						(field) => bindingFieldName(field.name) && compatibleField(kind, field.kind),
					);
					const selected = value?.[target];
					const options = [
						{
							label: i18n._({ id: "puck.bindings.authored", message: "Use authored value" }),
							value: "",
						},
						...candidates.map((field) => ({ label: field.label, value: field.name })),
					];
					if (selected && !candidates.some((field) => field.name === selected))
						options.push({
							value: selected,
							label: i18n._({
								id: "puck.bindings.unavailable",
								message: "{field} (unavailable)",
								values: { field: selected },
							}),
						});
					objectFields[target] = {
						type: "select",
						label: component.fields?.[target as keyof typeof component.fields]?.label ?? target,
						options,
					};
				}
				return (
					<fieldset className="puck-binding-fields">
						<legend>{label}</legend>
						<p>
							{i18n._({
								id: "puck.bindings.help",
								message:
									"Uses this entry's fields. Missing or incompatible values use the authored value. The site template must expose the selected fields.",
							})}
						</p>
						<AutoField
							id={id}
							value={value ?? {}}
							readOnly={readOnly}
							field={{ type: "object", label, objectFields }}
							onChange={(next: FieldBindings) => {
								if (!readOnly) onChange(next);
							}}
						/>
					</fieldset>
				);
			},
		};
		component.resolveData = ({ props }: { props: { bindings?: FieldBindings } }) => ({
			readOnly: Object.fromEntries(
				Object.keys(targets).map((target) => [target, !!props.bindings?.[target]]),
			),
		});
	}
}
