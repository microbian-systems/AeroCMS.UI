import { Permissions, type Permission } from "@emdash-cms/auth";
import type { APIContext } from "astro";
import { z } from "astro/zod";
import { getMenu, PluginRouteError } from "emdash";
import { apiError, apiSuccess, handleError } from "emdash/api/route-utils";
import type { EmDashHandlers } from "emdash/astro";

import { PageAdministration } from "../core/administration.js";
import { MIGRATION_KEY, PAGE_COLLECTION } from "../core/constants.js";
import { ContentPages } from "../core/content-pages.js";
import { setupDiscovery, DISCOVERY_KEY } from "../core/discovery.js";
import { DocumentValidationError } from "../core/document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import { LEGACY_ROUTING, type RoutingPolicy } from "../core/routing.js";
import { pageSeoSchema } from "../core/seo.js";
import { setupSharedPages, SHARED_PAGES_KEY } from "../core/shared-pages.js";
import { SiteSections } from "../core/site-sections.js";
import { SHELLS, SHARED_KINDS, SITE_COLLECTION } from "../core/site.js";
import { isHostRouteError } from "../host/errors.js";

const key = z.object({
	id: z
		.string()
		.regex(/^[0-9A-HJKMNP-TV-Z]{26}$/)
		.optional(),
	slug: z
		.string()
		.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
		.max(100)
		.optional(),
});
function identity(input: { id?: string; slug?: string }): string {
	if (!input.id && !input.slug)
		throw new PluginRouteError("INVALID_ID", "Page ID or legacy slug required", 400);
	return input.id ?? input.slug!;
}
const versioned = key.extend({ revision: z.string().min(1) });
const historical = key.extend({ revisionId: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/) });
const write = key.extend({
	revision: z.string().min(1).nullable(),
	draft: z.object({
		seo: pageSeoSchema.optional(),
		shell: z.enum(SHELLS).optional(),
		path: z.string().max(500).optional(),
		title: z.string().trim().min(1).max(200),
		description: z.string().max(500),
		document: z.unknown(),
	}),
});
function allowed(user: { role: number }, permission: Permission) {
	return user.role >= Permissions[permission];
}
type User = NonNullable<Parameters<EmDashHandlers["handlePluginApiRoute"]>[4]>;

export async function handleNativeRequest(
	host: EmDashHandlers,
	request: Request,
	user: User | null | undefined,
	cache?: APIContext["cache"],
	extensions: PuckExtensions = NO_EXTENSIONS,
	routing: RoutingPolicy = LEGACY_ROUTING,
): Promise<Response> {
	const url = new URL(request.url);
	const action = url.pathname.split("/").pop()!;
	const reading = [
		"menu-resolve",
		"capabilities",
		"pages",
		"page",
		"history",
		"revision",
		"site-section",
		"site-history",
		"site-usage",
	].includes(action);
	if (
		![
			"site-section",
			"site-history",
			"site-usage",
			"site-save",
			"site-publish",
			"site-unpublish",
			"site-restore",
			"menu-resolve",
			"capabilities",
			"setup-discovery",
			"setup-shared-pages",
			"migrate",
			"pages",
			"page",
			"save",
			"publish",
			"unpublish",
			"delete",
			"duplicate",
			"restore-page",
			"purge",
			"history",
			"revision",
			"restore-revision",
		].includes(action)
	)
		return apiError("NOT_FOUND", "Unknown action", 404);
	if (request.method !== (reading ? "GET" : "POST"))
		return apiError("METHOD_NOT_ALLOWED", "Unsupported method", 405);
	if (!user) return apiError("UNAUTHORIZED", "Authentication required", 401);
	if (!allowed(user, "content:edit_any"))
		return apiError("FORBIDDEN", "Editing visual pages requires editor access", 403);
	const capabilities = {
		edit: allowed(user, "content:edit_any"),
		create: allowed(user, "content:create"),
		publish: allowed(user, "content:publish_any"),
		delete: allowed(user, "content:delete_permanent"),
		purge: allowed(user, "content:delete_permanent"),
		migrate: allowed(user, "schema:manage") && allowed(user, "plugins:manage"),
	};
	if (
		(["publish", "unpublish", "site-publish", "site-unpublish"].includes(action) &&
			!capabilities.publish) ||
		(action === "delete" && !capabilities.delete) ||
		(action === "purge" && !capabilities.purge) ||
		(action === "duplicate" && !capabilities.create) ||
		(["migrate", "setup-discovery", "setup-shared-pages"].includes(action) && !capabilities.migrate)
	)
		return apiError("FORBIDDEN", "Permission required", 403);
	if (
		!reading &&
		(request.headers.get("X-EmDash-Request") !== "1" ||
			(request.headers.has("Origin") && request.headers.get("Origin") !== url.origin))
	)
		return apiError("FORBIDDEN", "Invalid request origin", 403);
	try {
		// The native route must respect plugin activation, including during setup.
		const access = await host.handlePluginApiRoute(
			"plugin-puck",
			"GET",
			"/native-access",
			new Request(new URL("/_emdash/api/plugins/plugin-puck/native-access", url)),
			user,
		);
		if (!access.success)
			return apiError(
				access.error?.code ?? "NOT_FOUND",
				access.error?.message ?? "Plugin unavailable",
				404,
			);
		if (action === "menu-resolve")
			return apiSuccess(
				await getMenu(z.string().min(1).max(100).parse(url.searchParams.get("name"))),
			);
		const pages = new ContentPages(host, user, extensions, routing);
		const administration = new PageAdministration(host, pages, routing, extensions);
		const sections = new SiteSections(host, user, extensions);
		const sectionKey = z.object({ kind: z.enum(SHARED_KINDS) });
		if (action === "site-usage")
			return apiSuccess(
				await sections.affected(
					z
						.string()
						.max(200)
						.optional()
						.parse(url.searchParams.get("cursor") ?? undefined),
					z.enum(SHARED_KINDS).parse(url.searchParams.get("kind") ?? "header"),
				),
			);
		if (action === "site-section" || action === "site-history") {
			const { kind } = sectionKey.parse(Object.fromEntries(url.searchParams));
			return apiSuccess(
				action === "site-section" ? await sections.get(kind) : await sections.history(kind),
			);
		}
		if (action === "setup-discovery") {
			await pages.requireReady();
			return apiSuccess(await setupDiscovery(host, extensions));
		}
		if (action === "setup-shared-pages") {
			if (!routing.sharedPages)
				return apiError("BAD_REQUEST", "Shared page routing is not configured", 400);
			return apiSuccess(await setupSharedPages(host));
		}
		if (action === "capabilities")
			return apiSuccess({
				...capabilities,
				userId: user.id,
				routing,
				sharedPagesReady:
					!routing.sharedPages || !!(await pages.migration.get(SHARED_PAGES_KEY))?.ready,
				discoveryReady: !!(await pages.migration.get(DISCOVERY_KEY))?.ready,
				ready: !!(await pages.migration.get(MIGRATION_KEY))?.ready,
			});
		if (action === "pages")
			return apiSuccess(
				await administration.list(
					z
						.object({
							cursor: historical.shape.revisionId.optional(),
							search: z.string().max(200).optional(),
							status: z.enum(["all", "published", "draft", "trash"]).optional(),
						})
						.parse(Object.fromEntries(url.searchParams)),
				),
			);
		if (action === "page") {
			await pages.requireReady();
			return apiSuccess(await pages.get(identity(key.parse(Object.fromEntries(url.searchParams)))));
		}
		if (action === "history") {
			const input = key
				.extend({ cursor: historical.shape.revisionId.optional() })
				.parse(Object.fromEntries(url.searchParams));
			return apiSuccess(await pages.history(identity(input), input.cursor));
		}
		if (action === "revision") {
			const input = historical.parse(Object.fromEntries(url.searchParams));
			return apiSuccess(await pages.historicalDraft(identity(input), input.revisionId));
		}
		if (!request.headers.get("Content-Type")?.startsWith("application/json"))
			return apiError("INVALID_JSON", "JSON body required", 400);
		// Enforce the actual streamed size, not just a client-supplied Content-Length.
		const reader = request.body?.getReader();
		let size = 0;
		const chunks: Uint8Array[] = [];
		if (reader) {
			try {
				for (;;) {
					const chunk = await reader.read();
					if (chunk.done) break;
					size += chunk.value.byteLength;
					if (size > 1_100_000) {
						await reader.cancel();
						return apiError("PAYLOAD_TOO_LARGE", "Page is too large", 413);
					}
					chunks.push(chunk.value);
				}
			} finally {
				reader.releaseLock();
			}
		}
		const bytes = new Uint8Array(size);
		let offset = 0;
		for (const chunk of chunks) {
			bytes.set(chunk, offset);
			offset += chunk.length;
		}
		let body: unknown;
		try {
			body = JSON.parse(new TextDecoder().decode(bytes));
		} catch {
			return apiError("INVALID_JSON", "Invalid JSON", 400);
		}
		let result;
		if (action.startsWith("site-")) {
			const input = sectionKey
				.extend({
					revision: z.string().min(1).nullable(),
					document: z.unknown().optional(),
					revisionId: historical.shape.revisionId.optional(),
				})
				.parse(body);
			if (action === "site-save") {
				if (input.revision === null && !capabilities.create)
					return apiError("FORBIDDEN", "Create permission required", 403);
				result = await sections.save(input.kind, input.revision, input.document);
			} else {
				if (!input.revision) return apiError("INVALID_REVISION", "Save the section first", 400);
				if (action === "site-restore") {
					if (!input.revisionId) return apiError("INVALID_REVISION", "Select a revision", 400);
					result = await sections.restore(input.kind, input.revision, input.revisionId);
				} else
					result = await sections.publish(input.kind, input.revision, action === "site-unpublish");
			}
		} else if (action === "migrate") result = await pages.migrate();
		else if (action === "save" || action === "publish") {
			const input = write.parse(body);
			if (input.revision === null && !capabilities.create)
				return apiError("FORBIDDEN", "Create permission required", 403);
			if (input.revision === null && input.id)
				return apiError("INVALID_ID", "New pages receive an ID on creation", 400);
			result = await pages.write(
				identity(input),
				input.revision,
				input.draft,
				action === "publish",
			);
		} else if (action === "duplicate") {
			const input = versioned
				.extend({ newSlug: key.shape.slug.unwrap(), title: z.string().trim().min(1).max(200) })
				.parse(body);
			result = await administration.duplicate(
				identity(input),
				input.revision,
				input.newSlug,
				input.title,
			);
		} else if (action === "restore-page" || action === "purge") {
			const input = versioned.extend({ confirmation: z.string().max(100).optional() }).parse(body);
			if (!input.id) return apiError("INVALID_ID", "Page ID required", 400);
			result =
				action === "restore-page"
					? await administration.restore(input.id, input.revision)
					: await administration.purge(input.id, input.revision, input.confirmation ?? "");
		} else if (action === "restore-revision") {
			const input = versioned.extend({ revisionId: historical.shape.revisionId }).parse(body);
			result = await pages.restoreRevision(identity(input), input.revision, input.revisionId);
		} else {
			const input = versioned.parse(body);
			result =
				action === "delete"
					? await pages.delete(identity(input), input.revision)
					: await pages.unpublish(identity(input), input.revision);
		}
		if (cache?.enabled) {
			try {
				const tags = [PAGE_COLLECTION, ...(action.startsWith("site-") ? [SITE_COLLECTION] : [])];
				if ("id" in result && typeof result.id === "string") tags.push(result.id);
				await cache.invalidate({ tags });
			} catch (error) {
				console.error("Puck cache invalidation failed", error);
			}
		}
		return apiSuccess(result);
	} catch (error) {
		if (isHostRouteError(error)) return apiError(error.code, error.message, error.status);
		if (error instanceof z.ZodError || error instanceof DocumentValidationError)
			return apiError("INVALID_DOCUMENT", error.message, 400);
		return handleError(error, "Visual page request failed", "PUCK_ERROR");
	}
}

export const createPuckApi =
	(extensions: PuckExtensions = NO_EXTENSIONS, routing: RoutingPolicy = LEGACY_ROUTING) =>
	({ locals, request, cache }: APIContext) => {
		const host = locals as { emdash?: EmDashHandlers; user?: User };
		return host.emdash
			? handleNativeRequest(host.emdash, request, host.user, cache, extensions, routing)
			: apiError("NOT_CONFIGURED", "EmDash is unavailable", 503);
	};

export const ALL = createPuckApi();
