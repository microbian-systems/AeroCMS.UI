import { describe, expect, it } from "vitest";

import { protectEntryPreview } from "../src/astro/field-preview.js";

describe("entry preview response policy", () => {
	it("keeps preview responses out of browser and route caches", () => {
		const headers = new Headers({ "Cache-Control": "public, max-age=3600" });
		const context = {
			url: new URL("https://example.com/posts/story?_preview=token"),
			response: { headers },
			cache: undefined,
		};
		protectEntryPreview(context);
		expect(headers.get("Cache-Control")).toBe("private, no-store");
		expect(headers.get("X-Robots-Tag")).toContain("noindex");
		expect(headers.get("Referrer-Policy")).toBe("no-referrer");
	});
	it("preserves normal public response policy", () => {
		const headers = new Headers({ "Cache-Control": "public, max-age=3600" });
		const context = {
			url: new URL("https://example.com/posts/story"),
			response: { headers },
			cache: undefined,
		};
		protectEntryPreview(context);
		expect(headers.get("Cache-Control")).toBe("public, max-age=3600");
		expect(headers.has("X-Robots-Tag")).toBe(false);
	});
});
