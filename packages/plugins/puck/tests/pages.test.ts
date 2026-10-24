import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { PluginStorageRepository } from "../../../core/src/database/repositories/plugin-storage.js";
import { setupTestDatabase, teardownTestDatabase } from "../../../core/tests/utils/test-db.js";
import { emptyDocument } from "../src/core/document.js";
import { Pages, type VisualPage } from "../src/core/pages.js";

describe("visual page publication using real SQLite", () => {
	let db: Awaited<ReturnType<typeof setupTestDatabase>>;
	let pages: Pages;
	beforeEach(async () => {
		db = await setupTestDatabase();
		pages = new Pages(
			new PluginStorageRepository<VisualPage>(db, "plugin-puck", "pages", ["updatedAt"]),
		);
	});
	afterEach(async () => {
		await teardownTestDatabase(db);
	});
	const draft = (title: string) => ({
		title,
		description: `Description: ${title}`,
		document: emptyDocument(),
	});
	it("keeps draft theme changes private until publication", async () => {
		const first = draft("Theme");
		let page = await pages.write("theme", null, first, true);
		const changed = structuredClone(first);
		changed.document.theme.accent = "#238041";
		page = await pages.write("theme", page.revision, changed);
		expect((await pages.public("theme"))?.document.theme.accent).toBe("#234ac7");
		expect((await pages.get("theme")).draft.document.theme.accent).toBe("#238041");
		await pages.write("theme", page.revision, changed, true);
		expect((await pages.public("theme"))?.document.theme.accent).toBe("#238041");
	});
	it("keeps drafts private, preserves published metadata during edits, and unpublishes immediately", async () => {
		let page = await pages.write("about", null, draft("Private"));
		expect(await pages.public("about")).toBeNull();
		page = await pages.write("about", page.revision, draft("Public"), true);
		page = await pages.write("about", page.revision, draft("Secret revision"));
		expect(await pages.public("about")).toEqual(draft("Public"));
		expect((await pages.get("about")).draft.title).toBe("Secret revision");
		await pages.unpublish("about", page.revision);
		expect(await pages.public("about")).toBeNull();
		expect((await pages.get("about")).draft.title).toBe("Secret revision");
	});
	it("allows exactly one concurrent writer and refuses stale publish, unpublish and delete", async () => {
		const page = await pages.write("about", null, draft("First"), true);
		const results = await Promise.allSettled([
			pages.write("about", page.revision, draft("A")),
			pages.write("about", page.revision, draft("B")),
		]);
		expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
		expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
		await expect(pages.write("about", page.revision, draft("Stale"), true)).rejects.toMatchObject({
			status: 409,
		});
		await expect(pages.unpublish("about", page.revision)).rejects.toMatchObject({ status: 409 });
		await expect(pages.delete("about", page.revision)).rejects.toMatchObject({ status: 409 });
		expect((await pages.public("about"))?.title).toBe("First");
	});
	it("reserves a slug atomically and deletes only the current revision", async () => {
		const page = await pages.write("about", null, draft("First"));
		await expect(pages.write("about", null, draft("Duplicate"))).rejects.toMatchObject({
			status: 409,
		});
		await expect(pages.write("../admin", null, draft("Unsafe"))).rejects.toMatchObject({
			status: 400,
		});
		expect((await pages.list()).items.map((p) => p.slug)).toEqual(["about"]);
		await pages.delete("about", page.revision);
		await expect(pages.get("about")).rejects.toMatchObject({ status: 404 });
		expect(await pages.public("about")).toBeNull();
	});
});
