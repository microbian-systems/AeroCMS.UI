import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };
const admin = "/_emdash/admin/plugins/plugin-puck/pages";
async function open(page: Page, slug: string) {
	const entry = page.getByRole("button", { name: slug, exact: true });
	await expect(async () => {
		if (await entry.isVisible()) return;
		const more = page.getByRole("button", { name: "More pages", exact: true });
		if (await more.isVisible()) await more.click();
		await expect(entry).toBeVisible({ timeout: 500 });
	}).toPass({ timeout: 20_000 });
	await entry.click();
	await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toBeVisible();
}
async function saved(page: Page, slug: string) {
	return (await (await page.request.get(`${api}page?slug=${slug}`)).json()).data;
}
async function seed(page: Page) {
	const slug = `puck-recovery-${randomUUID()}`;
	await page.goto(`/_emdash/api/auth/dev-bypass?redirect=${admin}`);
	await expect(page.getByRole("button", { name: "New visual page", exact: true })).toBeVisible({
		timeout: 30_000,
	});
	const document = emptyDocument();
	document.data.content = [
		{ type: "Hero", props: { id: "legacy", title: "Recovery legacy", text: "Keep original" } },
	];
	expect(
		(
			await page.request.post(`${api}publish`, {
				headers,
				data: { slug, revision: null, draft: { title: slug, description: "Original", document } },
			})
		).status(),
	).toBe(200);
	await page.reload();
	await open(page, slug);
	return slug;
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
test.beforeEach(({ page }) => {
	page.setDefaultTimeout(15_000);
});

test("offline recovery survives reload, exports, and saves without publishing or changing a legacy page", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const slug = await seed(page);
	try {
		const before = await saved(page, slug);
		// Opening an existing page must not create a draft after the debounce window.
		await page.waitForTimeout(3000);
		expect((await saved(page, slug)).revision).toBe(before.revision);
		await page.route("**/plugin-puck/save", (route) => route.abort());
		await page
			.getByRole("textbox", { name: "SEO description", exact: true })
			.fill("Recovered offline description");
		await expect(page.getByText(/Autosave paused/)).toBeVisible();
		expect((await saved(page, slug)).revision).toBe(before.revision);
		page.once("dialog", (dialog) => dialog.accept());
		await page.reload();
		const panel = page.getByRole("complementary", { name: "Recoverable drafts" });
		await expect(panel).toContainText(slug);
		const download = page.waitForEvent("download");
		await panel.getByRole("button", { name: "Export draft", exact: true }).click();
		expect((await download).suggestedFilename()).toBe(`${slug}-draft.json`);
		await panel.getByRole("button", { name: "Restore draft", exact: true }).click();
		await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toHaveValue(
			"Recovered offline description",
		);
		await expect(page.getByText(/Recovered edits loaded/)).toBeVisible();
		await page.unroute("**/plugin-puck/save");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		const after = await saved(page, slug);
		expect(after.published).toEqual(before.published);
		expect(after.draft.description).toBe("Recovered offline description");
		expect(after.draft.document).toEqual(before.draft.document);
		await page.reload();
		await expect(panel).toHaveCount(0);
		await open(page, slug);
		await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toHaveValue(
			"Recovered offline description",
		);
	} finally {
		await cleanup(page, slug);
	}
});

test("a competing revision requires explicit resolution and retains both drafts for export", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const slug = await seed(page);
	try {
		const before = await saved(page, slug);
		await page.request.post(`${api}save`, {
			headers,
			data: {
				slug,
				revision: before.revision,
				draft: { ...before.draft, description: "Other editor" },
			},
		});
		await page
			.getByRole("textbox", { name: "SEO description", exact: true })
			.fill("My conflicting edit");
		await expect(page.getByText(/The saved page changed or is unavailable/)).toBeVisible();
		await expect(page.getByRole("button", { name: "Save draft", exact: true })).toBeDisabled();
		expect((await saved(page, slug)).draft.description).toBe("Other editor");
		page.once("dialog", (dialog) => dialog.accept());
		await page.reload();
		await page.getByRole("button", { name: "Restore draft", exact: true }).click();
		await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toHaveValue(
			"My conflicting edit",
		);
		await expect(page.getByText(/The saved page changed or is unavailable/)).toBeVisible();
		const download = page.waitForEvent("download");
		await page.getByRole("button", { name: "Export latest saved draft", exact: true }).click();
		await (await download).saveAs(test.info().outputPath("competing-draft.json"));
		page.once("dialog", (dialog) => dialog.accept());
		await page
			.getByRole("button", { name: "Use my draft on latest revision", exact: true })
			.click();
		await expect(page.getByRole("button", { name: "Save draft", exact: true })).toBeEnabled();
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		const after = await saved(page, slug);
		expect(after.draft.description).toBe("My conflicting edit");
		expect(after.published).toEqual(before.published);
	} finally {
		await cleanup(page, slug);
	}
});

test("publish waits for autosave, uses its revision and includes edits made during the slow save", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const slug = await seed(page);
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	try {
		let autosaveRevision: string | undefined;
		let publishes = 0;
		await page.route("**/plugin-puck/save", async (route) => {
			await gate;
			const response = await route.fetch();
			autosaveRevision = (await response.json()).data.revision;
			await route.fulfill({ response });
		});
		page.on("request", (request) => {
			if (request.url().endsWith("/plugin-puck/publish")) {
				publishes++;
				expect(request.postDataJSON().revision).toBe(autosaveRevision);
			}
		});
		await page
			.getByRole("textbox", { name: "SEO description", exact: true })
			.fill("First autosave");
		await expect(page.getByText("Autosaving draft…", { exact: true })).toBeVisible();
		await page
			.getByRole("textbox", { name: "SEO description", exact: true })
			.fill("Later edit to publish");
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		expect(publishes).toBe(0);
		release();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		expect(publishes).toBe(1);
		const after = await saved(page, slug);
		expect(after.published.description).toBe("Later edit to publish");
		expect(after.draft.description).toBe("Later edit to publish");
	} finally {
		release();
		await cleanup(page, slug);
	}
});

test("new untitled drafts recover locally and storage failure still permits export and server saving", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000);
	await context.addCookies([
		{ name: "emdash-locale", value: "ar", domain: "localhost", path: "/_emdash" },
	]);
	await page.goto(`/_emdash/api/auth/dev-bypass?redirect=${admin}`);
	await page.getByRole("button", { name: "New visual page", exact: true }).click();
	await page.getByRole("textbox", { name: "Title", exact: true }).fill("No URL yet");
	page.once("dialog", (dialog) => dialog.accept());
	await page.reload();
	await page.getByRole("button", { name: "Restore draft", exact: true }).click();
	await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("No URL yet");
	await page.evaluate(() => {
		Storage.prototype.setItem = () => {
			throw new DOMException("Quota", "QuotaExceededError");
		};
	});
	await page.getByRole("textbox", { name: "SEO description", exact: true }).fill("Still in memory");
	await expect(page.getByText(/Browser recovery storage is unavailable/)).toBeVisible();
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	await page.screenshot({ path: test.info().outputPath("recovery-arabic.png"), fullPage: true });
	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Export draft", exact: true }).click();
	await (await download).saveAs(test.info().outputPath("unsaved-draft.json"));
	const slug = `puck-recovery-${randomUUID()}`;
	try {
		await page.getByRole("textbox", { name: "Slug", exact: true }).fill(slug);
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		expect((await saved(page, slug)).draft.description).toBe("Still in memory");
	} finally {
		await cleanup(page, slug);
	}
});

test("a failed pending autosave cancels queued publishing and preserves the current edit", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const slug = await seed(page);
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	try {
		const before = await saved(page, slug);
		let publishes = 0;
		page.on("request", (request) => {
			if (request.url().endsWith("/plugin-puck/publish")) publishes++;
		});
		await page.route("**/plugin-puck/save", async (route) => {
			await gate;
			await route.abort();
		});
		await page
			.getByRole("textbox", { name: "SEO description", exact: true })
			.fill("Keep after uncertain save");
		await expect(page.getByText("Autosaving draft…", { exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		release();
		await expect(page.getByText(/Autosave paused/)).toBeVisible();
		await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeEnabled();
		expect(publishes).toBe(0);
		expect((await saved(page, slug)).published).toEqual(before.published);
		await expect(page.getByRole("textbox", { name: "SEO description", exact: true })).toHaveValue(
			"Keep after uncertain save",
		);
	} finally {
		release();
		await cleanup(page, slug);
	}
});

test("a new page can recover from a URL collision by choosing another slug", async ({ page }) => {
	test.setTimeout(90_000);
	const occupied = await seed(page);
	const alternative = `puck-recovery-${randomUUID()}`;
	try {
		const original = await saved(page, occupied);
		await page.getByRole("button", { name: "Back to pages", exact: true }).click();
		await page.getByRole("button", { name: "New visual page", exact: true }).click();
		await page.getByRole("textbox", { name: "Title", exact: true }).fill("A separate page");
		await page.getByRole("textbox", { name: "Slug", exact: true }).fill(occupied);
		await expect(page.getByText(/The saved page changed or is unavailable/)).toBeVisible();
		await page.getByRole("textbox", { name: "Slug", exact: true }).fill(alternative);
		await expect(page.getByRole("button", { name: "Save draft", exact: true })).toBeEnabled();
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		expect((await saved(page, alternative)).draft.title).toBe("A separate page");
		expect(await saved(page, occupied)).toEqual(original);
	} finally {
		await cleanup(page, occupied);
		await cleanup(page, alternative);
	}
});
