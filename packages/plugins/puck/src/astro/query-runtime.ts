import { getPublicPluginApiRouteHandler } from "emdash/plugin-utils";

import {
	queryKey,
	QUERY_BUDGET,
	type ContentQuery,
	type QueryResult,
} from "../core/content-query.js";

const symbol = Symbol.for("emdash:puck:query-request-cache");
const globals = globalThis as Record<symbol, unknown>;
const requests = (globals[symbol] ??= new WeakMap<
	object,
	Map<string, Promise<QueryResult>>
>()) as WeakMap<object, Map<string, Promise<QueryResult>>>;
export async function queryRuntime(
	locals: Parameters<typeof getPublicPluginApiRouteHandler>[0],
	request: Request,
	queries: ContentQuery[],
) {
	if (!queries.length || !locals) return {};
	let cache = requests.get(locals);
	if (!cache) {
		cache = new Map();
		requests.set(locals, cache);
	}
	const missing = queries.filter((query) => !cache.has(queryKey(query)));
	const room = Math.max(0, QUERY_BUDGET - cache.size);
	const admitted = missing.slice(0, room);
	if (admitted.length) {
		const handler = getPublicPluginApiRouteHandler(locals);
		const result = (async () => {
			const url = new URL("/_emdash/api/plugins/plugin-puck/query-public", request.url);
			url.searchParams.set("queries", JSON.stringify(admitted));
			const response = await handler?.("plugin-puck", "GET", "/query-public", new Request(url));
			if (!response?.success) throw new Error("Published content query failed");
			return response.data as Record<string, QueryResult>;
		})();
		for (const query of admitted)
			cache.set(
				queryKey(query),
				result.then((data) => data[queryKey(query)] ?? { items: [], unavailable: true }),
			);
	}
	return Object.fromEntries(
		await Promise.all(
			queries.map(async (query) => [
				queryKey(query),
				(await cache.get(queryKey(query))) ?? { items: [], unavailable: true },
			]),
		),
	);
}
