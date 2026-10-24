import { useLingui } from "@lingui/react";
import type { Menu } from "emdash";
import { useEffect, useState, type ReactNode } from "react";

import { SiteRuntime, type SiteRuntimeData } from "../components/SiteRuntime.js";
import type { QueryResult } from "../core/content-query.js";
import type { VisualDocument } from "../core/document.js";
import type { PuckExtensions } from "../core/extensions.js";
import { menuReferences } from "../core/navigation.js";
import { queryReferences } from "../core/query-references.js";
import type { PageTheme } from "../core/theme.js";
import { api } from "./api.js";
export function SitePreview({
	document,
	extensions,
	children,
}: {
	document: VisualDocument;
	extensions: PuckExtensions;
	children: ReactNode;
}) {
	const { i18n } = useLingui();
	const [runtime, setRuntime] = useState<SiteRuntimeData>({});
	const [error, setError] = useState(false);
	const [generation, setGeneration] = useState(0);
	const names = JSON.stringify(menuReferences(document, extensions));
	const inherited = !!document.theme.site;
	let queries = "[]";
	let invalidQueries = false;
	try {
		queries = JSON.stringify(queryReferences(document, extensions));
	} catch {
		invalidQueries = true;
	}
	useEffect(() => {
		let active = true;
		setError(false);
		void Promise.all([
			inherited ? api<PageTheme | null>("theme-public") : Promise.resolve(null),
			Promise.all(
				(JSON.parse(names) as string[]).map(
					async (name) =>
						[
							name,
							await api<Menu | null>(`menu-resolve?name=${encodeURIComponent(name)}`),
						] as const,
				),
			),
			queries !== "[]"
				? api<Record<string, QueryResult>>(`query-public?queries=${encodeURIComponent(queries)}`)
				: Promise.resolve({}),
		])
			.then(([theme, menus, results]) => {
				if (active) setRuntime({ theme, menus: Object.fromEntries(menus), queries: results });
				return undefined;
			})
			.catch(() => {
				if (active) {
					setError(true);
					setRuntime({});
				}
			});
		return () => {
			active = false;
		};
	}, [names, inherited, generation, queries]);
	return (
		<SiteRuntime.Provider value={runtime}>
			{invalidQueries && (
				<p role="alert">
					{i18n._({
						id: "puck.query.invalid",
						message:
							"Check query limits: at most 12 entries per list and five distinct queries per document.",
					})}
				</p>
			)}
			{(names !== "[]" || inherited || queries !== "[]") && (
				<div className="puck-toolbar">
					<button type="button" onClick={() => setGeneration((g) => g + 1)}>
						{queries !== "[]"
							? i18n._({
									id: "puck.query.refresh",
									message: "Refresh published content and site data",
								})
							: i18n._({ id: "puck.site.refreshData", message: "Refresh menus and global theme" })}
					</button>
					{error && (
						<span role="alert">
							{i18n._({
								id: "puck.site.loadError",
								message: "Could not load site data. Retry before publishing.",
							})}
						</span>
					)}
				</div>
			)}
			{children}
		</SiteRuntime.Provider>
	);
}
