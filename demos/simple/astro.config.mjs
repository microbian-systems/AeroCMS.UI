import { fileURLToPath } from "node:url";

import node from "@astrojs/node";
import react from "@astrojs/react";
import auditLog from "@emdash-cms/plugin-audit-log";
import { mcpSmokePlugin } from "@emdash-cms/plugin-mcp-smoke";
import { puckPlugin } from "@emdash-cms/plugin-puck";
import { puckIntegration } from "@emdash-cms/plugin-puck/integration";
import { defineConfig, fontProviders } from "astro/config";
import emdash, { local } from "emdash/astro";
import { sqlite } from "emdash/db";

export default defineConfig({
	output: "server",
	adapter: node({
		mode: "standalone",
	}),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		puckIntegration({
			routing: {
				basePath: "",
				sharedPages: true,
				delegatedRoutes: ["/visual/[slug]", "/pages/[slug]"],
			},
			pageEntrypoint: fileURLToPath(new URL("./src/puck/VisualRoute.astro", import.meta.url)),
			previewEntrypoint: fileURLToPath(new URL("./src/puck/PreviewRoute.astro", import.meta.url)),
		}),
		{
			name: "puck-native-verification",
			hooks: {
				"astro:config:setup": ({ command, injectRoute }) => {
					if (command === "dev" && process.env.PUCK_NATIVE_TESTS === "1")
						injectRoute({
							pattern: "/_emdash/puck-native-fixture",
							entrypoint: fileURLToPath(
								new URL("../../packages/plugins/puck/tests/native-harness.astro", import.meta.url),
							),
							prerender: false,
						});
				},
			},
		},
		emdash({
			database: sqlite({
				url:
					process.env.PUCK_NATIVE_TESTS === "1" && process.env.PUCK_TEST_DATABASE
						? process.env.PUCK_TEST_DATABASE
						: "file:./data.db",
			}),
			storage: local({
				directory: "./uploads",
				baseUrl: "/_emdash/api/media/file",
			}),
			plugins: [
				auditLog,
				mcpSmokePlugin(),
				puckPlugin({
					entrypoint: fileURLToPath(new URL("./src/puck/plugin.ts", import.meta.url)).replaceAll(
						"\\",
						"/",
					),
				}),
			],
		}),
	],
	fonts: [
		{
			provider: fontProviders.google(),
			name: "Inter",
			cssVariable: "--font-body",
			weights: [400, 500, 600, 700],
			fallbacks: ["sans-serif"],
		},
		{
			provider: fontProviders.google(),
			name: "JetBrains Mono",
			cssVariable: "--font-mono",
			weights: [400, 500],
			fallbacks: ["monospace"],
		},
	],
	devToolbar: { enabled: false },
});
