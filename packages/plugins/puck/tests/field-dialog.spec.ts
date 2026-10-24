import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";

const dialog = (page: Page) => page.getByRole("dialog", { name: "Visual", exact: true });
async function edit(page: Page, previous: string, next: string) {
	await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
	await page.frameLocator("iframe").getByText(previous, { exact: true }).click();
	await dialog(page).getByRole("textbox", { name: "Text", exact: true }).fill(next);
}
async function fixture(page: Page, suffix = "") {
	await page.goto(
		"/_emdash/api/auth/dev-bypass?redirect=" +
			encodeURIComponent(`/_emdash/puck-native-fixture?suite=field-dialog${suffix}`),
	);
	await expect(page.getByRole("heading", { name: "Field dialog verification" })).toBeVisible({
		timeout: 30_000,
	});
}

test("field Cancel and Escape never reach entry autosave; Apply saves and host failures remain visible", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const collection = `dialog_${randomUUID().slice(0, 8)}`;
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/content-types");
	expect(
		(
			await page.request.post("/_emdash/api/schema/collections", {
				headers,
				data: { slug: collection, label: "Dialog acceptance" },
			})
		).ok(),
	).toBe(true);
	expect(
		(
			await page.request.post(`/_emdash/api/schema/collections/${collection}/fields`, {
				headers,
				data: { slug: "visual", label: "Visual", type: "json", widget: "plugin-puck:visual" },
			})
		).ok(),
	).toBe(true);
	const value = emptyDocument("fragment");
	value.data.content = [
		{ type: "Heading", props: { id: "heading", text: "Original field", level: "h2" } },
	];
	const created = await page.request.post(`/_emdash/api/content/${collection}`, {
		headers,
		data: { slug: "dialog-check", data: { visual: value } },
	});
	expect(created.ok()).toBe(true);
	const item = (await created.json()).data.item;
	const endpoint = `/_emdash/api/content/${collection}/${item.id}`;
	const read = async () => (await (await page.request.get(endpoint)).json()).data.item;
	const original = await read();
	await page.goto(`/_emdash/admin/content/${collection}/${item.id}`);
	await expect(page.getByRole("button", { name: "Open visual editor" })).toBeVisible({
		timeout: 30_000,
	});
	const writes: unknown[] = [];
	page.on("request", (request) => {
		if (new URL(request.url()).pathname === endpoint && request.method() === "PUT")
			writes.push(request.postDataJSON());
	});
	await edit(page, "Original field", "Must never autosave");
	// Exceed the host's 2-second debounce while the working copy is still open.
	await page.waitForTimeout(2600);
	expect(writes).toEqual([]);
	expect(await read()).toEqual(original);
	await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Open visual editor" })).toBeFocused();
	await edit(page, "Original field", "Escape must discard");
	await dialog(page).getByRole("textbox", { name: "Text", exact: true }).press("Escape");
	await expect(dialog(page)).toHaveCount(0);
	await page.waitForTimeout(2600);
	expect(writes).toEqual([]);
	expect(await read()).toEqual(original);
	await edit(page, "Original field", "Applied through EmDash");
	await dialog(page).getByRole("button", { name: "Apply changes", exact: true }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect
		.poll(async () => JSON.stringify((await read()).data))
		.toContain("Applied through EmDash");
	expect(writes).toHaveLength(1);
	await page.reload();
	await expect(page.getByText("Applied through EmDash", { exact: true })).toBeVisible();
	const saveRoute = new RegExp(`${endpoint}(?:\\?.*)?$`);
	await page.route(saveRoute, async (route) => {
		if (route.request().method() !== "PUT") return route.continue();
		await route.fulfill({
			status: 400,
			contentType: "application/json",
			body: JSON.stringify({
				success: false,
				error: { code: "VALIDATION_ERROR", message: "Field dialog save rejected for acceptance" },
			}),
		});
	});
	await edit(page, "Applied through EmDash", "Retained after save rejection");
	await dialog(page).getByRole("button", { name: "Apply changes", exact: true }).click();
	await page.getByRole("button", { name: "Save", exact: true }).click();
	await expect(
		page.getByText("Field dialog save rejected for acceptance", { exact: false }).first(),
	).toBeVisible();
	await expect(page.getByText("Retained after save rejection", { exact: true })).toBeVisible();
	expect(JSON.stringify((await read()).data)).toContain("Applied through EmDash");
	await page.unroute(saveRoute);
	await page.getByRole("button", { name: "Save", exact: true }).click();
	await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText("Retained after save rejection", { exact: true })).toBeVisible();
});

test("field no-op Apply emits nothing and canvas Escape discards inline changes", async ({
	page,
}) => {
	await fixture(page);
	await page.getByRole("button", { name: "Open visual editor" }).click();
	await dialog(page).getByRole("button", { name: "Apply changes" }).click();
	await expect(page.getByTestId("field-emissions")).toHaveText("0");
	await page.getByRole("button", { name: "Open visual editor" }).click();
	await dialog(page).getByRole("button", { name: "Templates", exact: true }).click();
	const library = page.getByRole("dialog", { name: "Templates and saved sections", exact: true });
	await expect(library).toBeVisible();
	await library.press("Escape");
	await expect(library).toHaveCount(0);
	await expect(dialog(page)).toBeVisible();
	const heading = page.frameLocator("iframe").locator("h2");
	await heading.click();
	const inline = heading.locator("[contenteditable]");
	await inline.click();
	await expect(inline).toHaveAttribute("contenteditable", "plaintext-only");
	await inline.fill("Cancelled inline change");
	await inline.press("Escape");
	await expect(dialog(page)).toHaveCount(0);
	await expect(page.getByTestId("field-emissions")).toHaveText("0");
	await expect(page.getByTestId("field-value")).toContainText("Original field");
});

for (const action of ["value", "options", "lock"]) {
	test(`field dialog refuses stale Apply after external ${action} changes`, async ({ page }) => {
		await fixture(page);
		await edit(page, "Original field", "Stale working copy");
		await page.evaluate(
			(detail) => window.dispatchEvent(new CustomEvent("field-fixture-update", { detail })),
			action,
		);
		if (action === "lock") {
			await expect(dialog(page).getByRole("button", { name: "Apply changes" })).toHaveCount(0);
			await dialog(page).getByRole("button", { name: "Close visual editor" }).click();
		} else {
			await expect(dialog(page).getByRole("alert")).toContainText("changed outside the dialog");
			await expect(dialog(page).getByRole("button", { name: "Apply changes" })).toBeDisabled();
			await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
		}
		await expect(page.getByTestId("field-emissions")).toHaveText("0");
		await expect(page.getByTestId("field-value")).toContainText(
			action === "value" ? "New external field" : "Original field",
		);
		await page.getByRole("button", { name: "Open visual editor" }).click();
		await expect(
			page
				.frameLocator("iframe")
				.getByText(action === "value" ? "New external field" : "Original field", { exact: true }),
		).toBeVisible();
	});
}

test("invalid profile values stay local and Arabic dialog actions follow RTL", async ({ page }) => {
	await fixture(page, "&rtl=1");
	await page.getByRole("button", { name: "Restrict blocks", exact: true }).click();
	await page.getByRole("button", { name: "Open visual editor" }).click();
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	await expect(dialog(page)).toHaveCSS("direction", "rtl");
	await dialog(page).getByRole("button", { name: "تطبيق التغييرات", exact: true }).click();
	await expect(dialog(page).getByRole("alert")).toContainText("does not allow Heading");
	await expect(page.getByTestId("field-emissions")).toHaveText("0");
	await page.screenshot({
		path: `${process.env.RETENTION_OUTPUT}/field-dialog-rtl.png`,
		fullPage: true,
	});
	await dialog(page).getByRole("button", { name: "إلغاء", exact: true }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(page.getByTestId("field-value")).toContainText("Original field");
});
