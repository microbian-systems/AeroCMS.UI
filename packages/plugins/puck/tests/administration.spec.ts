import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";

test("site administration searches, duplicates, trashes and restores without changing the original", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	const slug = `admin-${randomUUID()}`;
	const copySlug = `copy-${randomUUID()}`;
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await expect(page.getByRole("heading", { name: "Visual Pages", exact: true })).toBeVisible({
		timeout: 30000,
	});
	const document = emptyDocument();
	document.data.content = [
		{
			type: "Heading",
			props: { id: "original-heading", level: "h2", text: "Copperfinch administration" },
		},
	];
	const saved = await page.request.post(api + "publish", {
		headers,
		data: {
			slug,
			revision: null,
			draft: {
				title: slug,
				description: "Administration acceptance",
				document,
				shell: "shared",
				seo: { title: "Preserved SEO", canonical: "", image: { id: "", url: "" }, noIndex: false },
			},
		},
	});
	expect(saved.ok()).toBeTruthy();
	const source = (await saved.json()).data;
	const list = async (search: string, status = "all") => {
		await page.getByRole("textbox", { name: "Search pages", exact: true }).fill(search);
		await page.getByRole("combobox", { name: "Page status", exact: true }).selectOption(status);
		await page.getByRole("button", { name: "Apply filters", exact: true }).click();
	};
	try {
		await page.reload();
		await list(slug, "published");
		let row = page
			.getByRole("row")
			.filter({ has: page.getByRole("button", { name: slug, exact: true }) });
		await expect(row).toContainText("Header and footer");
		await row.getByRole("button", { name: "Duplicate", exact: true }).click();
		let dialog = page.getByRole("dialog");
		await dialog.getByLabel("Copy title", { exact: true }).fill("Copperfinch copy");
		await dialog.getByLabel("Copy slug", { exact: true }).fill(copySlug);
		await dialog.getByRole("button", { name: "Duplicate", exact: true }).click();
		await expect(dialog).not.toBeVisible();
		await list(copySlug, "draft");
		row = page.getByRole("row").filter({ hasText: copySlug });
		await expect(row).toContainText("Copperfinch copy");
		const copied = (await (await page.request.get(api + "page?slug=" + copySlug)).json()).data;
		expect(copied.published).toBeNull();
		expect(copied.draft.seo.title).toBe("Preserved SEO");
		expect(copied.draft.seo.canonical).toBe("");
		expect(copied.draft.document.data.content[0].props.id).not.toBe("original-heading");
		await row.getByRole("button", { name: "Move to trash", exact: true }).click();
		await page
			.getByRole("dialog")
			.getByRole("button", { name: "Move to trash", exact: true })
			.click();
		await expect(page.getByRole("dialog")).not.toBeVisible();
		await list(copySlug, "trash");
		row = page.getByRole("row").filter({ hasText: copySlug });
		await row.getByRole("button", { name: "Delete permanently", exact: true }).click();
		dialog = page.getByRole("dialog");
		await expect(
			dialog.getByRole("button", { name: "Delete permanently", exact: true }),
		).toBeDisabled();
		await dialog.getByLabel(/Type the page slug to confirm/).fill(copySlug);
		await expect(
			dialog.getByRole("button", { name: "Delete permanently", exact: true }),
		).toBeEnabled();
		await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
		await row.getByRole("button", { name: "Restore draft", exact: true }).click();
		await page
			.getByRole("dialog")
			.getByRole("button", { name: "Restore draft", exact: true })
			.click();
		await expect(page.getByRole("dialog")).not.toBeVisible();
		await list(copySlug, "draft");
		await expect(page.getByRole("button", { name: "Copperfinch copy", exact: true })).toBeVisible();
		const restored = (await (await page.request.get(api + "page?slug=" + copySlug)).json()).data;
		expect(restored.published).toBeNull();
		expect(restored.draft).toEqual(copied.draft);
		expect((await (await page.request.get(api + "page?id=" + source.id)).json()).data).toEqual(
			source,
		);
	} finally {
		for (const name of [slug, copySlug]) {
			const response = await page.request.get(api + "page?slug=" + name);
			if (response.ok()) {
				const item = (await response.json()).data;
				await page.request.post(api + "delete", {
					headers,
					data: { id: item.id, revision: item.revision },
				});
			}
		}
	}
});
