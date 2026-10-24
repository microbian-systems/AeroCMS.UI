import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };
const admin = "/_emdash/admin/plugins/plugin-puck/pages";
async function saved(page: Page, slug: string) {
	return (await (await page.request.get(`${api}page?slug=${slug}`)).json()).data;
}
async function seed(page: Page) {
	const slug = `puck-history-${randomUUID()}`;
	await page.goto(`/_emdash/api/auth/dev-bypass?redirect=${admin}`);
	await expect(page.getByRole("button", { name: "New visual page", exact: true })).toBeVisible({
		timeout: 30_000,
	});
	const document = emptyDocument();
	document.data.content = [
		{ type: "Hero", props: { id: "legacy", title: "History legacy", text: "Keep original" } },
	];
	expect(
		(
			await page.request.post(`${api}publish`, {
				headers,
				data: {
					slug,
					revision: null,
					draft: { title: slug, description: "Original history", document },
				},
			})
		).status(),
	).toBe(200);
	const live = await saved(page, slug);
	const history = (await (await page.request.get(`${api}history?slug=${slug}`)).json()).data;
	await page.request.post(`${api}save`, {
		headers,
		data: { slug, revision: live.revision, draft: { ...live.draft, description: "Newer history" } },
	});
	await page.reload();
	const entry = page.getByRole("button", { name: slug, exact: true });
	await expect(async () => {
		if (await entry.isVisible()) return;
		const more = page.getByRole("button", { name: "More pages", exact: true });
		if (await more.isVisible()) await more.click();
		await expect(entry).toBeVisible({ timeout: 500 });
	}).toPass({ timeout: 20_000 });
	await entry.click();
	await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toHaveValue(
		"Newer history",
	);
	return { slug, live, revisionId: history.publishedId as string };
}
async function cleanup(page: Page, slug: string) {
	await page.unrouteAll({ behavior: "ignoreErrors" });
	const value = await saved(page, slug);
	if (value)
		expect(
			(
				await page.request.post(`${api}delete`, {
					headers,
					data: { slug, revision: value.revision },
				})
			).status(),
		).toBe(200);
}
async function selectOriginal(page: Page, revisionId: string) {
	await page.getByRole("button", { name: "Revision history", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Revision history" });
	await dialog.getByRole("button", { name: new RegExp(revisionId.slice(-6)) }).click();
	await expect(dialog.getByRole("region", { name: "Selected revision" })).toContainText(
		"Original history",
	);
	return dialog;
}
test.beforeEach(({ page }) => {
	page.setDefaultTimeout(15_000);
});

test("history inspects and exports, cancellation is read-only, restoration survives reload without changing live HTML or URL", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const { slug, live, revisionId } = await seed(page);
	try {
		const before = await saved(page, slug);
		const publicBefore = await (await page.request.get(`/visual/${slug}`)).text();
		const dialog = await selectOriginal(page, revisionId);
		await expect(dialog).toContainText("Published revision");
		await expect(dialog).toContainText("Current draft");
		await dialog.getByText("Inspect saved content", { exact: true }).click();
		await expect(dialog.locator("pre")).toContainText("History legacy");
		const download = page.waitForEvent("download");
		await dialog.getByRole("button", { name: "Export revision" }).click();
		expect((await download).suggestedFilename()).toBe(`${slug}-draft.json`);
		await dialog.getByRole("button", { name: "Restore to draft" }).click();
		await dialog.getByRole("button", { name: "Cancel restore" }).click();
		expect((await saved(page, slug)).revision).toBe(before.revision);
		await dialog.getByRole("button", { name: "Restore to draft" }).click();
		await dialog.getByRole("button", { name: "Confirm restore" }).click();
		await expect(dialog).toHaveCount(0);
		await expect(
			page.getByText("Revision restored to draft. Review it before publishing.", { exact: true }),
		).toBeVisible();
		await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toHaveValue(
			"Original history",
		);
		const after = await saved(page, slug);
		expect(after.draft).toEqual(live.draft);
		expect(after.published).toEqual(live.published);
		expect(after.revision).not.toBe(before.revision);
		const publicAfter = await (await page.request.get(`/visual/${slug}`)).text();
		const main = (html: string) => html.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0];
		expect(main(publicAfter)).toBeTruthy();
		expect(main(publicAfter)).toBe(main(publicBefore));
		await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
		await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toHaveValue(
			"Original history",
		);
		await expect(
			page.frameLocator("iframe").getByText("History legacy", { exact: true }),
		).toBeVisible();
	} finally {
		await cleanup(page, slug);
	}
});

test("history cannot race unsaved edits or pending autosave and rejects a concurrent writer in Arabic", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000);
	await context.addCookies([
		{ name: "emdash-locale", value: "ar", domain: "localhost", path: "/_emdash" },
	]);
	const { slug, revisionId } = await seed(page);
	try {
		await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
		let release!: () => void;
		const gate = new Promise<void>((r) => {
			release = r;
		});
		await page.route("**/plugin-puck/save", async (route) => {
			await gate;
			await route.continue();
		});
		await page
			.getByRole("textbox", { name: "SEO description", exact: true })
			.fill("Saved before history");
		await expect(
			page.getByRole("button", { name: "Revision history", exact: true }),
		).toBeDisabled();
		await expect(page.getByText("Autosaving draft…", { exact: true })).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Revision history", exact: true }),
		).toBeDisabled();
		release();
		await expect(page.getByRole("button", { name: "Revision history", exact: true })).toBeEnabled();
		const dialog = await selectOriginal(page, revisionId);
		const before = await saved(page, slug);
		expect(before.draft.description).toBe("Saved before history");
		expect(
			(
				await page.request.post(`${api}save`, {
					headers,
					data: {
						slug,
						revision: before.revision,
						draft: { ...before.draft, description: "Other editor" },
					},
				})
			).status(),
		).toBe(200);
		const newer = await saved(page, slug);
		await dialog.getByRole("button", { name: "Restore to draft" }).click();
		await dialog.getByRole("button", { name: "Confirm restore" }).click();
		await expect(dialog.getByRole("alert")).toContainText("Close history and reload");
		expect((await saved(page, slug)).revision).toBe(newer.revision);
		await page.screenshot({ path: `${test.info().outputDir}/revision-history-rtl.png` });
		await dialog.getByRole("button", { name: "Close history" }).click();
		await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
		await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toHaveValue(
			"Other editor",
		);
	} finally {
		await cleanup(page, slug);
	}
});

test("failed restore keeps both saved snapshots and allows a deliberate retry", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const { slug, revisionId } = await seed(page);
	try {
		const before = await saved(page, slug);
		const dialog = await selectOriginal(page, revisionId);
		await page.route("**/plugin-puck/restore-revision", (route) => route.abort());
		await dialog.getByRole("button", { name: "Restore to draft" }).click();
		await dialog.getByRole("button", { name: "Confirm restore" }).click();
		await expect(dialog.getByRole("alert")).toBeVisible();
		expect(await saved(page, slug)).toEqual(before);
		await page.unroute("**/plugin-puck/restore-revision");
		await dialog.getByRole("button", { name: "Restore to draft" }).click();
		await dialog.getByRole("button", { name: "Confirm restore" }).click();
		await expect(dialog).toHaveCount(0);
		expect((await saved(page, slug)).published).toEqual(before.published);
	} finally {
		await cleanup(page, slug);
	}
});
