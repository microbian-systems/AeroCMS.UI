import { ContentRepository, definePlugin } from "emdash";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handleSitemapData } from "../../../core/src/api/handlers/seo.js";
import { MediaRepository } from "../../../core/src/database/repositories/media.js";
import { RevisionRepository } from "../../../core/src/database/repositories/revision.js";
import { SeoRepository } from "../../../core/src/database/repositories/seo.js";
import { UserRepository } from "../../../core/src/database/repositories/user.js";
import { waitForDeferredTasks } from "../../../core/src/deferred-tasks.js";
import { EmDashRuntime, type RuntimeDependencies } from "../../../core/src/emdash-runtime.js";
import { createHookPipeline } from "../../../core/src/plugins/hooks.js";
import { dispatchPluginApiRequest } from "../../../core/src/plugins/http-route-dispatch.js";
import { runWithContext } from "../../../core/src/request-context.js";
import { SchemaRegistry } from "../../../core/src/schema/registry.js";
import { searchWithDb, getSuggestions } from "../../../core/src/search/query.js";
import { setupTestDatabase, teardownTestDatabase } from "../../../core/tests/utils/test-db.js";
import { handleNativeRequest } from "../src/astro/api.js";
import { resolveVisualPreview } from "../src/astro/preview.js";
import { resolvePublicMedia } from "../src/astro/public-media.js";
import { PageAdministration } from "../src/core/administration.js";
import { ContentPages } from "../src/core/content-pages.js";
import { setupDiscovery } from "../src/core/discovery.js";
import { emptyDocument } from "../src/core/document.js";
import { defaultFieldProfile } from "../src/core/field-profile.js";
import { LEGACY_ROUTING } from "../src/core/routing.js";
import { emptyPageSeo } from "../src/core/seo.js";
import { setupSharedPages } from "../src/core/shared-pages.js";
import { SiteSections } from "../src/core/site-sections.js";
import { starterSection, SITE_COLLECTION } from "../src/core/site.js";
import { STARTER_TEMPLATES } from "../src/core/templates.js";
import { EmDashContentAdapter, encodeContentRevision } from "../src/host/content.js";
import { createPlugin } from "../src/index.js";
import { layoutDocument } from "./layout-fixture.js";
import { marketingDocument } from "./marketing-fixture.js";
import { mediaDocument } from "./media-fixture.js";
import { nativeDocument, nativeExtensions } from "./native-extension-fixture.js";
import { semanticDocument } from "./semantic-fixture.js";
import { structuredDocument } from "./structured-fixture.js";

describe("native plugin at the production route and hook boundaries", () => {
	let db: Awaited<ReturnType<typeof setupTestDatabase>>;
	let runtime: EmDashRuntime;
	let hooks: ReturnType<typeof createHookPipeline>;
	const enabled = new Set<string>();
	let userId: string;
	let veto = false;
	const published = vi.fn();
	beforeEach(async (context) => {
		db = await setupTestDatabase();
		userId = (await new UserRepository(db).create({ email: "test@example.com", role: 50 })).id;
		veto = false;
		published.mockClear();
		const plugin = createPlugin({
			extensions: nativeExtensions,
			querySources: [
				{
					id: "articles",
					label: "Articles",
					collection: "query_articles",
					locale: "en",
					pathPrefix: "/articles/",
					titleField: "title",
					summaryField: "summary",
				},
			],
		});
		const pipelineFactoryOptions = { db };
		hooks = createHookPipeline(
			[
				plugin,
				definePlugin({
					id: "publication-test",
					version: "1.0.0",
					capabilities: ["hooks.content-policy:register", "content:read"],
					hooks: {
						"content:beforePublish": async () => {
							if (veto) return { cancel: true, reason: "Approval required" };
						},
						"content:afterPublish": async (event) => {
							published(event);
						},
					},
				}),
			],
			pipelineFactoryOptions,
		);
		enabled.add(plugin.id);
		const runtimeDeps: RuntimeDependencies = {
			config: {},
			plugins: [plugin],
			createDialect: () => {
				throw new Error("The test already has a database");
			},
			createStorage: null,
			sandboxEnabled: false,
			sandboxedPluginEntries: [],
			createSandboxRunner: null,
		};
		runtime = new EmDashRuntime({
			db,
			storage: null,
			configuredPlugins: [plugin],
			sandboxedPlugins: new Map(),
			sandboxedPluginEntries: [],
			hooks,
			enabledPlugins: enabled,
			pluginStates: new Map(),
			config: {},
			mediaProviders: new Map(),
			mediaProviderEntries: [],
			cronExecutor: null,
			cronScheduler: null,
			emailPipeline: null,
			allPipelinePlugins: [plugin],
			pipelineFactoryOptions,
			runtimeDeps,
			pipelineRef: { current: hooks },
		});
		if (!context.task.name.startsWith("migration"))
			await new ContentPages(runtime, { id: userId, role: 50 }).migrate();
	});
	afterEach(async () => {
		enabled.clear();
		await teardownTestDatabase(db);
	});
	const draft = {
		title: "Native page",
		description: "Public description",
		document: emptyDocument(),
	};
	it("moves legacy addresses without publishing drafts, rewriting history or changing root addresses", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const live = await pages.write("shared-legacy", null, draft, true);
		await pages.write(live.id, live.revision, {
			...draft,
			title: "Private changes",
			path: "/visual/private-address",
		});
		const rootPages = new ContentPages(runtime, { id: userId, role: 50 }, undefined, {
			...LEGACY_ROUTING,
			basePath: "",
		});
		const root = await rootPages.write("keep-root", null, { ...draft, path: "/keep-root" }, true);
		const custom = await pages.write(
			"custom-canonical",
			null,
			{ ...draft, seo: { ...emptyPageSeo(), canonical: "/visual/custom-canonical" } },
			true,
		);
		const history = await db.selectFrom("revisions").selectAll().execute();
		const pruning = await db.selectFrom("_emdash_revision_prune_queue").selectAll().execute();
		expect(await setupSharedPages(runtime)).toMatchObject({ ready: true, migrated: 2 });
		expect(await db.selectFrom("_emdash_revision_prune_queue").selectAll().execute()).toEqual(
			pruning,
		);
		expect((await new SeoRepository(db).get("puck_pages", custom.id)).canonical).toBe(
			"/visual/custom-canonical",
		);
		const migrated = await pages.get(live.id);
		expect(migrated.id).toBe(live.id);
		expect(migrated.published).toMatchObject({ title: draft.title, path: "/pages/shared-legacy" });
		expect(migrated.draft).toMatchObject({
			title: "Private changes",
			path: "/pages/private-address",
		});
		expect(await rootPages.get(root.id)).toEqual(root);
		for (const revision of history)
			expect(
				await db
					.selectFrom("revisions")
					.selectAll()
					.where("id", "=", revision.id)
					.executeTakeFirst(),
			).toEqual(revision);
		expect((await request("page-public?path=/pages/shared-legacy")).status).toBe(200);
		expect((await request("page-public?path=/pages/private-address")).status).toBe(404);
		expect(await setupSharedPages(runtime)).toEqual({ ready: true, migrated: 0 });
	});
	it("reserves shared page paths across standard and visual publication, including staged native slug changes", async () => {
		await new SchemaRegistry(db).createSeedCollection(
			{
				slug: "pages",
				label: "Pages",
				supports: ["drafts", "revisions"],
				routable: true,
				urlPattern: "/pages/{slug}",
			},
			[{ slug: "title", label: "Title", type: "string" }],
		);
		await setupSharedPages(runtime);
		const pages = new ContentPages(runtime, { id: userId, role: 50 }, undefined, {
			...LEGACY_ROUTING,
			basePath: "",
			sharedPages: true,
		});
		await pages.write("visual-owner", null, { ...draft, path: "/pages/visual-owner" }, true);
		const native = await runtime.handleContentCreate("pages", {
			slug: "visual-owner",
			data: { title: "Native draft" },
			authorId: userId,
		});
		expect(native.success).toBe(true);
		if (!native.success) throw new Error("Native create failed");
		expect(
			await runtime.handleContentPublish("pages", native.data.item.id, { _rev: native.data._rev }),
		).toMatchObject({ success: false, error: { code: "PUBLISH_REJECTED" } });
		const other = await runtime.handleContentCreate("pages", {
			slug: "standard-owner",
			data: { title: "Standard page" },
			authorId: userId,
		});
		if (!other.success) throw new Error("Native create failed");
		await expect(
			pages.write("intruder", null, { ...draft, path: "/pages/standard-owner" }),
		).rejects.toMatchObject({ code: "PATH_CONFLICT" });
		const publishedNative = await runtime.handleContentPublish("pages", other.data.item.id, {
			_rev: other.data._rev,
		});
		if (!publishedNative.success) throw new Error("Native publish failed");
		await pages.write("rename-target", null, { ...draft, path: "/pages/rename-target" });
		const renamed = await runtime.handleContentUpdate("pages", other.data.item.id, {
			slug: "rename-target",
			data: { title: "Renamed" },
			_rev: publishedNative.data._rev,
		});
		if (!renamed.success) throw new Error("Native draft rename failed");
		expect(
			await runtime.handleContentPublish("pages", other.data.item.id, { _rev: renamed.data._rev }),
		).toMatchObject({ success: false });
	});
	it("rolls back address migration when a native page already owns the destination", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const original = await pages.write("about", null, draft, true);
		await new SchemaRegistry(db).createSeedCollection(
			{ slug: "pages", label: "Pages", supports: ["drafts", "revisions"] },
			[{ slug: "title", label: "Title", type: "string" }],
		);
		await runtime.handleContentCreate("pages", {
			slug: "about",
			data: { title: "Native About" },
			authorId: userId,
		});
		await expect(setupSharedPages(runtime)).rejects.toMatchObject({ code: "PATH_CONFLICT" });
		expect(await pages.get(original.id)).toEqual(original);
	});
	it("interoperates with host revision tokens and preserves newer content through the adapter", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const first = await pages.write("adapter-contract", null, draft);
		const repository = new ContentRepository(db);
		const item = (await repository.findById("puck_pages", first.id))!;
		expect(encodeContentRevision(item)).toBe(first.revision);
		const next = await pages.write(first.id, encodeContentRevision(item), {
			...draft,
			title: "Newer draft",
		});
		const adapter = new EmDashContentAdapter(runtime);
		expect(await adapter.trash("puck_pages", first.id, first.revision)).toMatchObject({
			success: false,
			error: { code: "CONFLICT" },
		});
		expect((await pages.get(first.id)).draft.title).toBe("Newer draft");
		expect(await adapter.trash("puck_pages", first.id, next.revision)).toMatchObject({
			success: true,
		});
		const trashed = (await repository.findByIdIncludingTrashed("puck_pages", first.id))!;
		const revision = encodeContentRevision(trashed);
		expect(revision).not.toBe(next.revision);
		expect(await adapter.purge("puck_pages", first.id, next.revision)).toMatchObject({
			success: false,
			error: { code: "CONFLICT" },
		});
		expect(await adapter.restore("puck_pages", first.id, revision)).toMatchObject({
			success: true,
		});
		expect((await pages.get(first.id)).draft.title).toBe("Newer draft");
	});
	it("serves bounded, localized published query results without draft fields or private columns", async () => {
		const registry = new SchemaRegistry(db);
		await registry.createCollection({ slug: "query_articles", label: "Query articles" });
		for (const slug of ["title", "summary", "private_note"])
			await registry.createField("query_articles", { slug, label: slug, type: "string" });
		async function create(slug: string, locale = "en", publish = true) {
			const result = await runtime.handleContentCreate("query_articles", {
				slug,
				locale,
				data: { title: slug, summary: `Summary ${slug}`, private_note: "secret" },
				authorId: userId,
			});
			if (!result.success) throw new Error("Fixture create failed");
			if (publish)
				expect(
					await runtime.handleContentPublish("query_articles", result.data.item.id),
				).toMatchObject({ success: true });
			return result.data.item.id;
		}
		const id = await create("public-title");
		await create("second-title");
		await create("private-title", "en", false);
		await create("titre-francais", "fr");
		const trashed = await create("trashed-title");
		await new ContentRepository(db).delete("query_articles", trashed);
		expect(
			await runtime.handleContentUpdate(
				"query_articles",
				id,
				{ data: { title: "Unpublished secret", summary: "Private summary" } },
				{ id: userId, role: 50 },
			),
		).toMatchObject({ success: true });
		const queries = [{ source: "articles", limit: 12, order: "newest" }];
		const path = `query-public?queries=${encodeURIComponent(JSON.stringify(queries))}`;
		const response = await request(path);
		expect(response.status).toBe(200);
		const body = await response.json();
		const items = Object.values(body.data)[0] as { items: Array<{ title: string; url: string }> };
		expect(items.items.map((item) => item.title).sort()).toEqual(["public-title", "second-title"]);
		expect(items.items.find((item) => item.title === "public-title")?.url).toBe(
			"/articles/public-title",
		);
		expect(JSON.stringify(body)).not.toMatch(/secret|Private summary|private_note|titre-francais/);
		const limited = await request(
			`query-public?queries=${encodeURIComponent(JSON.stringify([{ ...queries[0], limit: 1 }]))}`,
		);
		expect(
			(Object.values((await limited.json()).data)[0] as { items: unknown[] }).items,
		).toHaveLength(1);
		expect((await request("query-public?queries=oops")).status).toBe(400);
		expect(
			(
				await request(
					`query-public?queries=${encodeURIComponent(JSON.stringify([{ ...queries[0], limit: 1000 }]))}`,
				)
			).status,
		).toBe(400);
		const unknown = await request(
			`query-public?queries=${encodeURIComponent(JSON.stringify([{ ...queries[0], source: "private_collection" }]))}`,
		);
		expect(Object.values((await unknown.json()).data)).toEqual([{ items: [], unavailable: true }]);
		expect((await request("query-sources")).status).toBe(401);
		expect((await request("query-sources", 30)).status).toBe(200);
		await runtime.handleContentUnpublish("query_articles", id);
		expect(JSON.stringify(await (await request(path)).json())).not.toContain("public-title");
		enabled.delete("plugin-puck");
		expect((await request(path)).status).toBe(404);
	});
	it("enforces field profiles on writes and later publication without rewriting stored drafts", async () => {
		const registry = new SchemaRegistry(db);
		await registry.createCollection({ slug: "profiles", label: "Profiles" });
		await registry.createField("profiles", {
			slug: "visual",
			label: "Visual",
			type: "json",
			widget: "plugin-puck:visual",
		});
		const document = emptyDocument("fragment");
		document.data.content = [
			{ type: "Text", props: { id: "retained-text", text: "Keep the original draft" } },
		];
		const created = await runtime.handleContentCreate("profiles", {
			data: { visual: document },
			slug: "retained",
			authorId: userId,
		});
		expect(created.success).toBe(true);
		if (!created.success) throw new Error("Fixture creation failed");
		const id = created.data.item.id;
		const before = await db
			.selectFrom("ec_profiles" as never)
			.selectAll()
			.execute();
		const revisions = await db.selectFrom("revisions").selectAll().execute();
		const profile = { ...defaultFieldProfile("fragment"), allowedBlocks: ["Heading"] };
		await registry.updateField("profiles", "visual", { options: { puckProfile: profile } });
		const rejected = await runtime.handleContentUpdate(
			"profiles",
			id,
			{ data: { visual: document } },
			{ id: userId, role: 50 },
		);
		expect(rejected).toMatchObject({ success: false });
		expect(JSON.stringify(rejected)).toContain("does not allow Text");
		expect(await runtime.handleContentPublish("profiles", id)).toMatchObject({
			success: false,
			error: { code: "PUBLISH_REJECTED" },
		});
		expect(
			await runtime.handleContentSchedule("profiles", id, "2099-01-01T00:00:00.000Z"),
		).toMatchObject({ success: false, error: { code: "SCHEDULE_REJECTED" } });
		expect(
			await db
				.selectFrom("ec_profiles" as never)
				.selectAll()
				.execute(),
		).toEqual(before);
		expect(await db.selectFrom("revisions").selectAll().execute()).toEqual(revisions);
		await registry.updateField("profiles", "visual", { options: {} });
		expect(await runtime.handleContentPublish("profiles", id)).toMatchObject({ success: true });
	});

	it("limits discovery setup to active-plugin administrators with CSRF protection", async () => {
		expect((await request("setup-discovery", undefined, {})).status).toBe(401);
		expect((await request("setup-discovery", 40, {})).status).toBe(403);
		expect((await request("setup-discovery", 50, {}, false)).status).toBe(403);
		enabled.delete("plugin-puck");
		expect((await request("setup-discovery", 50, {})).status).toBe(404);
		enabled.add("plugin-puck");
		expect((await request("setup-discovery", 50, {})).status).toBe(200);
	});
	it("stages SEO and searchable block text until publication and removes noindex/unpublished results", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 }, nativeExtensions, {
			...LEGACY_ROUTING,
			basePath: "",
		});
		const doc = emptyDocument();
		doc.data.content = [{ type: "Text", props: { id: "text", text: "Albatross habitat" } }];
		let page = await pages.write(
			"discovery",
			null,
			{ ...draft, title: "Albatross", path: "/albatross", document: doc },
			true,
		);
		const repo = new SeoRepository(db);
		const legacyRevision = (await pages.history(page.id)).publishedId!;
		await repo.upsert("puck_pages", page.id, { canonical: null });
		const before = await db
			.selectFrom("ec_puck_pages" as never)
			.selectAll()
			.execute();
		await setupDiscovery(runtime, nativeExtensions);
		const after = await db
			.selectFrom("ec_puck_pages" as never)
			.selectAll()
			.execute();
		expect(after[0]).toMatchObject(before[0]!);
		expect((await searchWithDb(db, "habitat")).items[0]).toMatchObject({
			id: page.id,
			url: "/albatross",
		});
		const publishedSeo = await repo.get("puck_pages", page.id);
		doc.data.content[0]!.props.text = "Secretquokka draft";
		page = await pages.write(page.id, page.revision, {
			...page.draft,
			document: doc,
			seo: { ...emptyPageSeo(), title: "Private SEO", noIndex: true },
			path: "/quokka",
		});
		expect(await repo.get("puck_pages", page.id)).toEqual(publishedSeo);
		expect((await searchWithDb(db, "Secretquokka")).items).toHaveLength(0);
		expect((await searchWithDb(db, "habitat")).items).toHaveLength(1);
		veto = true;
		const refused = await pages.write(page.id, page.revision, page.draft, true);
		expect(refused.publicationError).toBe("Approval required");
		expect(await repo.get("puck_pages", page.id)).toEqual(publishedSeo);
		veto = false;
		page = await pages.write(page.id, refused.revision, refused.draft, true);
		expect(await repo.get("puck_pages", page.id)).toMatchObject({
			title: "Private SEO",
			canonical: "/quokka",
			noIndex: true,
		});
		expect((await searchWithDb(db, "Albatross")).items).toHaveLength(0);
		expect(await getSuggestions(db, "Albatross")).toHaveLength(0);
		expect((await handleSitemapData(db, "puck_pages")).data?.collections).toHaveLength(0);
		page = await pages.write(
			page.id,
			page.revision,
			{ ...page.draft, seo: { ...page.draft.seo!, noIndex: false } },
			true,
		);
		expect((await searchWithDb(db, "Secretquokka")).items[0]).toMatchObject({
			id: page.id,
			url: "/quokka",
		});
		expect(
			(await handleSitemapData(db, "puck_pages")).data?.collections[0]?.entries[0],
		).toMatchObject({ canonical: "/quokka" });
		const restored = await pages.restoreRevision(page.id, page.revision, legacyRevision);
		expect(restored.draft.seo).toEqual(emptyPageSeo());
		expect(restored.draft.path).toBe("/albatross");
		expect(await repo.get("puck_pages", page.id)).toMatchObject({
			title: "Private SEO",
			canonical: "/quokka",
		});
		page = restored;
		await pages.unpublish(page.id, page.revision);
		expect((await searchWithDb(db, "Secretquokka")).items).toHaveLength(0);
	});
	it("publishes global themes independently, fences restores and preserves pages and shared section drafts", async () => {
		const sections = new SiteSections(runtime, { id: userId, role: 50 });
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const page = await pages.write("theme-page", null, draft, true);
		const header = await sections.save("header", null, starterSection("header"));
		const global = starterSection("theme");
		global.theme.background = "#123456";
		const first = await sections.save("theme", null, global);
		expect((await (await request("theme-public")).json()).data).toBeNull();
		veto = true;
		await expect(sections.publish("theme", first.revision!)).rejects.toThrow("Approval required");
		veto = false;
		const live = await sections.publish("theme", first.revision!);
		const old = (await sections.history("theme")).items[0]!.id;
		const newer = structuredClone(global);
		newer.theme.background = "#abcdef";
		const saved = await sections.save("theme", live.revision, newer);
		expect((await (await request("theme-public")).json()).data.background).toBe("#123456");
		const changedTheme = await sections.publish("theme", saved.revision!);
		await expect(sections.restore("theme", saved.revision!, old)).rejects.toMatchObject({
			status: 409,
		});
		const restored = await sections.restore("theme", changedTheme.revision!, old);
		expect(restored.draft.theme.background).toBe("#123456");
		expect((await (await request("theme-public")).json()).data.background).toBe("#abcdef");
		const rollback = await sections.publish("theme", restored.revision!);
		expect((await (await request("theme-public")).json()).data.background).toBe("#123456");
		await sections.publish("theme", rollback.revision!, true);
		expect((await (await request("theme-public")).json()).data).toBeNull();
		expect(await pages.get(page.id)).toEqual(page);
		expect(await sections.get("header")).toEqual(header);
	});
	it("counts only published theme consumers, including inherited shared sections, without using drafts", async () => {
		const sections = new SiteSections(runtime, { id: userId, role: 50 });
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const original = await pages.write("local-theme", null, draft, true);
		const doc = emptyDocument();
		doc.theme.site = true;
		const staged = await pages.write(original.id, original.revision, { ...draft, document: doc });
		expect((await sections.affected(undefined, "theme")).total).toBe(0);
		await pages.write(original.id, staged.revision, staged.draft, true);
		const shared = await pages.write("shared-theme", null, { ...draft, shell: "shared" }, true);
		const header = starterSection("header");
		header.theme.site = true;
		const saved = await sections.save("header", null, header);
		expect((await sections.affected(undefined, "theme")).items.map((x) => x.id)).toEqual([
			original.id,
		]);
		await sections.publish("header", saved.revision!);
		expect((await sections.affected(undefined, "theme")).items.map((x) => x.id)).toEqual(
			[original.id, shared.id].toSorted(),
		);
	});
	it("rejects global theme self-inheritance, blocks and cross-entry restoration", async () => {
		const sections = new SiteSections(runtime, { id: userId, role: 50 });
		const theme = starterSection("theme");
		theme.theme.site = true;
		await expect(sections.save("theme", null, theme)).rejects.toThrow("cannot inherit");
		await expect(sections.save("theme", null, starterSection("header"))).rejects.toThrow(
			"only theme values",
		);
		const saved = await sections.save("theme", null, starterSection("theme"));
		const header = await sections.save("header", null, starterSection("header"));
		await expect(
			sections.restore("theme", saved.revision!, header.revision!),
		).rejects.toMatchObject({ status: 404 });
		const direct = await runtime.handleContentUpdate(SITE_COLLECTION, saved.id!, {
			_rev: saved.revision!,
			data: { document: theme },
			actor: { id: userId, role: 50 },
		});
		expect(direct.success).toBe(false);
	});
	it("keeps shared section drafts private, honors publication policies and restores revisions without publishing", async () => {
		const sections = new SiteSections(runtime, { id: userId, role: 50 });
		expect((await (await request("site-public")).json()).data).toEqual({
			header: null,
			footer: null,
		});
		const original = await sections.save("header", null, starterSection("header"));
		expect((await (await request("site-public")).json()).data.header).toBeNull();
		veto = true;
		await expect(sections.publish("header", original.revision!)).rejects.toThrow(
			"Approval required",
		);
		expect((await sections.get("header")).published).toBeNull();
		veto = false;
		const live = await sections.publish("header", original.revision!);
		const old = (await sections.history("header")).items[0]!.id;
		const changed = starterSection("header");
		changed.data.content = [
			{ type: "Text", props: { id: "new-header", text: "Unpublished header text" } },
		];
		const staged = await sections.save("header", live.revision, changed);
		expect((await (await request("site-public")).json()).data.header).toEqual(live.published);
		const newer = await sections.publish("header", staged.revision!);
		const restored = await sections.restore("header", newer.revision!, old);
		expect(restored.draft).toEqual(live.published);
		expect(restored.published).toEqual(newer.published);
		const rolledBack = await sections.publish("header", restored.revision!);
		expect(rolledBack.published).toEqual(live.published);
		const unpublished = await sections.publish("header", rolledBack.revision!, true);
		expect(unpublished.draft).toEqual(live.published);
		expect((await (await request("site-public")).json()).data.header).toBeNull();
		expect(published).toHaveBeenCalledWith(
			expect.objectContaining({ collection: SITE_COLLECTION }),
		);
	});
	it("stages page shell choices with the page revision and reports only affected published pages", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const sections = new SiteSections(runtime, { id: userId, role: 50 });
		const original = await pages.write("shell-page", null, draft, true);
		const oldRevision = (await pages.history(original.id)).publishedId!;
		const staged = await pages.write(original.id, original.revision, { ...draft, shell: "shared" });
		expect(staged.published?.shell).toBeUndefined();
		expect((await sections.affected()).total).toBe(0);
		const live = await pages.write(original.id, staged.revision, staged.draft, true);
		expect((await sections.affected()).items).toEqual([
			{ id: original.id, title: draft.title, path: "/visual/shell-page" },
		]);
		expect((await (await request("page-public?slug=shell-page")).json()).data.shell).toBe("shared");
		const pageSnapshot = await pages.get(original.id);
		const section = await sections.save("footer", null, starterSection("footer"));
		await sections.publish("footer", section.revision!);
		expect(await pages.get(original.id)).toEqual(pageSnapshot);
		const blankDraft = await pages.write(original.id, live.revision, { ...draft, shell: "blank" });
		expect((await sections.affected()).total).toBe(1);
		const oldClient = await pages.write(original.id, blankDraft.revision, draft);
		expect(oldClient.draft.shell).toBe("blank");
		const blank = await pages.write(original.id, oldClient.revision, oldClient.draft, true);
		expect((await sections.affected()).total).toBe(0);
		const restored = await pages.restoreRevision(original.id, blank.revision, oldRevision);
		expect(restored.draft.shell).toBe("host");
		expect(restored.published?.shell).toBe("blank");
		expect((await (await request("page-public?slug=shell-page")).json()).data.path).toBeUndefined();
	});
	it("rejects shared-section races and cross-section revision restore", async () => {
		const sections = new SiteSections(runtime, { id: userId, role: 50 });
		const first = await sections.save("header", null, starterSection("header"));
		const results = await Promise.allSettled([
			sections.save("header", first.revision, first.draft),
			sections.save("header", first.revision, first.draft),
		]);
		expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
		await expect(sections.publish("header", first.revision!)).rejects.toMatchObject({
			status: 409,
		});
		const footer = await sections.save("footer", null, starterSection("footer"));
		const headerRevision = (await sections.history("header")).items[0]!.id;
		await expect(
			sections.restore("footer", footer.revision!, headerRevision),
		).rejects.toMatchObject({ status: 404 });
	});
	it("protects shared section routes with permissions, CSRF, activation and nested block validation", async () => {
		const input = { kind: "header", revision: null, document: starterSection("header") };
		expect((await request("site-save", undefined, input)).status).toBe(401);
		expect((await request("site-save", 30, input)).status).toBe(403);
		expect((await request("site-save", 40, input, false)).status).toBe(403);
		expect((await request("site-section?kind=unknown", 40)).status).toBe(400);
		const forbidden = emptyDocument("fragment");
		forbidden.data.content = [
			{
				type: "Section",
				props: {
					id: "section",
					content: [
						{ type: "Quote", props: { id: "quote", text: "Quote", attribution: "", citation: "" } },
					],
				},
			},
		] as typeof forbidden.data.content;
		const rejected = await request("site-save", 40, { ...input, document: forbidden });
		expect(rejected.status).toBe(400);
		expect(await rejected.text()).toContain(
			"Shared sections support layout, text, images and links only",
		);
		const saved = await request("site-save", 40, input);
		expect(saved.status).toBe(200);
		const value = (await saved.json()).data;
		const direct = await runtime.handleContentUpdate(SITE_COLLECTION, value.id, {
			data: { title: "header", document: forbidden },
			_rev: value.revision,
			actor: { id: userId, role: 50 },
		});
		expect(direct.success).toBe(false);
		enabled.delete("plugin-puck");
		expect((await request("site-section?kind=header", 40)).status).toBe(404);
		expect((await request("site-public")).status).toBe(404);
	});
	it("keeps identity, history and legacy lookup while staging and publishing address changes", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const original = await pages.write("address", null, draft, true);
		const oldRevision = (await pages.history(original.id)).publishedId!;
		const staged = await pages.write(original.id, original.revision, {
			...draft,
			path: "/visual/renamed",
		});
		expect(staged.id).toBe(original.id);
		expect(staged.slug).toBe("address");
		expect(staged.published).toEqual(original.published);
		expect((await request("page-public?slug=renamed")).status).toBe(404);
		expect((await request("page-public?slug=address")).status).toBe(200);
		expect((await (await request(`page?id=${original.id}`, 40)).json()).data).toEqual(staged);
		// An older client can still save by slug without resetting the staged path.
		const legacy = await pages.write("address", staged.revision, {
			...draft,
			description: "Legacy client",
		});
		expect(legacy.draft.path).toBe("/visual/renamed");
		const live = await pages.write(original.id, legacy.revision, legacy.draft, true);
		for (const slug of ["address", "renamed"])
			expect((await (await request(`page-public?slug=${slug}`)).json()).data.path).toBe(
				"/visual/renamed",
			);
		const newest = await pages.write(
			live.id,
			live.revision,
			{ ...draft, path: "/visual/newest" },
			true,
		);
		for (const slug of ["address", "renamed", "newest"])
			expect((await (await request(`page-public?slug=${slug}`)).json()).data.path).toBe(
				"/visual/newest",
			);
		const restored = await pages.restoreRevision(newest.id, newest.revision, oldRevision);
		expect(restored.draft.path).toBe("/visual/address");
		expect(restored.published).toEqual(newest.published);
		const rolledBack = await pages.write(restored.id, restored.revision, restored.draft, true);
		for (const slug of ["address", "renamed", "newest"])
			expect((await (await request(`page-public?slug=${slug}`)).json()).data.path).toBe(
				"/visual/address",
			);
		expect((await pages.list()).items[0]).toMatchObject({
			id: original.id,
			path: "/visual/address",
		});
		const unpublished = await pages.unpublish(rolledBack.id, rolledBack.revision);
		for (const slug of ["address", "renamed", "newest"])
			expect((await request(`page-public?slug=${slug}`)).status).toBe(404);
		await pages.delete(unpublished.id, unpublished.revision);
		await expect(pages.get(original.id)).rejects.toMatchObject({ status: 404 });
		await expect(pages.write("renamed", null, draft)).rejects.toMatchObject({ status: 409 });
	});
	it("never exposes abandoned draft addresses or a vetoed publication", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const live = await pages.write("veto-address", null, draft, true);
		const abandoned = await pages.write(live.id, live.revision, {
			...draft,
			path: "/visual/abandoned",
		});
		veto = true;
		const rejected = await pages.write(
			live.id,
			abandoned.revision,
			{ ...draft, path: "/visual/rejected" },
			true,
		);
		expect(rejected).toHaveProperty("publicationError");
		expect(rejected.published).toEqual(live.published);
		for (const slug of ["abandoned", "rejected"])
			expect((await request(`page-public?slug=${slug}`)).status).toBe(404);
		veto = false;
		const accepted = await pages.write(
			live.id,
			rejected.revision,
			{ ...draft, path: "/visual/accepted" },
			true,
		);
		for (const slug of ["abandoned", "rejected"])
			expect((await request(`page-public?slug=${slug}`)).status).toBe(404);
		expect(accepted.published?.path).toBe("/visual/accepted");
	});
	it("reserves paths across competing pages, legacy addresses and stale saves", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const a = await pages.write("route-a", null, draft, true);
		const b = await pages.write("route-b", null, draft, true);
		// Initialize the optional field before testing two concurrent address claims.
		const prepared = await pages.write(a.id, a.revision, { ...draft, path: "/visual/route-a" });
		const results = await Promise.allSettled([
			pages.write(a.id, prepared.revision, { ...draft, path: "/visual/shared" }),
			pages.write(b.id, b.revision, { ...draft, path: "/visual/shared" }),
		]);
		expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
		expect(results.find((result) => result.status === "rejected")).toMatchObject({
			reason: { status: 409 },
		});
		await expect(pages.write("route-a", null, draft)).rejects.toMatchObject({ status: 409 });
		const latest = await pages.get(a.id);
		await expect(
			pages.write(a.id, latest.revision, { ...draft, path: "/visual/route-b" }),
		).rejects.toMatchObject({ status: 409 });
		await expect(
			pages.write(a.id, a.revision, { ...draft, path: "/visual/stale-path" }),
		).rejects.toMatchObject({ status: 409 });
		// The stale request did not reserve an address.
		expect((await pages.write("stale-path", null, draft)).slug).toBe("stale-path");
	});
	it.each([
		"/",
		"/about",
		"/_emdash/admin",
		"/search",
		"/pages/test",
		"/posts/test",
		"//example.com",
		"/visual/Test",
		"/visual/test/",
		"/visual/test?q=1",
		"/visual/%74est",
		"/visual/../test",
	])("rejects unavailable or ambiguous address %s", async (path) => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const page = await pages.write("validation", null, draft);
		expect(
			(
				await request("save", 40, {
					id: page.id,
					revision: page.revision,
					draft: { ...draft, path },
				})
			).status,
		).toBe(400);
		expect(await pages.get(page.id)).toEqual(page);
	});
	it("requires identity and preserves API authorization with ID-based operations", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const page = await pages.write("id-api", null, draft);
		expect((await request("page", 40)).status).toBe(400);
		expect((await request(`page?id=${page.id}`)).status).toBe(401);
		expect((await request(`page?id=${page.id}`, 10)).status).toBe(403);
		expect(
			(await request("save", 40, { id: page.id, revision: page.revision, draft }, false)).status,
		).toBe(403);
		expect((await request("save", 40, { id: page.id, revision: null, draft })).status).toBe(400);
		expect(
			(await request("save", 40, { id: page.id, revision: page.revision, draft })).status,
		).toBe(200);
	});
	it("rejects unreserved addresses written directly through EmDash content handlers", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const a = await pages.write("guard-a", null, draft, true);
		const b = await pages.write("guard-b", null, draft, true);
		const prepared = await pages.write(a.id, a.revision, { ...draft, path: "/visual/guard-a" });
		const result = await runtime.handleContentUpdate("puck_pages", a.id, {
			_rev: prepared.revision,
			data: { ...draft, routing: { path: "/visual/guard-b", aliases: [] } },
			actor: { id: userId, role: 50 },
		});
		expect(result.success).toBe(false);
		expect(await pages.get(b.id)).toEqual(b);
		expect(await pages.get(a.id)).toEqual(prepared);
	});
	it("publishes the first explicit path with request-scoped schema caching enabled", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 }, undefined, {
			...LEGACY_ROUTING,
			basePath: "",
		});
		expect(await new SchemaRegistry(db).getField("puck_pages", "routing")).toBeNull();
		const page = await runWithContext({ editMode: false }, () =>
			pages.write("first-root", null, { ...draft, path: "/first-root", shell: "shared" }, true),
		);
		expect(page.published?.path).toBe("/first-root");
		const item = await new ContentRepository(db).findById("puck_pages", page.id);
		expect(item?.data.routing).toEqual({ path: "/first-root", aliases: ["/visual/first-root"] });
		expect(item?.data.site_shell).toBe("shared");
		for (const path of ["/first-root", "/visual/first-root"])
			expect((await (await request(`page-public?path=${path}`)).json()).data.path).toBe(
				"/first-root",
			);
	});
	it("supports root, nested and explicitly owned homepage paths while preserving original IDs and legacy API defaults", async () => {
		const policy = {
			...LEGACY_ROUTING,
			basePath: "",
			allowHomepage: true,
			reservedPatterns: ["^/host-page/?$"],
		};
		const pages = new ContentPages(runtime, { id: userId, role: 50 }, undefined, policy);
		const root = await pages.write("root", null, { ...draft, path: "/root" }, true);
		expect(root.published?.path).toBe("/root");
		expect((await (await request("page-public?slug=root")).json()).data.path).toBe("/root");
		expect((await (await request("page-public?path=/root")).json()).data.path).toBe("/root");
		const staged = await pages.write(root.id, root.revision, {
			...draft,
			path: "/services/design",
		});
		expect(staged.id).toBe(root.id);
		expect((await request("page-public?path=/services/design")).status).toBe(404);
		const nested = await pages.write(root.id, staged.revision, staged.draft, true);
		for (const path of ["/root", "/visual/root", "/services/design"])
			expect((await (await request(`page-public?path=${path}`)).json()).data.path).toBe(
				"/services/design",
			);
		const home = await pages.write(nested.id, nested.revision, { ...draft, path: "/" }, true);
		expect((await (await request("page-public?path=/")).json()).data.path).toBe("/");
		for (const path of ["/host-page", "/posts/hello", "/search", "/assets/image", "/api/private"])
			await expect(pages.write(home.id, home.revision, { ...draft, path })).rejects.toMatchObject({
				status: 400,
			});
		const legacy = await pages.write("old-client", null, draft, true);
		expect(legacy.published?.path).toBeUndefined();
		expect((await request("page-public?path=/old-client")).status).toBe(404);
	});
	it("upgrades legacy snapshots on restore without rewriting history and rejects unsupported snapshots", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const live = await pages.write("legacy-history", null, draft, true);
		const repo = new RevisionRepository(db);
		const legacy = {
			version: 1,
			componentSet: "page",
			data: {
				root: { props: {} },
				content: [{ type: "Hero", props: { id: "hero", title: "Legacy", text: "Keep me" } }],
			},
		};
		const snapshot = await repo.create({
			collection: "puck_pages",
			entryId: live.id,
			authorId: userId,
			data: { ...draft, document: legacy },
		});
		await db
			.updateTable("revisions")
			.set({ created_at: "2026-01-01 12:34:56" })
			.where("id", "=", snapshot.id)
			.execute();
		const history = await pages.history("legacy-history");
		expect(history.items.find((item) => item.id === snapshot.id)?.createdAt).toBe(
			"2026-01-01T12:34:56Z",
		);
		const restored = await pages.restoreRevision("legacy-history", live.revision, snapshot.id);
		expect(restored.draft.document.version).toBe(2);
		expect(restored.draft.document.data.content).toEqual(legacy.data.content);
		expect(restored.published).toEqual(live.published);
		expect((await repo.findById(snapshot.id))?.data.document).toEqual(legacy);
		const invalid = await repo.create({
			collection: "puck_pages",
			entryId: live.id,
			data: { ...draft, document: { ...legacy, version: 999 } },
		});
		expect(
			(
				await request("restore-revision", 40, {
					slug: "legacy-history",
					revision: restored.revision,
					revisionId: invalid.id,
				})
			).status,
		).toBe(400);
		expect(await pages.get("legacy-history")).toEqual(restored);
	});
	it("restores a historical snapshot as a new attributed private draft and fences competing saves", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const live = await pages.write("history", null, draft, true);
		const old = (await pages.history("history")).publishedId!;
		const newer = await pages.write("history", live.revision, {
			...draft,
			description: "New draft",
		});
		const before = await pages.history("history");
		const restored = await pages.restoreRevision("history", newer.revision, old);
		expect(restored.draft).toEqual(live.draft);
		expect(restored.published).toEqual(live.published);
		expect(restored.slug).toBe("history");
		const after = await pages.history("history");
		expect(after.publishedId).toBe(old);
		expect(after.draftId).not.toBe(before.draftId);
		expect(after.draftId).not.toBe(old);
		expect((await new RevisionRepository(db).findById(after.draftId!))?.authorId).toBe(userId);
		expect((await pages.historicalDraft("history", before.draftId!)).draft.description).toBe(
			"New draft",
		);
		const results = await Promise.allSettled([
			pages.restoreRevision("history", restored.revision, old),
			pages.write("history", restored.revision, { ...draft, description: "Competing save" }),
		]);
		expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
		expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: { status: 409 } });
		expect((await pages.get("history")).published).toEqual(live.published);
	});
	it("protects revision reads and restore with ownership, activation, permissions, CSRF and required fences", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const a = await pages.write("first", null, draft, true);
		const b = await pages.write("second", null, { ...draft, title: "Other page" });
		const revisionId = (await pages.history("first")).publishedId!;
		const body = { slug: "first", revision: a.revision, revisionId };
		for (const path of ["history?slug=first", `revision?slug=first&revisionId=${revisionId}`]) {
			expect((await request(path)).status).toBe(401);
			expect((await request(path, 10)).status).toBe(403);
		}
		expect((await request(`revision?slug=second&revisionId=${revisionId}`, 40)).status).toBe(404);
		expect(
			(await request("restore-revision", 40, { ...body, slug: "second", revision: b.revision }))
				.status,
		).toBe(404);
		expect((await request("restore-revision", 40, body, false)).status).toBe(403);
		expect((await request("restore-revision", 10, body)).status).toBe(403);
		expect((await request("restore-revision", 40, { slug: "first", revisionId })).status).toBe(400);
		enabled.delete("plugin-puck");
		expect((await request("history?slug=first", 40)).status).toBe(404);
		expect((await request("restore-revision", 40, body)).status).toBe(404);
		enabled.add("plugin-puck");
		await pages.delete("first", a.revision);
		expect((await request(`revision?slug=first&revisionId=${revisionId}`, 40)).status).toBe(404);
		expect((await request("restore-revision", 40, body)).status).toBe(404);
	});
	it("paginates retained history and protects an old published revision during pruning and restore", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		let value = await pages.write("retention", null, draft, true);
		const liveId = (await pages.history("retention")).publishedId!;
		for (let index = 0; index < 55; index++) {
			value = await pages.write("retention", value.revision, {
				...draft,
				description: `Draft ${index}`,
			});
		}
		await waitForDeferredTasks();
		const repo = new RevisionRepository(db);
		const newest = await repo.findLatest("puck_pages", value.id);
		await repo.pruneQueuedEntry("puck_pages", value.id, newest!.id, 50);
		expect(await repo.countByEntry("puck_pages", value.id)).toBe(51);
		const ids: string[] = [];
		let cursor: string | undefined;
		do {
			const result = await pages.history("retention", cursor);
			ids.push(...result.items.map((item) => item.id));
			cursor = result.nextCursor;
		} while (cursor);
		expect(new Set(ids).size).toBe(51);
		expect(ids).toContain(liveId);
		expect(ids).toContain(newest!.id);
		const restored = await pages.restoreRevision("retention", value.revision, liveId);
		expect(restored.draft).toEqual(draft);
		expect(restored.published).toEqual(draft);
	});
	it("preserves structured drafts and the live revision across invalid embed saves", async () => {
		const document = structuredDocument();
		const response = await request("publish", 40, {
			slug: "structured",
			revision: null,
			draft: { ...draft, document },
		});
		expect(response.status).toBe(200);
		const saved = (await response.json()).data;
		expect(saved.published.document).toEqual(document);
		const embed = document.data.content[3];
		if (embed.type !== "Embed") throw new Error("fixture");
		embed.props.url = "https://evil.example/frame";
		expect(
			(
				await request("save", 40, {
					slug: "structured",
					revision: saved.revision,
					draft: { ...draft, document },
				})
			).status,
		).toBe(400);
		const read = (await (await request("page?slug=structured", 40)).json()).data;
		expect(read.revision).toBe(saved.revision);
		expect(read.published.document).toEqual(saved.published.document);
	});

	it("administration searches saved drafts, filters before pagination and exposes shared dependencies", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const admin = new PageAdministration(runtime, pages, { ...LEGACY_ROUTING });
		const live = await pages.write("directory-live", null, { ...draft, shell: "shared" }, true);
		await pages.write(live.id, live.revision, {
			...live.draft,
			title: "Private Copperfinch",
			document: { ...live.draft.document, theme: { ...live.draft.document.theme, site: true } },
		});
		const trashed = await pages.write("directory-trash", null, draft);
		await pages.delete(trashed.id, trashed.revision);
		const active = await admin.list({ search: "Copperfinch", status: "published" });
		expect(active.items).toHaveLength(1);
		expect(
			(await admin.list({ search: "Native page", status: "published" })).items.map((row) => row.id),
		).toEqual([live.id]);
		expect(active.items[0]).toMatchObject({
			id: live.id,
			title: "Private Copperfinch",
			liveShared: true,
			draftShared: true,
			draftTheme: true,
			liveTheme: false,
		});
		expect((await admin.list({ status: "draft" })).items).toHaveLength(0);
		expect((await admin.list({ status: "trash" })).items.map((row) => row.id)).toEqual([
			trashed.id,
		]);
		for (let i = 0; i < 52; i++)
			await pages.write(`directory-${i}`, null, { ...draft, title: `Batch ${i}` });
		const first = await admin.list({ search: "Batch", status: "draft" });
		expect(first.items).toHaveLength(50);
		expect(first.cursor).toBeTruthy();
		const next = await admin.list({ search: "Batch", status: "draft", cursor: first.cursor });
		expect(next.items).toHaveLength(2);
		expect(new Set([...first.items, ...next.items].map((row) => row.id)).size).toBe(52);
		expect((await request("pages?cursor=not-a-cursor", 50)).status).toBe(400);
	});
	it("duplicates the saved draft privately with fresh nested IDs, preserved SEO and cleared canonical", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const document = emptyDocument();
		document.data.content = [
			{
				type: "Container",
				props: {
					id: "outer",
					content: [{ type: "Heading", props: { id: "inner", level: "h2", text: "Copperfinch" } }],
				},
			},
		];
		const source = await pages.write(
			"duplicate-source",
			null,
			{
				...draft,
				document,
				shell: "shared",
				seo: {
					title: "SEO copy",
					canonical: "https://example.com/source",
					image: { id: "", url: "" },
					noIndex: true,
				},
			},
			true,
		);
		const changed = await pages.write(source.id, source.revision, {
			...source.draft,
			title: "Saved private title",
		});
		const body = {
			id: source.id,
			revision: changed.revision,
			newSlug: "duplicate-copy",
			title: "Independent copy",
		};
		const stale = await request("duplicate", 50, { ...body, revision: source.revision });
		expect(stale.status).toBe(409);
		const response = await request("duplicate", 40, body);
		expect(response.status).toBe(200);
		const copy = (await response.json()).data;
		expect(copy.id).not.toBe(source.id);
		expect(copy.published).toBeNull();
		expect(copy.draft).toMatchObject({
			title: "Independent copy",
			shell: "shared",
			path: "/visual/duplicate-copy",
			seo: { title: "SEO copy", canonical: "", noIndex: true },
		});
		expect(copy.draft.document.data.content[0].props.id).not.toBe("outer");
		expect(copy.draft.document.data.content[0].props.content[0].props.id).not.toBe("inner");
		expect(await pages.get(source.id)).toEqual(changed);
		expect((await request("duplicate", 50, body)).status).toBe(409);
	});
	it("trashes and restores a private draft without losing SEO, snapshots or URL reservations", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const source = await pages.write(
			"restore-page-source",
			null,
			{
				...draft,
				seo: { title: "Kept SEO", canonical: "", image: { id: "", url: "" }, noIndex: true },
			},
			true,
		);
		const staged = await pages.write(source.id, source.revision, {
			...source.draft,
			title: "Private draft retained",
		});
		const revisions = await db
			.selectFrom("revisions")
			.selectAll()
			.where("entry_id", "=", source.id)
			.execute();
		expect((await request("delete", 50, { id: source.id, revision: staged.revision })).status).toBe(
			200,
		);
		const listing = (await (await request("pages?status=trash", 40)).json()).data;
		const row = listing.items.find((item: { id: string }) => item.id === source.id);
		expect(
			(await request("restore-page", 40, { id: source.id, revision: staged.revision })).status,
		).toBe(409);
		const restored = (
			await (await request("restore-page", 40, { id: source.id, revision: row.revision })).json()
		).data;
		expect(restored.published).toBeNull();
		expect(restored.draft).toEqual(staged.draft);
		expect(
			await db.selectFrom("revisions").selectAll().where("entry_id", "=", source.id).execute(),
		).toEqual(revisions);
		expect((await request("page-public?slug=restore-page-source")).status).toBe(404);
		expect(
			(
				await request("purge", 50, {
					id: source.id,
					revision: restored.revision,
					confirmation: source.slug,
				})
			).status,
		).toBe(404);
	});
	it("permanent deletion requires admin, trash, matching revision and slug, while retaining URL tombstones", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const sections = new SiteSections(runtime, { id: userId, role: 50 });
		const header = await sections.save("header", null, starterSection("header"));
		const source = await pages.write(
			"purge-page-source",
			null,
			{ ...draft, shell: "shared" },
			true,
		);
		await pages.delete(source.id, source.revision);
		const item = await new ContentRepository(db).findByIdIncludingTrashed("puck_pages", source.id);
		const admin = new PageAdministration(runtime, pages, LEGACY_ROUTING);
		const row = (await admin.list({ status: "trash" })).items[0]!;
		const body = { id: source.id, revision: row.revision, confirmation: source.slug };
		expect((await request("purge", 40, body)).status).toBe(403);
		expect((await request("purge", 50, body, false)).status).toBe(403);
		expect((await request("purge", 50, { ...body, confirmation: "wrong" })).status).toBe(400);
		expect((await request("purge", 50, { ...body, revision: source.revision })).status).toBe(409);
		expect(
			(
				await runtime.handleContentPermanentDelete("puck_pages", source.id, {
					_rev: source.revision,
				})
			).success,
		).toBe(false);
		expect(
			await new ContentRepository(db).findByIdIncludingTrashed("puck_pages", source.id),
		).toEqual(item);
		expect((await request("purge", 50, body)).status).toBe(200);
		expect(
			await new ContentRepository(db).findByIdIncludingTrashed("puck_pages", source.id),
		).toBeNull();
		expect(
			await db.selectFrom("revisions").selectAll().where("entry_id", "=", source.id).execute(),
		).toHaveLength(0);
		expect(
			await db.selectFrom("_emdash_seo").selectAll().where("content_id", "=", source.id).execute(),
		).toHaveLength(0);
		expect(await pages.mappings.get(source.slug)).toMatchObject({ id: source.id, complete: true });
		expect(await sections.get("header")).toEqual(header);
		await expect(pages.write(source.slug, null, draft)).rejects.toThrow();
		expect((await request("page-public?slug=purge-page-source")).status).toBe(404);
	});
	it("administration endpoints enforce authentication, plugin activation and CSRF", async () => {
		for (const action of ["duplicate", "restore-page", "purge", "setup-shared-pages"]) {
			expect((await request(action, undefined, {})).status).toBe(401);
			expect((await request(action, 30, {})).status).toBe(403);
			expect((await request(action, 50, {}, false)).status).toBe(403);
			expect((await request(action, 50)).status).toBe(405);
		}
		enabled.delete("plugin-puck");
		expect((await request("pages?status=trash", 50)).status).toBe(404);
		expect((await request("purge", 50, {})).status).toBe(404);
	});
	function request(
		path: string,
		role?: number,
		body?: unknown,
		csrf = true,
		method = body === undefined ? "GET" : "POST",
	) {
		const req = new Request(`https://example.com/_emdash/api/plugins/plugin-puck/${path}`, {
			method,
			headers: { "Content-Type": "application/json", ...(csrf ? { "X-EmDash-Request": "1" } : {}) },
			...(body === undefined ? {} : { body: JSON.stringify(body) }),
		});
		const user = role
			? {
					id: userId,
					role,
					email: "test@example.com",
					name: "Test",
					createdAt: new Date().toISOString(),
				}
			: null;
		if (
			path.startsWith("template") ||
			path.startsWith("query-") ||
			["page-public", "site-public", "theme-public", "media", "native-access"].includes(
				path.split("?")[0],
			)
		)
			return dispatchPluginApiRequest({
				runtime,
				pluginId: "plugin-puck",
				path: `/${path.split("?")[0]}`,
				request: req,
				user,
			});
		return handleNativeRequest(runtime, req, user, undefined, nativeExtensions);
	}
	it("keeps full-page previews authenticated, read-only, uncached and activation-aware", async () => {
		const previewDraft = { title: "Private preview", description: "", document: emptyDocument() };
		const saved = (
			await (
				await request("save", 40, { slug: "preview", revision: null, draft: previewDraft })
			).json()
		).data;
		const preview = async (role?: number, id = saved.id, method = "GET", query = "") => {
			const url = new URL(`https://example.com/_emdash/puck-preview/${id}${query}`);
			const headers = new Headers();
			const disableCache = vi.fn();
			const result = await resolveVisualPreview(
				{
					request: new Request(url, { method }),
					url,
					params: { id },
					response: { headers },
					cache: { enabled: true, set: disableCache },
					locals: {
						emdash: runtime,
						user: role
							? {
									id: userId,
									role,
									email: "test@example.com",
									name: "Test",
									createdAt: new Date().toISOString(),
								}
							: null,
					},
				} as unknown as Parameters<typeof resolveVisualPreview>[0],
				nativeExtensions,
			);
			expect(headers.get("Cache-Control")).toContain("no-store");
			expect(headers.get("X-Robots-Tag")).toContain("noindex");
			expect(disableCache).toHaveBeenCalledWith(false);
			return result;
		};
		for (const [role, status] of [
			[undefined, 401],
			[30, 403],
		] as const) {
			const response = (await preview(role)) as Response;
			expect(response.status).toBe(status);
			expect(response.headers.get("Cache-Control")).toContain("no-store");
			expect(await response.text()).not.toContain(previewDraft.title);
		}
		expect(await preview(40)).toMatchObject({
			page: previewDraft,
			sections: { header: null, footer: null },
			theme: null,
			sharedDrafts: false,
		});
		expect(((await preview(40, saved.id, "POST")) as Response).status).toBe(405);
		expect(((await preview(40, saved.id, "GET", "?shared=unknown")) as Response).status).toBe(400);
		expect(((await preview(40, "invalid")) as Response).status).toBe(404);
		expect((await (await request(`page?id=${saved.id}`, 40)).json()).data).toEqual(saved);
		enabled.delete("plugin-puck");
		expect(((await preview(40)) as Response).status).toBe(404);
		enabled.add("plugin-puck");
		await request("delete", 50, { id: saved.id, revision: saved.revision });
		expect(((await preview(40)) as Response).status).toBe(404);
	});
	it("protects the template library with activation, permissions, CSRF, validation and revisions", async () => {
		const id = crypto.randomUUID();
		const value = { id, name: "Library section", ...STARTER_TEMPLATES.features };
		expect((await request("templates")).status).toBe(401);
		expect((await request("templates", 30)).status).toBe(403);
		expect((await request("template-create", 40, value, false)).status).toBe(403);
		expect(
			(await request("template-create", 40, { ...value, document: emptyDocument() })).status,
		).toBe(400);
		expect((await request("template-create", 40, value)).status).toBe(200);
		expect((await request("template-create", 40, value)).status).toBe(409);
		const read = (await (await request(`template?id=${id}`, 40)).json()).data;
		expect(read.document).toEqual(value.document);
		expect(
			(await request("template-rename", 40, { id, revision: read.revision, name: "Updated" }))
				.status,
		).toBe(200);
		expect((await request("template-archive", 40, { id, revision: read.revision })).status).toBe(
			409,
		);
		const current = (await (await request(`template?id=${id}`, 40)).json()).data;
		expect((await request("template-archive", 40, { id, revision: current.revision })).status).toBe(
			200,
		);
		expect((await request(`template?id=${id}`, 40)).status).toBe(404);
		expect((await (await request("templates", 40)).json()).data.items).toEqual([]);
		enabled.delete("plugin-puck");
		expect(
			(await request("template-create", 40, { ...value, id: crypto.randomUUID() })).status,
		).not.toBe(200);
	});
	it("maps editor capabilities and rejects forged extension values at the content boundary", async () => {
		const capabilities = await (await request("capabilities", 40)).json();
		expect(capabilities.data).toMatchObject({
			edit: true,
			create: true,
			publish: true,
			delete: false,
		});
		expect((await request("capabilities", 30)).status).toBe(403);
		const document = nativeDocument();
		Object.assign(document.data.content[0].props, {
			resolved: "Forged title",
			locked: "Forged value",
			reference: { id: "beta", title: "Forged reference" },
		});
		expect(
			(
				await request("save", 30, {
					slug: "extension",
					revision: null,
					draft: { ...draft, document },
				})
			).status,
		).toBe(403);
		const result = await (
			await request("publish", 40, {
				slug: "extension",
				revision: null,
				draft: { ...draft, document },
			})
		).json();
		expect(result.success).toBe(true);
		const live = await (await request("page-public?slug=extension")).json();
		expect(live.data.document.data.content[0].props).toMatchObject({
			resolved: "Resource: Beta resource",
			locked: "Managed by the server",
			reference: { id: "beta", title: "Beta resource" },
		});
		const invalid = structuredClone(document);
		Object.assign(invalid.data.content[0].props, {
			reference: { id: "missing", title: "Missing" },
		});
		expect(
			(
				await request("save", 40, {
					slug: "extension",
					revision: result.data.revision,
					draft: { ...draft, document: invalid },
				})
			).status,
		).toBe(400);
		expect((await (await request("page?slug=extension", 40)).json()).data.revision).toBe(
			result.data.revision,
		);
		// Ordinary EmDash content writes must run the same extension validation hook.
		const direct = await runtime.handleContentUpdate(
			"puck_pages",
			result.data.id,
			{ data: { document: invalid }, _rev: result.data.revision },
			{ id: userId, role: 40 },
		);
		expect(direct.success).toBe(false);
	});
	it("requires authentication, editor permissions, CSRF and POST for mutations", async () => {
		const input = { slug: "native", revision: null, draft };
		expect((await request("save", undefined, input)).status).toBe(401);
		expect((await request("save", 30, input)).status).toBe(403);
		expect((await request("save", 40, input, false)).status).toBe(403);
		expect((await request("save", 40)).status).toBe(405);
		expect((await request("save", 40, input)).status).toBe(200);
	});
	it("publishes through EmDash and reserves trash deletion for administrators", async () => {
		const response = await request("publish", 40, { slug: "native", revision: null, draft });
		expect(response.status).toBe(200);
		const saved = await response.json();
		const publicResponse = await request("page-public?slug=native");
		expect(publicResponse.status).toBe(200);
		expect(await publicResponse.json()).toMatchObject({ success: true, data: draft });
		expect(
			(await request("delete", 40, { slug: "native", revision: saved.data.revision })).status,
		).toBe(403);
		expect(
			(await request("delete", 50, { slug: "native", revision: saved.data.revision })).status,
		).toBe(200);
	});
	it("upgrades legacy API payloads and rejects invalid themes before persistence", async () => {
		const legacy = { version: 1, componentSet: "page", data: { root: { props: {} }, content: [] } };
		const response = await request("save", 40, {
			slug: "legacy",
			revision: null,
			draft: { ...draft, document: legacy },
		});
		expect(response.status).toBe(200);
		const saved = await response.json();
		expect(saved.data.draft.document.version).toBe(2);
		expect(saved.data.draft.document.theme.accent).toBe("#234ac7");
		const invalid = {
			...saved.data.draft.document,
			theme: { ...saved.data.draft.document.theme, accent: "url(https://example.com)" },
		};
		const rejected = await request("publish", 40, {
			slug: "legacy",
			revision: saved.data.revision,
			draft: { ...draft, document: invalid },
		});
		expect(rejected.status).toBe(400);
		expect((await request("page-public?slug=legacy")).status).toBe(404);
		const unchanged = await (await request("page?slug=legacy", 40)).json();
		expect(unchanged.data.revision).toBe(saved.data.revision);
	});
	it("saves and publishes registered sections and refuses invalid appearance without altering storage", async () => {
		const document = emptyDocument();
		document.data.content = [
			{
				type: "Section",
				props: {
					id: "section",
					appearance: { padding: 24, backgroundColor: "surface" },
					content: [
						{
							type: "Heading",
							props: {
								id: "heading",
								text: "Section title",
								level: "h2",
								appearance: { textColor: "#7040a0" },
							},
						},
					],
				},
			},
		];
		const response = await request("publish", 40, {
			slug: "section",
			revision: null,
			draft: { ...draft, document },
		});
		expect(response.status).toBe(200);
		const saved = await response.json();
		expect((await (await request("page-public?slug=section")).json()).data.document).toEqual(
			document,
		);
		const invalid = structuredClone(document);
		Object.assign(invalid.data.content[0].props, { appearance: { padding: -20 } });
		expect(
			(
				await request("save", 40, {
					slug: "section",
					revision: saved.data.revision,
					draft: { ...draft, document: invalid },
				})
			).status,
		).toBe(400);
		expect((await (await request("page?slug=section", 40)).json()).data).toEqual(saved.data);
	});
	it("sanitizes rich text before persistence and preserves the published version during draft edits", async () => {
		const document = semanticDocument();
		const rich = document.data.content.find((node) => node.type === "RichText")!;
		rich.props.html =
			'<p onclick="x()"><strong>Safe</strong><script>bad()</script><a href="javascript:x()">text</a></p>';
		const response = await request("publish", 40, {
			slug: "semantic",
			revision: null,
			draft: { ...draft, document },
		});
		expect(response.status).toBe(200);
		const saved = (await response.json()).data;
		const clean = saved.draft.document.data.content.find(
			(node: { type: string }) => node.type === "RichText",
		).props.html;
		expect(clean).toBe("<p><strong>Safe</strong><a>text</a></p>");
		rich.props.html = "<p>Private draft</p>";
		expect(
			(
				await request("save", 40, {
					slug: "semantic",
					revision: saved.revision,
					draft: { ...draft, document },
				})
			).status,
		).toBe(200);
		expect((await (await request("page-public?slug=semantic")).json()).data.document).toEqual(
			saved.published.document,
		);
		const registry = new SchemaRegistry(db);
		await registry.createCollection({ slug: "articles", label: "Articles" });
		await registry.createField("articles", {
			slug: "visual",
			label: "Visual",
			type: "json",
			widget: "plugin-puck:visual",
		});
		rich.props.html = '<p onmouseover="x()">Field</p>';
		const result = await hooks.runContentBeforeSave(
			{ visual: { ...document, componentSet: "fragment" } },
			"articles",
			true,
		);
		expect(JSON.stringify(result.content.visual)).not.toContain("onmouseover");
	});
	it("persists responsive nested layouts and rejects invalid overrides atomically", async () => {
		const document = layoutDocument();
		const response = await request("publish", 40, {
			slug: "layouts",
			revision: null,
			draft: { ...draft, document },
		});
		expect(response.status).toBe(200);
		const saved = await response.json();
		expect((await (await request("page-public?slug=layouts")).json()).data.document).toEqual(
			document,
		);
		const invalid = structuredClone(document);
		invalid.data.content[0].props.content[0].props.layout.mobile.columns = 99;
		expect(
			(
				await request("save", 40, {
					slug: "layouts",
					revision: saved.data.revision,
					draft: { ...draft, document: invalid },
				})
			).status,
		).toBe(400);
		expect((await (await request("page?slug=layouts", 40)).json()).data).toEqual(saved.data);
	});
	it("rejects hostile documents through the route and through an existing JSON field", async () => {
		const bad = { ...emptyDocument("fragment"), version: 999 };
		expect(
			(
				await request("save", 40, {
					slug: "bad",
					revision: null,
					draft: { ...draft, document: bad },
				})
			).status,
		).toBe(400);
		const registry = new SchemaRegistry(db);
		await registry.createCollection({ slug: "articles", label: "Articles" });
		await registry.createField("articles", {
			slug: "visual",
			label: "Visual",
			type: "json",
			widget: "plugin-puck:visual",
		});
		await expect(hooks.runContentBeforeSave({ visual: bad }, "articles", true)).rejects.toThrow(
			/version/,
		);
		const good = emptyDocument("fragment");
		expect(
			(await hooks.runContentBeforeSave({ visual: good }, "articles", true)).content.visual,
		).toEqual(good);
	});
	it("migration preserves distinct live and draft snapshots, URLs, original records and IDs on retry", async () => {
		const pages = new ContentPages(runtime, { id: userId, role: 50 });
		const live = { ...draft, title: "Live title" };
		const newer = { ...draft, title: "Unpublished title" };
		await pages.legacy.put("test", {
			slug: "test",
			draft: newer,
			published: live,
			createdAt: "2026-01-01T00:00:00.000Z",
			updatedAt: "2026-01-02T00:00:00.000Z",
		});
		const original = await pages.legacy.getVersioned("test");
		veto = true;
		expect((await request("migrate", 50, {})).status).toBe(400);
		expect((await (await request("page-public?slug=test")).json()).data).toEqual(live);
		expect((await request("save", 40, { slug: "test", revision: null, draft })).status).toBe(409);
		veto = false;
		expect((await request("migrate", 50, {})).status).toBe(200);
		const migrated = await pages.get("test");
		expect(migrated).toMatchObject({
			slug: "test",
			draft: newer,
			published: live,
			createdAt: "2026-01-01T00:00:00.000Z",
		});
		expect(migrated.revision).not.toBe(original?.revision);
		expect(await pages.legacy.getVersioned("test")).toEqual(original);
		await pages.migrate();
		expect((await pages.get("test")).id).toBe(migrated.id);
		expect((await (await request("page-public?slug=test")).json()).data).toEqual(live);
	});
	it("saves drafts privately, respects publish vetoes, rejects stale writes and keeps drafts after unpublish", async () => {
		const first = await (
			await request("publish", 40, { slug: "lifecycle", revision: null, draft })
		).json();
		expect(first.success).toBe(true);
		const newer = { ...draft, title: "Changed draft" };
		veto = true;
		const rejected = await (
			await request("publish", 40, {
				slug: "lifecycle",
				revision: first.data.revision,
				draft: newer,
			})
		).json();
		expect(rejected.data.publicationError).toContain("Approval required");
		expect(rejected.data.draft).toEqual(newer);
		expect(rejected.data.published).toEqual(draft);
		expect(rejected.data.revision).not.toBe(first.data.revision);
		for (const action of ["save", "publish", "unpublish", "delete"])
			expect(
				(await request(action, 50, { slug: "lifecycle", revision: first.data.revision, draft }))
					.status,
			).toBe(409);
		veto = false;
		const live = await (
			await request("publish", 40, {
				slug: "lifecycle",
				revision: rejected.data.revision,
				draft: newer,
			})
		).json();
		expect(live.data.published).toEqual(newer);
		await waitForDeferredTasks();
		expect(published).toHaveBeenCalledTimes(2);
		const hidden = await (
			await request("unpublish", 40, { slug: "lifecycle", revision: live.data.revision })
		).json();
		expect(hidden.data.draft).toEqual(newer);
		expect((await request("page-public?slug=lifecycle")).status).toBe(404);
	});
	it("rejects concurrent creation of one URL and disabled-plugin adapters", async () => {
		const responses = await Promise.all([
			request("save", 40, { slug: "race", revision: null, draft }),
			request("save", 40, { slug: "race", revision: null, draft }),
		]);
		expect(responses.map((r) => r.status).toSorted((a, b) => a - b)).toEqual([200, 409]);
		enabled.clear();
		expect((await request("pages", 40)).status).toBe(404);
	});
	it("does not let the legacy dispatcher remain an alternative writer", async () => {
		const response = await dispatchPluginApiRequest({
			runtime,
			pluginId: "plugin-puck",
			path: "/save",
			request: new Request("https://example.com/save", {
				method: "POST",
				headers: { "X-EmDash-Request": "1", "Content-Type": "application/json" },
				body: JSON.stringify({ slug: "legacy-write", revision: null, draft }),
			}),
			user: {
				id: userId,
				role: 50,
				email: "test@example.com",
				name: "Test",
				createdAt: new Date().toISOString(),
			},
		});
		expect(response.status).toBe(409);
	});
	it("resolves selected media through EmDash and rejects unavailable assets", async () => {
		const media = new MediaRepository(db);
		const asset = await media.create({
			filename: "photo.png",
			mimeType: "image/png",
			storageKey: "images/photo.png",
			status: "ready",
		});
		const doc = emptyDocument();
		doc.data.content = [
			{
				type: "Image",
				props: {
					id: "image",
					image: { id: asset.id, url: "https://untrusted.example/photo.png" },
					alt: "Photo",
				},
			},
		];
		const response = await request("publish", 40, {
			slug: "photo",
			revision: null,
			draft: { ...draft, document: doc },
		});
		expect(response.status).toBe(200);
		const saved = await response.json();
		expect(saved.data.published.document.data.content[0].props.image.url).toBe(
			`/_emdash/api/media/asset/${asset.id}/photo.png`,
		);
		const unavailable = await media.create({
			filename: "pending.png",
			mimeType: "image/png",
			storageKey: "pending.png",
			status: "pending",
		});
		doc.data.content[0].props.image.id = unavailable.id;
		expect(
			(
				await request("save", 40, {
					slug: "photo",
					revision: saved.data.revision,
					draft: { ...draft, document: doc },
				})
			).status,
		).toBe(400);
		expect((await (await request("page?slug=photo", 40)).json()).data.revision).toBe(
			saved.data.revision,
		);
	});
	it("publishes testimonial and logo assets through public storage without rewriting saved content", async () => {
		const asset = await new MediaRepository(db).create({
			filename: "logo.png",
			storageKey: "fixtures/logo.png",
			mimeType: "image/png",
			status: "ready",
		});
		const document = marketingDocument({ id: asset.id, url: "/untrusted.png" });
		const response = await request("publish", 40, {
			slug: "marketing",
			revision: null,
			draft: { ...draft, document },
		});
		expect(response.status).toBe(200);
		const saved = (await response.json()).data;
		const publicDoc = await resolvePublicMedia(saved.published.document, {
			db,
			getPublicMediaUrl: (key) => `/public/${key}`,
		});
		for (const index of [1, 2]) {
			const block = publicDoc.data.content[index];
			if (block.type === "Testimonial")
				expect(block.props.image.url).toBe("/public/fixtures/logo.png");
			else if (block.type === "LogoGrid")
				expect(block.props.items[0].image.url).toBe("/public/fixtures/logo.png");
			else throw new Error("fixture");
		}
		const read = (await (await request("page?slug=marketing", 40)).json()).data;
		expect(read.revision).toBe(saved.revision);
		expect(read.published.document).toEqual(saved.published.document);
		await db.updateTable("media").set({ status: "pending" }).where("id", "=", asset.id).execute();
		await expect(resolvePublicMedia(saved.published.document, { db })).rejects.toThrow(/missing/);
	});
	it("publishes all media types using visitor URLs without changing the saved revision", async () => {
		const repo = new MediaRepository(db);
		const refs = {} as Record<
			"image" | "video" | "audio" | "download",
			{ id: string; url: string }
		>;
		for (const [kind, mimeType] of [
			["image", "image/png"],
			["video", "video/mp4"],
			["audio", "audio/wav"],
			["download", "application/pdf"],
		] as const) {
			const asset = await repo.create({
				filename: kind,
				storageKey: `fixtures/${kind}`,
				mimeType,
				status: "ready",
			});
			refs[kind] = { id: asset.id, url: "https://untrusted.example/file" };
		}
		const response = await request("publish", 40, {
			slug: "media",
			revision: null,
			draft: { ...draft, document: mediaDocument(refs) },
		});
		expect(response.status).toBe(200);
		const saved = (await response.json()).data;
		const publicDoc = await resolvePublicMedia(saved.published.document, {
			db,
			getPublicMediaUrl: (key) => `https://cdn.example/${key}`,
		});
		expect(JSON.stringify(publicDoc)).toContain("https://cdn.example/fixtures/video");
		expect(JSON.stringify(publicDoc)).not.toContain("/media/asset/");
		const localDoc = await resolvePublicMedia(saved.published.document, { db: async () => db });
		expect(JSON.stringify(localDoc)).toContain("/_emdash/api/media/file/fixtures/audio");
		expect((await (await request("page?slug=media", 40)).json()).data.revision).toBe(
			saved.revision,
		);
		const forged = mediaDocument({ ...refs, video: refs.image });
		expect(
			(
				await request("save", 40, {
					slug: "media",
					revision: saved.revision,
					draft: { ...draft, document: forged },
				})
			).status,
		).toBe(400);
		expect((await (await request("page?slug=media", 40)).json()).data.revision).toBe(
			saved.revision,
		);
	});
});
