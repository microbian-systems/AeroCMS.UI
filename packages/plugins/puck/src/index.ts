import {
	publishedContentQueries,
	parseQueryBatch,
	validateQuerySources,
	type QuerySource,
} from "./core/content-query.js";
import { NO_EXTENSIONS, type PuckExtensions } from "./core/extensions.js";
export type { QuerySource } from "./core/content-query.js";
export { createPuckExtensions, definePuckComponent } from "./core/extensions.js";
import { z } from "astro/zod";
import type {
	PluginCapability,
	PluginContext,
	PluginDescriptor,
	PluginRoute,
	RouteContext,
	StorageCollection,
} from "emdash";
import { ContentSaveRejectedError, definePlugin, PluginRouteError } from "emdash";

import {
	MIGRATION_KEY,
	PAGE_COLLECTION,
	PAGE_WIDGET,
	type MigrationState,
	type PageMapping,
} from "./core/constants.js";
import { DocumentValidationError, parseDocument, resolveImages } from "./core/document.js";
import { parseFieldDocument } from "./core/field-profile.js";
import { Pages, type VisualPage } from "./core/pages.js";
import { validSlug } from "./core/pages.js";
import { pageAddress, readRouting, validPathSyntax, type PathClaim } from "./core/routing.js";
import { guardNativePagePublication } from "./core/shared-pages.js";
import {
	SITE_COLLECTION,
	SITE_KINDS,
	parseShell,
	parseSiteDocument,
	parseSharedDocument,
} from "./core/site.js";
import { Templates, type SavedTemplate } from "./core/template-storage.js";
import { record } from "./core/validation.js";

// Keep schema inference at the native route boundary; the host also validates before dispatch.
function route<T extends z.ZodType>(
	definition: Omit<PluginRoute, "input" | "handler"> & {
		input: T;
		handler: (ctx: RouteContext<z.infer<T>>) => Promise<unknown>;
	},
): PluginRoute {
	return {
		...definition,
		handler: (ctx) => definition.handler({ ...ctx, input: definition.input.parse(ctx.input) }),
	};
}

const ID = "plugin-puck";
const ENTRY = "@emdash-cms/plugin-puck/admin";
const ADMIN_PAGES = [
	{ path: "/pages", label: "Visual Pages", icon: "layout" },
	{ path: "/site", label: "Site sections", icon: "layout" },
	{ path: "/theme", label: "Global theme", icon: "layout" },
];
const CAPABILITIES: PluginCapability[] = [
	"schema:read",
	"media:read",
	"content:write",
	"hooks.content-policy:register",
];
const STORAGE = {
	siteSections: { indexes: [] },
	pages: { indexes: ["updatedAt"] },
	contentPages: { indexes: [] },
	paths: { indexes: [] },
	migration: { indexes: [] },
	locks: { indexes: [] },
	templates: { indexes: ["active", "updatedAt"] },
};
const templateKey = z.object({ id: z.string().uuid() });
const templateChange = templateKey.extend({ revision: z.string().min(1).max(200) });
const templateName = z.string().trim().min(1).max(120);
const templates = (ctx: PluginContext) =>
	new Templates(ctx.storage.templates as StorageCollection<SavedTemplate>);
const key = z
	.object({
		path: z.string().max(500).refine(validPathSyntax).optional(),
		slug: z
			.string()
			.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
			.max(100)
			.optional(),
	})
	.refine((value) => !!value.path || !!value.slug);
const pages = (ctx: PluginContext) => new Pages(ctx.storage.pages as StorageCollection<VisualPage>);

async function document(
	ctx: PluginContext,
	value: unknown,
	set?: "page" | "fragment",
	extensions: PuckExtensions = NO_EXTENSIONS,
) {
	try {
		if (!ctx.media) throw new Error("Media access unavailable");
		return await resolveImages(
			parseDocument(value, set, extensions),
			(id) => ctx.media!.get(id),
			extensions,
		);
	} catch (error) {
		if (error instanceof DocumentValidationError)
			throw new PluginRouteError("INVALID_DOCUMENT", error.message, 400);
		throw error;
	}
}

export function puckPlugin(
	entries: { entrypoint?: string; adminEntry?: string } = {},
): PluginDescriptor {
	return {
		id: ID,
		version: "0.1.0",
		format: "native",
		entrypoint: entries.entrypoint ?? "@emdash-cms/plugin-puck",
		options: {},
		capabilities: CAPABILITIES,
		adminEntry: entries.adminEntry ?? ENTRY,
		adminPages: ADMIN_PAGES,
		storage: STORAGE,
	};
}

export function createPlugin({
	extensions = NO_EXTENSIONS,
	adminEntry = ENTRY,
	querySources = [],
}: { extensions?: PuckExtensions; adminEntry?: string; querySources?: QuerySource[] } = {}) {
	const sources = validateQuerySources(querySources);
	const validateProfiles = async (
		event: { collection: string; content: Record<string, unknown> },
		ctx: PluginContext,
	) => {
		const routeDecision = await guardNativePagePublication(event, ctx);
		if (routeDecision) return routeDecision;
		const schema = await ctx.schema?.getCollection(event.collection);
		try {
			const values = record(event.content.data);
			for (const field of schema?.fields ?? []) {
				if (
					(field.widget === "plugin-puck:visual" || field.widget === PAGE_WIDGET) &&
					field.options?.puckProfile !== undefined &&
					values[field.slug] != null
				)
					parseFieldDocument(
						values[field.slug],
						field.widget === PAGE_WIDGET ? "page" : "fragment",
						field.options,
						extensions,
					);
			}
		} catch (error) {
			if (error instanceof DocumentValidationError)
				return { cancel: true as const, reason: error.message };
			throw error;
		}
	};
	return definePlugin({
		id: ID,
		version: "0.1.0",
		capabilities: CAPABILITIES,
		storage: STORAGE,
		admin: {
			entry: adminEntry,
			pages: ADMIN_PAGES,
			fieldWidgets: [
				{ name: "visual", label: "Puck visual editor", fieldTypes: ["json"] },
				{ name: "page", label: "Puck full page", fieldTypes: ["json"] },
			],
		},
		hooks: {
			"content:beforePublish": validateProfiles,
			"content:beforeSchedule": validateProfiles,
			"content:beforeSave": {
				errorPolicy: "abort",
				handler: async (event, ctx) => {
					if (event.collection === PAGE_COLLECTION) parseShell(event.content.site_shell);
					if (event.collection === SITE_COLLECTION && event.content.document != null) {
						try {
							const theme = await (
								ctx.storage.siteSections as StorageCollection<{ id: string }>
							).get("theme");
							event.content.document = parseSharedDocument(
								event.content.title === "theme" || (!!theme && event.id === theme.id)
									? "theme"
									: "header",
								event.content.document,
								extensions,
							);
						} catch (error) {
							throw new ContentSaveRejectedError(
								error instanceof Error ? error.message : "Invalid shared section",
							);
						}
					}
					if (event.collection === PAGE_COLLECTION && event.content.routing != null) {
						const routing = readRouting(event.content.routing);
						if (!event.id || !routing)
							throw new ContentSaveRejectedError("Save the page before changing its address.");
						for (const path of new Set([routing.path, ...routing.aliases])) {
							const claim = await (ctx.storage.paths as StorageCollection<PathClaim>).get(path);
							const owner = claim
								? await (ctx.storage.contentPages as StorageCollection<PageMapping>).get(claim.slug)
								: null;
							if (claim?.collection || owner?.id !== event.id)
								throw new ContentSaveRejectedError(
									"Page addresses must be reserved through the visual editor.",
								);
						}
					}
					const schema = await ctx.schema?.getCollection(event.collection);
					for (const field of schema?.fields ?? []) {
						if (
							(field.widget !== "plugin-puck:visual" && field.widget !== PAGE_WIDGET) ||
							event.content[field.slug] == null
						)
							continue;
						try {
							event.content[field.slug] = await document(
								ctx,
								parseFieldDocument(
									event.content[field.slug],
									field.widget === PAGE_WIDGET ? "page" : "fragment",
									field.options,
									extensions,
								),
								field.widget === PAGE_WIDGET ? "page" : "fragment",
								extensions,
							);
						} catch (error) {
							if (
								error instanceof DocumentValidationError ||
								(error instanceof PluginRouteError && error.code === "INVALID_DOCUMENT")
							)
								throw new ContentSaveRejectedError(error.message);
							throw error;
						}
					}
					return event.content;
				},
			},
		},
		routes: {
			"query-sources": route({
				methods: ["GET"],
				permission: "content:edit_own",
				input: z.object({}),
				handler: async () => sources.map(({ id, label, locale }) => ({ id, label, locale })),
			}),
			"query-public": route({
				methods: ["GET"],
				public: true,
				input: z.object({ queries: z.string().max(3000) }),
				handler: async (ctx) => {
					try {
						return await publishedContentQueries(ctx, sources, parseQueryBatch(ctx.input.queries));
					} catch (error) {
						if (error instanceof DocumentValidationError)
							throw new PluginRouteError("INVALID_QUERY", error.message, 400);
						throw error;
					}
				},
			}),
			"theme-public": route({
				methods: ["GET"],
				public: true,
				input: z.object({}),
				handler: async (ctx) => {
					const mapping = await (ctx.storage.siteSections as StorageCollection<{ id: string }>).get(
						"theme",
					);
					const item = mapping ? await ctx.content!.get(SITE_COLLECTION, mapping.id) : null;
					return item?.status === "published"
						? parseSharedDocument("theme", item.data.document, extensions).theme
						: null;
				},
			}),
			"site-public": route({
				methods: ["GET"],
				public: true,
				input: z.object({}),
				handler: async (ctx) => {
					const pairs = await Promise.all(
						SITE_KINDS.map(async (kind) => {
							const mapping = await (
								ctx.storage.siteSections as StorageCollection<{ id: string }>
							).get(kind);
							const item = mapping ? await ctx.content!.get(SITE_COLLECTION, mapping.id) : null;
							return [
								kind,
								item?.status === "published"
									? await document(
											ctx,
											parseSiteDocument(item.data.document, extensions),
											"fragment",
											extensions,
										)
									: null,
							];
						}),
					);
					return Object.fromEntries(pairs);
				},
			}),
			templates: route({
				methods: ["GET"],
				permission: "content:edit_any",
				input: z.object({ cursor: z.string().max(2000).optional() }),
				handler: (ctx) => templates(ctx).list(ctx.input.cursor),
			}),
			template: route({
				methods: ["GET"],
				permission: "content:edit_any",
				input: templateKey,
				handler: async (ctx) => {
					const value = await templates(ctx).get(ctx.input.id);
					return { ...value, document: await document(ctx, value.document, undefined, extensions) };
				},
			}),
			"template-info": route({
				methods: ["GET"],
				permission: "content:edit_any",
				input: templateKey,
				handler: async (ctx) => {
					const { id, name, kind, revision, updatedAt } = await templates(ctx).get(ctx.input.id);
					return { id, name, kind, revision, updatedAt };
				},
			}),
			"template-create": route({
				methods: ["POST"],
				permission: "content:edit_any",
				request: { body: "json", maxBytes: 1_100_000 },
				input: templateKey.extend({
					name: templateName,
					kind: z.enum(["page", "section"]),
					document: z.unknown(),
				}),
				handler: async (ctx) => {
					const { id, name, kind } = ctx.input;
					const value = await document(
						ctx,
						ctx.input.document,
						kind === "page" ? "page" : undefined,
						extensions,
					);
					if (!value.data.content.length || (kind === "section" && value.data.content.length !== 1))
						throw new PluginRouteError(
							"INVALID_DOCUMENT",
							"Save a nonempty page or one selected section",
							400,
						);
					return templates(ctx).create(id, name, { kind, document: value });
				},
			}),
			"template-rename": route({
				methods: ["POST"],
				permission: "content:edit_any",
				request: { body: "json" },
				input: templateChange.extend({ name: templateName }),
				handler: (ctx) =>
					templates(ctx).change(ctx.input.id, ctx.input.revision, { name: ctx.input.name }),
			}),
			"template-archive": route({
				methods: ["POST"],
				permission: "content:edit_any",
				request: { body: "json" },
				input: templateChange,
				handler: (ctx) =>
					templates(ctx).change(ctx.input.id, ctx.input.revision, { active: false }),
			}),
			"native-access": route({
				methods: ["GET"],
				permission: "content:edit_any",
				input: z.object({}),
				handler: async () => ({ enabled: true }),
			}),
			// Writes are owned by the Astro adapter. A missing integration must fail
			// closed instead of silently writing a second, legacy source of truth.
			...Object.fromEntries(
				["pages", "page", "save", "publish", "unpublish", "delete"].map((name) => [
					name,
					route({
						methods: ["GET", "POST"],
						permission: "content:edit_any",
						input: z.object({}),
						handler: async () => {
							throw new PluginRouteError(
								"INTEGRATION_REQUIRED",
								"Install puckIntegration() to manage visual pages.",
								409,
							);
						},
					}),
				]),
			),
			media: route({
				methods: ["GET"],
				permission: "content:create",
				input: z.object({ cursor: z.string().optional() }),
				handler: async (ctx) =>
					ctx.media!.list({ limit: 30, mimeType: "image/", cursor: ctx.input.cursor }),
			}),
			"page-public": route({
				methods: ["GET"],
				public: true,
				input: key,
				handler: async (ctx) => {
					const requestedPath = ctx.input.path ?? pageAddress(ctx.input.slug!)!;
					const legacySlug =
						requestedPath.startsWith("/visual/") && validSlug(requestedPath.slice(8))
							? requestedPath.slice(8)
							: null;
					const ready = (
						await (ctx.storage.migration as StorageCollection<MigrationState>).get(MIGRATION_KEY)
					)?.ready;
					let published;
					if (ready) {
						const mappings = ctx.storage.contentPages as StorageCollection<PageMapping>;
						let owner = legacySlug ?? "";
						let mapping = legacySlug ? await mappings.get(legacySlug) : null;
						if (!mapping) {
							const claim = await (ctx.storage.paths as StorageCollection<PathClaim>).get(
								requestedPath,
							);
							if (claim && !claim.collection) {
								owner = claim.slug;
								mapping = await mappings.get(owner);
							}
						}
						const item = mapping?.complete
							? await ctx.content!.get(PAGE_COLLECTION, mapping.id)
							: null;
						const routing = readRouting(item?.data.routing);
						if (!routing && requestedPath !== pageAddress(owner))
							throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
						if (
							routing &&
							requestedPath !== routing.path &&
							requestedPath !== pageAddress(owner) &&
							!routing.aliases.includes(requestedPath)
						)
							throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
						published =
							item?.status === "published"
								? {
										...(routing ? { path: routing.path } : {}),
										...(item.data.site_shell != null
											? { shell: parseShell(item.data.site_shell) }
											: {}),
										...(item.data.page_seo ? { seo: item.data.page_seo } : {}),
										title: item.data.title,
										description: item.data.description,
										document: item.data.document,
									}
								: null;
					} else published = legacySlug ? await pages(ctx).public(legacySlug) : null;
					if (!published) throw new PluginRouteError("NOT_FOUND", "Visual page not found", 404);
					return {
						...published,
						document: await document(ctx, published.document, "page", extensions),
					};
				},
			}),
		},
	});
}

export default createPlugin;
