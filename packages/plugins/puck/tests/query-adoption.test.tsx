import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { protectContentQueries } from "../src/astro/query-cache.js";
import { queryRuntime } from "../src/astro/query-runtime.js";
import { Renderer } from "../src/components/Renderer.js";
import { SiteRuntime } from "../src/components/SiteRuntime.js";
import { parseQueryBatch, queryKey } from "../src/core/content-query.js";
import { emptyDocument, parseDocument } from "../src/core/document.js";
import { importField, exportField, starterFieldProfile } from "../src/core/field-transfer.js";
import { queryReferences } from "../src/core/query-references.js";

function fixture() {
	const doc = emptyDocument("fragment");
	doc.data.content = [
		{
			type: "Heading",
			props: { id: "heading", text: "Fallback", level: "h2", bindings: { text: "title" } },
		},
		{
			type: "ContentList",
			props: {
				id: "query",
				source: "posts",
				limit: 3,
				order: "newest",
				title: "Latest articles",
				emptyText: "No articles yet",
				layout: "grid",
			},
		},
	];
	return parseDocument(doc);
}
describe("published queries and field adoption", () => {
	it("renders inherited query results in the closed field preview without persisting them", () => {
		const document = fixture();
		const runtime = {
			queries: {
				[queryKey(queryReferences(document)[0]!)]: {
					items: [
						{
							id: "public",
							title: "Public preview result",
							summary: "Summary",
							url: "/posts/public",
						},
					],
				},
			},
		};
		const html = renderToStaticMarkup(
			<SiteRuntime.Provider value={runtime}>
				<Renderer document={document} />
			</SiteRuntime.Provider>,
		);
		expect(html).toContain("Public preview result");
		expect(html).toContain('href="/posts/public"');
		expect(JSON.stringify(document)).not.toContain("Public preview result");
		const explicit = renderToStaticMarkup(
			<SiteRuntime.Provider value={runtime}>
				<Renderer document={document} runtime={{}} />
			</SiteRuntime.Provider>,
		);
		expect(explicit).not.toContain("Public preview result");
	});
	it("opts query pages out of caching while preserving private previews and query-free cache policy", () => {
		const context = {
			response: { headers: new Headers({ "Cache-Control": "public, max-age=300" }) },
			cache: { enabled: true as const, set: vi.fn() },
		};
		protectContentQueries(context, emptyDocument());
		expect(context.response.headers.get("Cache-Control")).toBe("public, max-age=300");
		expect(context.cache.set).not.toHaveBeenCalled();
		protectContentQueries(context, fixture());
		expect(context.response.headers.get("Cache-Control")).toBe("no-store");
		expect(context.cache.set).toHaveBeenCalledWith(false);
		context.response.headers.set("Cache-Control", "private, no-store");
		protectContentQueries(context, fixture());
		expect(context.response.headers.get("Cache-Control")).toBe("private, no-store");
	});
	it("round-trips bindings and query configuration without copying resolved results", () => {
		const doc = fixture();
		const before = JSON.stringify(doc);
		const exported = exportField(doc, starterFieldProfile("article", "fragment"));
		expect(importField(exported, "fragment")).toEqual(doc);
		expect(JSON.stringify(doc)).toBe(before);
		expect(importField(JSON.stringify(doc), "fragment")).toEqual(doc);
		expect(exported).toContain("Fallback");
		expect(exported).not.toContain("items");
	});
	it("rejects incompatible imports, unknown properties, excessive queries and restrictive profiles", () => {
		const doc = fixture();
		for (const input of [
			"bad JSON",
			" ".repeat(1_002_000),
			JSON.stringify({ format: "other", version: 1, document: doc }),
		])
			expect(() => importField(input, "fragment")).toThrow();
		expect(() => importField(JSON.stringify(doc), "page")).toThrow();
		expect(() =>
			importField(JSON.stringify(doc), "fragment", {
				...starterFieldProfile("article", "fragment"),
				allowedBlocks: ["Text"],
			}),
		).toThrow();
		const bad = structuredClone(doc);
		Object.assign(bad.data.content[1]!.props, { items: [{ title: "Injected" }] });
		expect(() => parseDocument(bad)).toThrow();
		const query = doc.data.content[1]!;
		doc.data.content = Array.from({ length: 6 }, (_, index) => ({
			...query,
			props: { ...query.props, id: `q${index}`, limit: index + 1 },
		}));
		expect(() => parseDocument(doc)).toThrow(/five/);
	});
	it("bounds and deduplicates query requests and leaves query-free pages untouched", async () => {
		const calls = vi.fn(async (_id: string, _method: string, _path: string, request: Request) => {
			const queries = parseQueryBatch(new URL(request.url).searchParams.get("queries")!);
			return {
				success: true as const,
				data: Object.fromEntries(
					queries.map((query) => [
						queryKey(query),
						{ items: [{ id: query.source, title: "Published", summary: "", url: "/post" }] },
					]),
				),
			};
		});
		const locals = { emdash: { handlePublicPluginApiRoute: calls } };
		const request = new Request("https://example.test/");
		expect(await queryRuntime(locals, request, [])).toEqual({});
		expect(calls).not.toHaveBeenCalled();
		const queries = queryReferences(fixture());
		const [first, second] = await Promise.all([
			queryRuntime(locals, request, queries),
			queryRuntime(locals, request, queries),
		]);
		expect(first).toEqual(second);
		expect(calls).toHaveBeenCalledTimes(1);
		for (let limit = 4; limit <= 8; limit++)
			await queryRuntime(locals, request, [{ ...queries[0]!, limit }]);
		expect(calls).toHaveBeenCalledTimes(5);
		const capped = await queryRuntime(locals, request, [{ ...queries[0]!, limit: 9 }]);
		expect(Object.values(capped)[0]).toEqual({ items: [], unavailable: true });
		expect(() =>
			parseQueryBatch(JSON.stringify([{ source: "posts", limit: 13, order: "newest" }])),
		).toThrow();
	});
});
