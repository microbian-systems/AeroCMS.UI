import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";

import { LEGACY_ROUTING, validPathSyntax, type RoutingPolicy } from "../core/routing.js";

/** Mount authenticated adapters to the host's revision-aware content lifecycle. */
export function puckIntegration({
	apiEntrypoint,
	pageEntrypoint,
	previewEntrypoint,
	routing: options,
}: {
	apiEntrypoint?: string;
	pageEntrypoint?: string;
	previewEntrypoint?: string;
	routing?: Partial<
		Pick<RoutingPolicy, "basePath" | "allowHomepage" | "reservedPaths" | "sharedPages">
	> & {
		delegatedRoutes?: string[];
	};
} = {}): AstroIntegration {
	const routing: RoutingPolicy = { ...LEGACY_ROUTING, ...options, reservedPatterns: [] };
	if (routing.basePath !== "" && (routing.basePath === "/" || !validPathSyntax(routing.basePath)))
		throw new Error(
			"Puck basePath must be empty for root URLs, or a lowercase path without a trailing slash.",
		);
	const pattern = `${routing.basePath}/[...puckPath]`;
	const legacyPattern = "/visual/[...puckLegacyPath]";
	const virtual = "virtual:emdash-puck-routing";
	return {
		name: "@emdash-cms/plugin-puck/routes",
		hooks: {
			"astro:config:setup": ({ injectRoute, updateConfig }) => {
				updateConfig({
					vite: {
						// Installed pnpm hosts need ESM interop for the sanitizer and Puck's
						// CommonJS dependencies before the lazy admin module hydrates.
						optimizeDeps: {
							include: [
								"@emdash-cms/plugin-puck > sanitize-html",
								"@emdash-cms/plugin-puck > @puckeditor/core",
							],
						},
						plugins: [
							{
								name: virtual,
								resolveId(id) {
									if (id === virtual) return `\0${virtual}`;
								},
								load(id) {
									if (id === `\0${virtual}`)
										return `export const routing = ${JSON.stringify(routing)};`;
								},
							},
						],
					},
				});
				injectRoute({
					pattern: "/_emdash/puck-preview/[id]",
					entrypoint:
						previewEntrypoint ?? fileURLToPath(new URL("./PreviewRoute.astro", import.meta.url)),
					prerender: false,
				});
				injectRoute({
					pattern,
					entrypoint:
						pageEntrypoint ?? fileURLToPath(new URL("./VisualRoute.astro", import.meta.url)),
					prerender: false,
				});
				injectRoute({
					pattern: "/_emdash/puck-form/[id]",
					entrypoint: fileURLToPath(new URL("./FormFrame.astro", import.meta.url)),
					prerender: false,
				});
				if (routing.basePath !== "" && routing.basePath !== "/visual")
					injectRoute({
						pattern: legacyPattern,
						entrypoint:
							pageEntrypoint ?? fileURLToPath(new URL("./VisualRoute.astro", import.meta.url)),
						prerender: false,
					});
				for (const action of [
					"menu-resolve",
					"site-section",
					"site-history",
					"site-usage",
					"site-save",
					"site-publish",
					"site-unpublish",
					"site-restore",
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
				])
					injectRoute({
						pattern: `/_emdash/api/plugins/plugin-puck/${action}`,
						entrypoint: apiEntrypoint ?? fileURLToPath(new URL("./host-api.ts", import.meta.url)),
						prerender: false,
					});
			},
			"astro:routes:resolved": ({ routes }) => {
				const delegated = options?.delegatedRoutes ?? ["/visual/[slug]"];
				routing.reservedPatterns = routes
					.filter(
						(route) =>
							route.pattern !== pattern &&
							route.pattern !== legacyPattern &&
							!delegated.includes(route.pattern),
					)
					.map((route) => route.patternRegex.source);
			},
		},
	};
}
