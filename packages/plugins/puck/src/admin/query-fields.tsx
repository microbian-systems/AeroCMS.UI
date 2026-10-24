import { Button } from "@cloudflare/kumo";
import type { I18n } from "@lingui/core";
import { useLingui } from "@lingui/react";
import { AutoField, type Config } from "@puckeditor/core";
import { useEffect, useState } from "react";

import type { Blocks } from "../core/registry.js";
import { api } from "./api.js";

function SourceField({
	value,
	onChange,
	readOnly,
}: {
	value: string;
	onChange: (value: string) => void;
	readOnly?: boolean;
}) {
	const { i18n } = useLingui();
	const [sources, setSources] = useState<Array<{ id: string; label: string; locale: string }>>([]);
	const [error, setError] = useState(false);
	const [generation, setGeneration] = useState(0);
	useEffect(() => {
		let active = true;
		setError(false);
		void api<typeof sources>("query-sources")
			.then((items) => {
				if (active) setSources(items);
				return undefined;
			})
			.catch(() => {
				if (active) setError(true);
			});
		return () => {
			active = false;
		};
	}, [generation]);
	const options = [
		{ label: i18n._({ id: "puck.query.select", message: "Select a source" }), value: "" },
		...sources.map((source) => ({ label: `${source.label} (${source.locale})`, value: source.id })),
	];
	if (value && !sources.some((source) => source.id === value))
		options.push({
			value,
			label: i18n._({
				id: "puck.bindings.unavailable",
				message: "{field} (unavailable)",
				values: { field: value },
			}),
		});
	return (
		<div>
			<AutoField
				field={{
					type: "select",
					label: i18n._({ id: "puck.query.source", message: "Published-content source" }),
					options,
				}}
				value={value}
				onChange={(next) => {
					if (!readOnly) onChange(next);
				}}
				readOnly={readOnly}
			/>
			<Button type="button" onClick={() => setGeneration((previous) => previous + 1)}>
				{i18n._({ id: "puck.query.reloadSources", message: "Reload sources" })}
			</Button>
			{error && (
				<p role="alert">
					{i18n._({
						id: "puck.query.sourceError",
						message: "Could not load sources. Retry or check your entry permissions.",
					})}
				</p>
			)}
			{!error && !sources.length && (
				<p>
					{i18n._({
						id: "puck.query.setup",
						message: "The host must configure published-content sources before using this block.",
					})}
				</p>
			)}
		</div>
	);
}
export function configureQueryFields(config: Config<Blocks>, i18n: I18n) {
	config.components.ContentList.fields = {
		...config.components.ContentList.fields,
		title: { type: "text", label: i18n._({ id: "puck.title", message: "Title" }) },
		source: { type: "custom", render: (props) => <SourceField {...props} /> },
		limit: {
			type: "number",
			min: 1,
			max: 12,
			label: i18n._({ id: "puck.query.limit", message: "Maximum entries" }),
		},
		order: {
			type: "select",
			label: i18n._({ id: "puck.query.order", message: "Publication order" }),
			options: [
				{ label: i18n._({ id: "puck.query.newest", message: "Newest first" }), value: "newest" },
				{ label: i18n._({ id: "puck.query.oldest", message: "Oldest first" }), value: "oldest" },
			],
		},
		emptyText: {
			type: "text",
			label: i18n._({ id: "puck.query.empty", message: "Text when no entries match" }),
		},
		layout: {
			type: "select",
			label: i18n._({ id: "puck.query.layout", message: "Results layout" }),
			options: [
				{ label: i18n._({ id: "puck.query.list", message: "List" }), value: "list" },
				{ label: i18n._({ id: "puck.query.grid", message: "Grid" }), value: "grid" },
			],
		},
	};
}
