import { randomUUID } from "node:crypto";

import { setupI18n } from "@lingui/core";
import { expect, test } from "@playwright/test";

import { blockLabels } from "../src/admin/block-labels.js";
import { emptyDocument } from "../src/core/document.js";
import { fieldBlocks } from "../src/core/field-profile.js";

test("native field settings constrain editing and preserve rejected drafts", async ({ page }) => {
	test.setTimeout(120_000);
	const collection = `profile_${randomUUID().slice(0, 8)}`;
	const schema = `/_emdash/api/schema/collections/${collection}`;
	const labels: Record<string, string> = blockLabels(
		setupI18n({ locale: "en", messages: { en: {} } }),
	);
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/content-types");
	expect(
		(
			await page.request.post("/_emdash/api/schema/collections", {
				headers,
				data: { slug: collection, label: "Profile acceptance" },
			})
		).ok(),
	).toBe(true);
	expect(
		(
			await page.request.post(`${schema}/fields`, {
				headers,
				data: {
					slug: "visual",
					label: "Visual",
					type: "json",
					required: true,
					options: { preservedOption: "keep" },
				},
			})
		).ok(),
	).toBe(true);
	await page.goto(`/_emdash/admin/content-types/${collection}`);
	await page.getByRole("button", { name: "Edit Visual field", exact: true }).click();
	await page.getByRole("combobox", { name: "Field editor", exact: true }).click();
	await page.getByRole("option", { name: "Puck visual editor", exact: true }).click();
	await page.getByRole("checkbox", { name: "Use an editing profile", exact: true }).check();
	for (const name of fieldBlocks("fragment")) {
		if (!["Heading", "Container"].includes(name))
			await page.getByRole("checkbox", { name: labels[name] ?? name, exact: true }).uncheck();
	}
	await page.getByRole("checkbox", { name: "Allow Appearance overrides", exact: true }).uncheck();
	await page.getByRole("checkbox", { name: "Allow Layout overrides", exact: true }).uncheck();
	await page
		.getByRole("checkbox", { name: "New field values use the published global theme", exact: true })
		.check();
	await page.getByRole("button", { name: "Update Field", exact: true }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	const stored = (await (await page.request.get(`${schema}/fields/visual`)).json()).data.item;
	expect(stored.options).toMatchObject({
		preservedOption: "keep",
		puckProfile: { allowAppearance: false, allowLayout: false, defaultTheme: "site" },
	});
	expect(stored.options.puckProfile.allowedBlocks.toSorted()).toEqual(["Container", "Heading"]);
	await page.goto(`/_emdash/admin/content/${collection}/new`);
	await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Visual", exact: true });
	await expect(
		dialog.getByRole("button", { name: "Refresh menus and global theme", exact: true }),
	).toBeVisible();
	await expect(dialog.getByRole("button", { name: "Heading", exact: true })).toBeVisible();
	await expect(dialog.getByRole("button", { name: "Hero", exact: true })).toHaveCount(0);
	await expect(dialog.getByRole("button", { name: "Text", exact: true })).toHaveCount(0);
	await page.getByRole("button", { name: "Cancel", exact: true }).click();
	const document = emptyDocument("fragment");
	document.data.content = [
		{ type: "Heading", props: { id: "heading", text: "Field profile acceptance", level: "h2" } },
	];
	const created = await page.request.post(`/_emdash/api/content/${collection}`, {
		headers,
		data: { slug: "field-profile", data: { visual: document } },
	});
	expect(created.ok()).toBe(true);
	const item = (await created.json()).data.item;
	await page.goto(`/_emdash/admin/content/${collection}/${item.id}`);
	await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
	await page.frameLocator("iframe").getByText("Field profile acceptance", { exact: true }).click();
	await expect(dialog.getByText("Appearance", { exact: true })).toHaveCount(0);
	await page.getByRole("textbox", { name: "Text", exact: true }).fill("Saved through EmDash");
	await page.getByRole("button", { name: "Apply changes", exact: true }).click();
	await page.getByRole("button", { name: "Save", exact: true }).click();
	await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
	await expect(page.getByText("Saved through EmDash", { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText("Saved through EmDash", { exact: true })).toBeVisible();
	await page.screenshot({
		path: `${process.env.RETENTION_OUTPUT}/field-profile-entry.png`,
		fullPage: true,
	});
});
