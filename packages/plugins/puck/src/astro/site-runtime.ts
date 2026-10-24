import { getMenu } from "emdash";
import { getPublicPluginApiRouteHandler } from "emdash/plugin-utils";

import type { VisualDocument } from "../core/document.js";
import type { PuckExtensions } from "../core/extensions.js";
import { menuReferences } from "../core/navigation.js";
import { queryReferences } from "../core/query-references.js";
import type { PageTheme } from "../core/theme.js";
import { queryRuntime } from "./query-runtime.js";
const key = Symbol.for("emdash:puck:theme-request-cache");
const globals = globalThis as Record<symbol, unknown>;
const themes = (globals[key] ??= new WeakMap<object, Promise<PageTheme | null>>()) as WeakMap<
	object,
	Promise<PageTheme | null>
>;
export function publishedTheme(
	locals: Parameters<typeof getPublicPluginApiRouteHandler>[0],
	request: Request,
) {
	if (!locals) return Promise.resolve(null);
	let value = themes.get(locals);
	if (!value) {
		value = (async () => {
			const handler = getPublicPluginApiRouteHandler(locals);
			const result = await handler?.(
				"plugin-puck",
				"GET",
				"/theme-public",
				new Request(new URL("/_emdash/api/plugins/plugin-puck/theme-public", request.url)),
			);
			return result?.success ? (result.data as PageTheme | null) : null;
		})();
		themes.set(locals, value);
	}
	return value;
}
export async function siteRuntime(
	document: VisualDocument,
	locals: Parameters<typeof getPublicPluginApiRouteHandler>[0],
	request: Request,
	extensions?: PuckExtensions,
	themeOverride?: PageTheme | null,
) {
	const [theme, menus, queries] = await Promise.all([
		themeOverride !== undefined
			? themeOverride
			: document.theme.site
				? publishedTheme(locals, request)
				: null,
		Promise.all(
			menuReferences(document, extensions).map(
				async (name) => [name, await getMenu(name)] as const,
			),
		),
		queryRuntime(locals, request, queryReferences(document, extensions)),
	]);
	return { theme, menus: Object.fromEntries(menus), queries };
}
