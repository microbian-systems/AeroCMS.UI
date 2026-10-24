import { defineConfig } from "@playwright/test";

if (!process.env.PUCK_TEST_DATABASE || process.env.PUCK_NATIVE_TESTS !== "1")
	throw new Error(
		"Puck browser acceptance requires an isolated PUCK_TEST_DATABASE and PUCK_NATIVE_TESTS=1. Shared-site fixtures modify global entries.",
	);

// Run against the local demo with the native Puck plugin enabled.
export default defineConfig({
	testDir: "./tests",
	testMatch: [
		"query-adoption.spec.ts",
		"field-bindings.spec.ts",
		"field-preview.spec.ts",
		"field-dialog.spec.ts",
		"field-profile.spec.ts",
		"administration.spec.ts",
		"seo.spec.ts",
		"preview.spec.ts",
		"site-theme.spec.ts",
		"site.spec.ts",
		"admin.spec.ts",
		"acceptance.spec.ts",
		"media.spec.ts",
		"composed.spec.ts",
		"marketing.spec.ts",
		"structured.spec.ts",
		"templates.spec.ts",
		"recovery.spec.ts",
		"revisions.spec.ts",
		"routing.spec.ts",
	],
	workers: 1,
	reporter: "list",
	outputDir: process.env.RETENTION_OUTPUT
		? `${process.env.RETENTION_OUTPUT}/playwright`
		: "./test-results",
	use: { baseURL: "http://localhost:4321", channel: "chrome" },
});
