import { describe, expect, it } from "vitest";

import {
	LEGACY_ROUTING,
	newPagePath,
	validPagePath,
	validPathSyntax,
} from "../src/core/routing.js";

describe("host routing policy", () => {
	it("opts into shared page URLs while retaining explicit root paths", () => {
		const policy = { ...LEGACY_ROUTING, basePath: "", sharedPages: true };
		expect(newPagePath("test", policy)).toBe("/pages/test");
		expect(validPagePath("/pages/test", policy)).toBe(true);
		expect(validPagePath("/pages/test", { ...LEGACY_ROUTING, sharedPages: true })).toBe(true);
		expect(validPagePath("/pages/nested/test", policy)).toBe(true);
		expect(validPagePath("/keep-root", policy)).toBe(true);
		expect(validPagePath("/pages", policy)).toBe(false);
		expect(validPagePath("/posts/test", policy)).toBe(false);
	});
	it("uses configurable prefixes and preserves the legacy namespace", () => {
		const root = { ...LEGACY_ROUTING, basePath: "" };
		expect(newPagePath("about", root)).toBe("/about");
		expect(newPagePath("about", LEGACY_ROUTING)).toBe("/visual/about");
		const prefixed = { ...LEGACY_ROUTING, basePath: "/site" };
		expect(newPagePath("about", prefixed)).toBe("/site/about");
		expect(validPagePath("/site/services/design", prefixed)).toBe(true);
		expect(validPagePath("/visual/old", prefixed)).toBe(true);
		expect(validPagePath("/about", prefixed)).toBe(false);
		expect(validPagePath("/", root)).toBe(false);
		expect(validPagePath("/", { ...root, allowHomepage: true })).toBe(true);
		expect(validPagePath("/", { ...root, allowHomepage: true, reservedPatterns: ["^/?$"] })).toBe(
			false,
		);
	});
	it("protects system routes, explicit host patterns and configured reservations", () => {
		const policy = {
			...LEGACY_ROUTING,
			basePath: "",
			reservedPaths: ["/account"],
			reservedPatterns: ["^/products/([^/]+?)/?$"],
		};
		for (const path of [
			"/account",
			"/account/settings",
			"/products/shoe",
			"/search",
			"/posts/one",
			"/_emdash",
			"/api/test",
			"/assets/image",
			"/pages/about",
			"/blog/latest",
		])
			expect(validPagePath(path, policy)).toBe(false);
		expect(validPagePath("/products", policy)).toBe(true);
		expect(validPagePath("/services/design", policy)).toBe(true);
	});
	it.each([
		"//evil.example",
		"/foo/",
		"/foo//bar",
		"/a/../b",
		"/%61",
		"/Upper",
		"/query?q=x",
		"/hash#id",
		"/back\\slash",
		`/${"a".repeat(101)}`,
	])("rejects ambiguous path %s", (path) => {
		expect(validPathSyntax(path)).toBe(false);
	});
});
