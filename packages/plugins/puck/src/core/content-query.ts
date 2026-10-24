import type { PluginContext } from "emdash";

import { DocumentValidationError } from "./errors.js";
import { string, safeUrl } from "./validation.js";

const SOURCE_ID = /^[a-z][a-z0-9_-]{0,62}$/;
const FIELD_NAME = /^[a-z][a-z0-9_]{0,62}$/;
const QUERY_OR_FRAGMENT = /[?#]/;
export const QUERY_LIMIT = 12;
export const QUERY_BUDGET = 5;
export interface ContentQuery {
	source: string;
	limit: number;
	order: "newest" | "oldest";
}
export interface QuerySource {
	id: string;
	label: string;
	collection: string;
	locale: string;
	pathPrefix: string;
	titleField: string;
	summaryField?: string;
}
export interface QueryItem {
	id: string;
	title: string;
	summary: string;
	url: string;
}
export interface QueryResult {
	items: QueryItem[];
	unavailable?: boolean;
}
export function parseContentQuery(p: Record<string, unknown>): ContentQuery {
	const source = string(p.source, 63);
	if (
		(source && !SOURCE_ID.test(source)) ||
		!Number.isInteger(p.limit) ||
		typeof p.limit !== "number" ||
		p.limit < 1 ||
		p.limit > QUERY_LIMIT ||
		(p.order !== "newest" && p.order !== "oldest")
	)
		throw new DocumentValidationError("Invalid published-content query");
	return { source, limit: p.limit, order: p.order };
}
export const queryKey = (query: ContentQuery) =>
	JSON.stringify([query.source, query.limit, query.order]);
export function parseQueryBatch(text: string): ContentQuery[] {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		throw new DocumentValidationError("Invalid query JSON");
	}
	if (!Array.isArray(value) || value.length > QUERY_BUDGET)
		throw new DocumentValidationError("Too many content queries");
	return value.map((item) => {
		if (!item || typeof item !== "object" || Array.isArray(item))
			throw new DocumentValidationError("Invalid content query");
		return parseContentQuery(item);
	});
}
export function validateQuerySources(sources: readonly QuerySource[]): readonly QuerySource[] {
	const ids = new Set<string>();
	for (const source of sources) {
		if (
			!SOURCE_ID.test(source.id) ||
			ids.has(source.id) ||
			![
				source.collection,
				source.titleField,
				...(source.summaryField ? [source.summaryField] : []),
			].every((name) => FIELD_NAME.test(name)) ||
			!source.locale ||
			source.locale.length > 35 ||
			!source.label ||
			source.label.length > 120 ||
			!source.pathPrefix.startsWith("/") ||
			!source.pathPrefix.endsWith("/") ||
			safeUrl(source.pathPrefix) !== source.pathPrefix ||
			QUERY_OR_FRAGMENT.test(source.pathPrefix)
		)
			throw new DocumentValidationError("Invalid published-content source configuration");
		ids.add(source.id);
	}
	return sources.map((source) => ({ ...source }));
}

/** Only host-selected fields from published, non-trashed rows reach this public response. */
export async function publishedContentQueries(
	ctx: PluginContext,
	sources: readonly QuerySource[],
	queries: ContentQuery[],
) {
	if (queries.length > QUERY_BUDGET) throw new DocumentValidationError("Too many content queries");
	const unique = new Map(
		queries.map((query) => {
			const parsed = parseContentQuery(query as unknown as Record<string, unknown>);
			return [queryKey(parsed), parsed];
		}),
	);
	return Object.fromEntries(
		await Promise.all(
			Array.from(unique, async ([key, query]) => {
				const source = sources.find((candidate) => candidate.id === query.source);
				if (!source || !ctx.content)
					return [key, { items: [], unavailable: true } satisfies QueryResult];
				const result = await ctx.content.list(source.collection, {
					limit: query.limit,
					where: { status: "published", locale: source.locale },
					orderBy: { publishedAt: query.order === "newest" ? "desc" : "asc" },
				});
				const items = result.items
					.filter(
						(item) => item.status === "published" && item.locale === source.locale && item.slug,
					)
					.slice(0, query.limit)
					.map((item) => ({
						id: item.id,
						title:
							typeof item.data[source.titleField] === "string"
								? (item.data[source.titleField] as string).slice(0, 300)
								: (item.slug ?? ""),
						summary:
							source.summaryField && typeof item.data[source.summaryField] === "string"
								? (item.data[source.summaryField] as string).slice(0, 1000)
								: "",
						url: `${source.pathPrefix}${encodeURIComponent(item.slug ?? "")}`,
					}));
				return [key, { items } satisfies QueryResult];
			}),
		),
	);
}
