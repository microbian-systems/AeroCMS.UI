import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";

test("entry preview controls follow Arabic labels and direction", async ({ page }) => {
	await page.goto(
		"/_emdash/api/auth/dev-bypass?redirect=" +
			encodeURIComponent("/_emdash/puck-native-fixture?suite=field-dialog&rtl=1"),
	);
	await expect(
		page.getByRole("button", { name: "معاينة الإدخال المحفوظ", exact: true }),
	).toBeVisible({ timeout: 30_000 });
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	await page.getByRole("button", { name: "معاينة الإدخال المحفوظ", exact: true }).focus();
	if (process.env.RETENTION_OUTPUT)
		await page.screenshot({
			path: `${process.env.RETENTION_OUTPUT}/field-preview-rtl.png`,
			fullPage: true,
		});
});

test("saved fragments preview in the real post template and publish through the entry", async ({
	page,
	browser,
}) => {
	test.setTimeout(150_000);
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin");
	const schema = "/_emdash/api/schema/collections/posts/fields";
	if ((await page.request.get(`${schema}/visual`)).status() === 404) {
		const result = await page.request.post(schema, {
			headers,
			data: { slug: "visual", label: "Visual", type: "json", widget: "plugin-puck:visual" },
		});
		expect(result.ok(), await result.text()).toBe(true);
	}
	const slug = `context-preview-${randomUUID().slice(0, 8)}`;
	const visual = emptyDocument("fragment");
	visual.data.content = [
		{ type: "Heading", props: { id: "heading", text: "Published fragment", level: "h2" } },
	];
	const created = await page.request.post("/_emdash/api/content/posts", {
		headers,
		data: { slug, data: { title: "Field preview article", visual } },
	});
	expect(created.ok(), await created.text()).toBe(true);
	const item = (await created.json()).data.item;
	const endpoint = `/_emdash/api/content/posts/${item.id}`;
	const publicPath = `/posts/${slug}`;
	const guest = await browser.newContext();
	const publicPage = await guest.newPage();
	try {
		const draftPublic = await publicPage.goto(`http://localhost:4321${publicPath}`);
		expect(draftPublic?.status()).toBe(404);
		expect(
			(
				await guest.request.post(`http://localhost:4321${endpoint}/preview-url`, {
					headers,
					data: {},
				})
			).ok(),
		).toBe(false);
		expect((await page.request.post(`${endpoint}/publish`, { headers, data: {} })).ok()).toBe(true);
		await publicPage.goto(`http://localhost:4321${publicPath}`);
		await expect(
			publicPage.getByRole("heading", { name: "Published fragment", exact: true }),
		).toBeVisible();
		visual.data.content[0]!.props.text = "Saved private fragment";
		expect(
			(
				await page.request.put(endpoint, {
					headers,
					data: { data: { title: "Field preview article", visual } },
				})
			).ok(),
		).toBe(true);
		await page.goto(`/_emdash/admin/content/posts/${item.id}`);
		await expect(
			page.getByRole("button", { name: "Preview saved entry", exact: true }),
		).toBeVisible({ timeout: 30_000 });
		const writes: string[] = [];
		page.on("request", (request) => {
			if (new URL(request.url()).pathname === endpoint && request.method() === "PUT")
				writes.push(request.url());
		});
		await page.getByRole("button", { name: "Open visual editor" }).click();
		await page.frameLocator("iframe").getByText("Saved private fragment", { exact: true }).click();
		await page
			.getByRole("dialog", { name: "Visual", exact: true })
			.getByRole("textbox", { name: "Text", exact: true })
			.fill("Cancelled fragment must stay private");
		await page.getByRole("button", { name: "Cancel", exact: true }).click();
		const popupPromise = page.waitForEvent("popup");
		await page.getByRole("button", { name: "Preview saved entry", exact: true }).click();
		const preview = await popupPromise;
		await expect(
			preview.getByRole("heading", { name: "Saved private fragment", exact: true }),
		).toBeVisible({ timeout: 30_000 });
		await expect(
			preview.getByRole("heading", { name: "Field preview article", level: 1, exact: true }),
		).toBeVisible();
		await expect(preview.getByText("Cancelled fragment must stay private")).toHaveCount(0);
		await expect(preview.locator("main")).toHaveCount(1);
		await expect(preview.getByRole("banner")).toHaveCount(1);
		await expect(preview.getByRole("contentinfo")).toHaveCount(1);
		const previewResponse = await page.request.get(preview.url());
		expect(previewResponse.headers()["cache-control"]).toContain("no-store");
		expect(previewResponse.headers()["x-robots-tag"]).toContain("noindex");
		expect(previewResponse.headers()["referrer-policy"]).toBe("no-referrer");
		await page.waitForTimeout(2600);
		expect(writes).toEqual([]);
		await publicPage.reload();
		await expect(
			publicPage.getByRole("heading", { name: "Published fragment", exact: true }),
		).toBeVisible();
		await expect(publicPage.getByText("Saved private fragment")).toHaveCount(0);
		const invalid = new URL(preview.url());
		invalid.searchParams.set("_preview", "invalid");
		await publicPage.goto(invalid.href);
		await expect(publicPage.getByText("Saved private fragment")).toHaveCount(0);
		await page.getByRole("button", { name: "Open visual editor" }).click();
		await page.frameLocator("iframe").getByText("Saved private fragment", { exact: true }).click();
		await page
			.getByRole("dialog", { name: "Visual", exact: true })
			.getByRole("textbox", { name: "Text", exact: true })
			.fill("Applied contextual fragment");
		await page.getByRole("button", { name: "Apply changes", exact: true }).click();
		await expect
			.poll(async () =>
				JSON.stringify((await (await page.request.get(endpoint)).json()).data.item.data),
			)
			.toContain("Applied contextual fragment");
		await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
		await preview.reload();
		await expect(
			preview.getByRole("heading", { name: "Applied contextual fragment", exact: true }),
		).toBeVisible();
		expect((await page.request.post(`${endpoint}/publish`, { headers, data: {} })).ok()).toBe(true);
		await publicPage.goto(`http://localhost:4321${publicPath}`);
		await expect(
			publicPage.getByRole("heading", { name: "Applied contextual fragment", exact: true }),
		).toBeVisible();
		await page.route(`**${endpoint}/preview-url`, (route) =>
			route.fulfill({
				status: 403,
				contentType: "application/json",
				body: JSON.stringify({ success: false, error: { message: "Preview access denied" } }),
			}),
		);
		await page.getByRole("button", { name: "Preview saved entry", exact: true }).click();
		await expect(
			page.getByRole("alert").filter({ hasText: "Preview access denied" }),
		).toBeVisible();
		await expect(page.getByRole("link", { name: "Open saved preview" })).toHaveCount(0);
		if (process.env.RETENTION_OUTPUT)
			writeFileSync(
				`${process.env.RETENTION_OUTPUT}/field-preview-entry.json`,
				JSON.stringify({ id: item.id, slug, publicPath }),
			);
	} finally {
		await guest.close();
	}
});
