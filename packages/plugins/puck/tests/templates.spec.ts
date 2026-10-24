import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };

test("templates and saved sections copy independently through native history, drafts and publication", async ({
	page,
	browser,
}) => {
	test.setTimeout(150_000);
	page.setDefaultTimeout(10_000);
	const slug = `puck-template-${randomUUID()}`;
	const sectionName = `Section ${randomUUID()}`;
	const pageName = `Page ${randomUUID()}`;
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await expect(page.getByRole("button", { name: "New visual page", exact: true })).toBeVisible({
		timeout: 30_000,
	});
	const document = emptyDocument();
	document.theme.accent = "#112233";
	document.data.content = [
		{
			type: "Hero",
			props: { id: "legacy", title: "Keep this legacy hero", text: "Original content" },
		},
	];
	expect(
		(
			await page.request.post(`${api}publish`, {
				headers,
				data: {
					slug,
					revision: null,
					draft: { title: slug, description: "Template acceptance", document },
				},
			})
		).status(),
	).toBe(200);
	const anonymous = await browser.newContext();
	try {
		await page.reload();
		const entry = page.getByRole("button", { name: slug, exact: true });
		await expect(async () => {
			if (await entry.isVisible()) return;
			const more = page.getByRole("button", { name: "More pages", exact: true });
			if (await more.isVisible()) await more.click();
			await expect(entry).toBeVisible({ timeout: 500 });
		}).toPass({ timeout: 20_000 });
		await entry.click();
		await page.getByRole("button", { name: "Expand editor", exact: true }).click();
		const frame = page.frameLocator("iframe").first();
		const library = page.getByRole("dialog", { name: "Templates and saved sections", exact: true });
		await page.getByRole("button", { name: "Templates", exact: true }).click();
		await library.getByRole("button", { name: "Landing page", exact: true }).click();
		await expect(frame.locator(".puck-hero")).toHaveCount(2);
		await page.getByRole("button", { name: "undo", exact: true }).click();
		await expect(frame.locator(".puck-hero")).toHaveCount(1);
		await expect(frame.locator(".puck-cta")).toHaveCount(0);
		await page.getByRole("button", { name: "redo", exact: true }).click();
		await expect(frame.locator(".puck-cta")).toHaveCount(1);
		await frame.locator(".puck-cta").click();
		await page.getByRole("button", { name: "Templates", exact: true }).click();
		await library.getByRole("textbox", { name: "Template name", exact: true }).fill(sectionName);
		await library.getByRole("button", { name: "Save selected section", exact: true }).click();
		const section = library.getByRole("listitem").filter({ hasText: sectionName });
		await expect(section).toBeVisible();
		await library.getByRole("textbox", { name: "Template name", exact: true }).fill(pageName);
		await library.getByRole("button", { name: "Save page template", exact: true }).click();
		await expect(library.getByRole("listitem").filter({ hasText: pageName })).toBeVisible();
		await section.getByRole("button", { name: "Insert copy", exact: true }).click();
		await expect(frame.locator(".puck-cta")).toHaveCount(2);
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
		await expect(frame.locator(".puck-cta")).toHaveCount(2);
		const live = await anonymous.newPage();
		await live.goto(`/visual/${slug}`);
		await expect(live.locator(".puck-hero")).toHaveCount(1);
		await expect(live.locator(".puck-cta")).toHaveCount(0);
		await page.getByRole("button", { name: "Templates", exact: true }).click();
		await library
			.getByRole("listitem")
			.filter({ hasText: pageName })
			.getByRole("button", { name: "Insert copy", exact: true })
			.click();
		await expect(frame.locator(".puck-hero")).toHaveCount(4);
		await page.getByRole("button", { name: "undo", exact: true }).click();
		await expect(frame.locator(".puck-hero")).toHaveCount(2);
		await page.getByRole("button", { name: "Templates", exact: true }).click();
		await section.getByRole("button", { name: "Manage", exact: true }).click();
		await library
			.getByRole("textbox", { name: "Rename template", exact: true })
			.fill(`${sectionName} renamed`);
		await library.getByRole("button", { name: "Save name", exact: true }).click();
		await expect(section).toContainText("renamed");
		await section.getByRole("button", { name: "Manage", exact: true }).click();
		await library.getByRole("button", { name: "Archive template", exact: true }).click();
		await expect(section).toHaveCount(0);
		await library.getByRole("button", { name: "Close library", exact: true }).click();
		await expect(frame.locator(".puck-cta")).toHaveCount(2);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		await live.reload();
		await expect(live.locator(".puck-cta")).toHaveCount(2);
		const saved = (await (await page.request.get(`${api}page?slug=${slug}`)).json()).data;
		expect(saved.published.document.theme).toEqual(document.theme);
		expect(saved.published.document.data.content[0]).toEqual(document.data.content[0]);
		expect(saved.slug).toBe(slug);
		expect(saved.published.title).toBe(slug);
	} finally {
		await anonymous.close();
		const list = (await (await page.request.get(`${api}templates`, { headers })).json()).data;
		for (const item of list.items.filter(
			(candidate: { name: string }) =>
				candidate.name === pageName || candidate.name.startsWith(sectionName),
		)) {
			const saved = (
				await (await page.request.get(`${api}template?id=${item.id}`, { headers })).json()
			).data;
			expect(
				(
					await page.request.post(`${api}template-archive`, {
						headers,
						data: { id: item.id, revision: saved.revision },
					})
				).status(),
			).toBe(200);
		}
		const saved = (await (await page.request.get(`${api}page?slug=${slug}`)).json()).data;
		expect(
			(
				await page.request.post(`${api}delete`, {
					headers,
					data: { slug, revision: saved.revision },
				})
			).status(),
		).toBe(200);
	}
});

test("template dialog respects native Arabic direction and keyboard dismissal", async ({
	page,
}) => {
	await page.goto(
		"/_emdash/api/auth/dev-bypass?redirect=" +
			encodeURIComponent("/_emdash/puck-native-fixture?suite=acceptance"),
	);
	await page.getByRole("button", { name: "Activate Arabic labels", exact: true }).click();
	await page.getByRole("button", { name: "Templates", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Templates and saved sections", exact: true });
	await expect(dialog).toBeVisible();
	expect(await dialog.evaluate((el) => getComputedStyle(el).direction)).toBe("rtl");
	await expect(dialog.getByRole("button", { name: "Close library", exact: true })).toBeEnabled();
	await dialog.press("Escape");
	await expect(dialog).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Templates", exact: true })).toBeFocused();
});

test("templates respect locked editors and native block copy permissions", async ({ page }) => {
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/puck-native-fixture");
	await page.getByRole("navigation").getByText("Outline", { exact: true }).click();
	await page
		.locator("button")
		.filter({ hasText: /^Native extension probe$/ })
		.click();
	await page.getByRole("button", { name: "Templates", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Templates and saved sections", exact: true });
	await dialog.getByRole("textbox", { name: "Template name", exact: true }).fill("Forbidden copy");
	await dialog.getByRole("button", { name: "Save selected section", exact: true }).click();
	await expect(dialog.getByRole("alert")).toContainText("cannot be copied");
	await dialog.getByRole("button", { name: "Close library", exact: true }).click();
	await page.getByRole("button", { name: "Lock editor", exact: true }).click();
	await expect(page.getByRole("button", { name: "Templates", exact: true })).toHaveCount(0);
});
