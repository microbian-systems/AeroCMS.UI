import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { PluginStorageRepository } from "../../../core/src/database/repositories/plugin-storage.js";
import { setupTestDatabase, teardownTestDatabase } from "../../../core/tests/utils/test-db.js";
import { emptyDocument, parseDocument } from "../src/core/document.js";
import { Templates, type SavedTemplate } from "../src/core/template-storage.js";
import { captureTemplate, insertTemplate, STARTER_TEMPLATES } from "../src/core/templates.js";
import { layoutDocument } from "./layout-fixture.js";
import { nativeDocument, nativeExtensions } from "./native-extension-fixture.js";

describe("independent template copies", () => {
	it("remaps every nested ID, preserves the source, theme and existing content, and handles collisions", () => {
		const source = layoutDocument();
		const snapshot = structuredClone(source);
		const content = captureTemplate(source, "section", "container");
		let counter = 0;
		const target = structuredClone(source);
		target.theme.accent = "#112233";
		const result = insertTemplate(target, content, undefined, () =>
			++counter < 3 ? "container" : `copy-${counter}`,
		);
		expect(result.theme).toEqual(target.theme);
		expect(result.data.content.slice(0, target.data.content.length)).toEqual(
			parseDocument(target).data.content,
		);
		expect(result.data.content).toHaveLength(target.data.content.length + 1);
		expect(JSON.stringify(result.data.content.at(-1))).not.toContain('"id":"container"');
		expect(JSON.stringify(result.data.content.at(-1))).toContain('"id":"copy-');
		expect(source).toEqual(snapshot);
		expect(parseDocument(result)).toEqual(result);
		expect(() => insertTemplate(target, content, undefined, () => "container")).toThrow(
			"unique block IDs",
		);
	});
	it("preserves legacy Hero shape and external reference IDs", () => {
		const legacy = emptyDocument();
		legacy.data.content = [{ type: "Hero", props: { id: "old", title: "Original", text: "Body" } }];
		const copy = insertTemplate(legacy, captureTemplate(legacy, "section", "old"));
		expect(copy.data.content[1]?.props).toEqual({
			id: expect.any(String),
			title: "Original",
			text: "Body",
		});
		const native = nativeDocument();
		const inserted = insertTemplate(
			native,
			captureTemplate(native, "page", undefined, nativeExtensions),
			nativeExtensions,
		);
		expect(inserted.data.content.at(-1)?.props.reference).toEqual(
			native.data.content.at(-1)?.props.reference,
		);
		expect(inserted.data.content.at(-1)?.props.id).not.toBe(native.data.content.at(-1)?.props.id);
	});
	it("checks fragment compatibility and combined document limits atomically", () => {
		const fragment = emptyDocument("fragment");
		expect(() => insertTemplate(fragment, STARTER_TEMPLATES.landing)).toThrow("Page templates");
		const hero = captureTemplate(STARTER_TEMPLATES.landing.document, "section", "starter-hero");
		expect(() => insertTemplate(fragment, hero)).toThrow("Unsupported component: Hero");
		for (const starter of Object.values(STARTER_TEMPLATES))
			expect(
				parseDocument(insertTemplate(emptyDocument(), starter)).data.content.length,
			).toBeGreaterThan(0);
		expect(insertTemplate(fragment, STARTER_TEMPLATES.features).componentSet).toBe("fragment");
		const full = emptyDocument();
		full.data.content = Array.from({ length: 200 }, (_, i) => ({
			type: "Text",
			props: { id: `text-${i}`, text: "Hello" },
		}));
		expect(() => insertTemplate(full, STARTER_TEMPLATES.features)).toThrow("200 components");
		expect(full.data.content).toHaveLength(200);
		expect(() => captureTemplate(emptyDocument(), "page")).toThrow("empty");
		expect(() => captureTemplate(full, "section", "missing")).toThrow("Select a block");
	});
});

describe("saved template storage using real SQLite", () => {
	let db: Awaited<ReturnType<typeof setupTestDatabase>>;
	let templates: Templates;
	beforeEach(async () => {
		db = await setupTestDatabase();
		templates = new Templates(
			new PluginStorageRepository<SavedTemplate>(db, "plugin-puck", "templates", [
				"active",
				"updatedAt",
			]),
		);
	});
	afterEach(async () => {
		await teardownTestDatabase(db);
	});
	it("rejects stale renames and archives without modifying previously inserted copies", async () => {
		const original = await templates.create(randomUUID(), "Original", STARTER_TEMPLATES.features);
		const copy = insertTemplate(emptyDocument(), original);
		const changed = await templates.change(original.id, original.revision, { name: "Renamed" });
		await expect(
			templates.change(original.id, original.revision, { active: false }),
		).rejects.toMatchObject({ code: "CONFLICT" });
		await templates.change(original.id, changed.revision, { active: false });
		expect((await templates.list()).items).toHaveLength(0);
		await expect(templates.get(original.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
		expect(parseDocument(copy)).toEqual(copy);
		await expect(
			templates.create(original.id, "Collision", STARTER_TEMPLATES.features),
		).rejects.toMatchObject({ code: "CONFLICT" });
	});
	it("paginates metadata without returning stored documents", async () => {
		for (let i = 0; i < 22; i++)
			await templates.create(randomUUID(), `Section ${i}`, STARTER_TEMPLATES.cta);
		const first = await templates.list();
		const second = await templates.list(first.cursor);
		expect(first.hasMore).toBe(true);
		expect(first.items).toHaveLength(20);
		expect(second.items).toHaveLength(2);
		expect(new Set([...first.items, ...second.items].map((x) => x.id)).size).toBe(22);
		expect(first.items[0]).not.toHaveProperty("document");
	});
});
