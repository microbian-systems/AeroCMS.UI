import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";
import { exportField, importField } from "../src/core/field-transfer.js";

test("adopts a restricted field, previews imports, preserves bindings and queries published entries", async ({
	page,
	browser,
}) => {
	test.setTimeout(180_000);
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin");
	const schema = "/_emdash/api/schema/collections/posts/fields";
	if ((await page.request.get(`${schema}/visual`)).status() === 404)
		expect(
			(
				await page.request.post(schema, {
					headers,
					data: { slug: "visual", label: "Visual", type: "json", widget: "plugin-puck:visual" },
				})
			).ok(),
		).toBe(true);
	await page.goto("/_emdash/admin/content-types/posts");
	await page.getByRole("button", { name: "Edit Visual field", exact: true }).click();
	await page.getByRole("button", { name: "Article starter profile", exact: true }).click();
	await expect(
		page.getByRole("checkbox", { name: "Published content", exact: true }),
	).toBeChecked();
	await expect(
		page.getByRole("checkbox", { name: "Allow Appearance overrides", exact: true }),
	).not.toBeChecked();
	await page.getByRole("button", { name: "Update Field", exact: true }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	const suffix = randomUUID().slice(0, 8);
	const articleTitle = `Published query ${suffix}`;
	const source = await page.request.post("/_emdash/api/content/posts", {
		headers,
		data: {
			slug: `query-source-${suffix}`,
			data: { title: articleTitle, excerpt: "Public summary" },
		},
	});
	expect(source.ok(), await source.text()).toBe(true);
	const sourceId = (await source.json()).data.item.id;
	const sourceEndpoint = `/_emdash/api/content/posts/${sourceId}`;
	expect((await page.request.post(`${sourceEndpoint}/publish`, { headers, data: {} })).ok()).toBe(
		true,
	);
	const baseline = emptyDocument("fragment");
	baseline.data.content = [
		{ type: "Heading", props: { id: "original", text: "Original retained", level: "h2" } },
	];
	const slug = `query-host-${suffix}`;
	const host = await page.request.post("/_emdash/api/content/posts", {
		headers,
		data: { slug, data: { title: "Query host", visual: baseline } },
	});
	expect(host.ok(), await host.text()).toBe(true);
	const id = (await host.json()).data.item.id;
	const endpoint = `/_emdash/api/content/posts/${id}`;
	await page.goto(`/_emdash/admin/content/posts/${id}`);
	const imported = emptyDocument("fragment");
	imported.theme.site = true;
	imported.data.content = [
		{
			type: "Heading",
			props: { id: "bound", text: "Authored fallback", level: "h2", bindings: { text: "title" } },
		},
		{
			type: "ContentList",
			props: {
				id: "query",
				source: "posts",
				limit: 3,
				order: "newest",
				title: "Latest articles",
				emptyText: "Nothing published yet",
				layout: "grid",
			},
		},
	];
	async function stage() {
		await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
		await page.getByRole("button", { name: "Import field JSON", exact: true }).click();
		await page
			.getByRole("textbox", { name: "Field JSON", exact: true })
			.fill(exportField(imported));
		await page.getByRole("button", { name: "Preview import", exact: true }).click();
		await expect(
			page
				.locator('[aria-label="Imported field preview"]')
				.getByRole("link", { name: articleTitle, exact: true }),
		).toBeVisible();
		await page.getByRole("button", { name: "Use imported document", exact: true }).click();
		await expect(
			page.frameLocator("iframe").getByRole("button", { name: "Query host", exact: true }),
		).toBeVisible();
	}
	await stage();
	await page.getByRole("button", { name: "Cancel", exact: true }).click();
	await page.waitForTimeout(2600);
	expect((await (await page.request.get(endpoint)).json()).data.item.data.visual).toEqual(baseline);
	await stage();
	await page.frameLocator("iframe").getByText("Latest articles", { exact: true }).click();
	await expect(
		page.getByRole("combobox", { name: "Published-content source", exact: true }),
	).toBeVisible();
	await page.getByRole("spinbutton", { name: "Maximum entries", exact: true }).fill("2");
	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Export field JSON", exact: true }).click();
	const file = await download;
	const exported = importField(readFileSync((await file.path())!, "utf8"), "fragment");
	expect(exported.data.content[0]!.props).toMatchObject({
		text: "Authored fallback",
		bindings: { text: "title" },
	});
	expect(exported.data.content[1]!.props.limit).toBe(2);
	expect(JSON.stringify(exported)).not.toContain(articleTitle);
	await page.getByRole("button", { name: "Apply changes", exact: true }).click();
	await expect(page.locator("#field-visual .puck-content-list li")).toHaveCount(2);
	await expect
		.poll(
			async () =>
				(await (await page.request.get(endpoint)).json()).data.item.data.visual.data.content[1]
					?.props.limit,
		)
		.toBe(2);
	expect((await page.request.post(`${endpoint}/publish`, { headers, data: {} })).ok()).toBe(true);
	const guest = await browser.newContext();
	try {
		const publicPage = await guest.newPage();
		const publicResponse = await publicPage.goto(`http://localhost:4321/posts/${slug}`);
		expect(publicResponse?.headers()["cache-control"]).toContain("no-store");
		const list = publicPage.locator(".puck-content-list");
		await expect(list.getByRole("link", { name: articleTitle, exact: true })).toBeVisible();
		await expect(list.locator("li")).toHaveCount(2);
		expect(
			(
				await page.request.put(sourceEndpoint, {
					headers,
					data: { data: { title: "Private query change", excerpt: "Private summary" } },
				})
			).ok(),
		).toBe(true);
		await publicPage.reload();
		await expect(list.getByText("Private query change", { exact: true })).toHaveCount(0);
		await expect(list.getByRole("link", { name: articleTitle, exact: true })).toBeVisible();
		expect((await page.request.post(`${sourceEndpoint}/publish`, { headers, data: {} })).ok()).toBe(
			true,
		);
		await publicPage.reload();
		await expect(
			list.getByRole("link", { name: "Private query change", exact: true }),
		).toBeVisible();
		expect(
			(await page.request.post(`${sourceEndpoint}/unpublish`, { headers, data: {} })).ok(),
		).toBe(true);
		await publicPage.reload();
		await expect(list.getByText("Private query change", { exact: true })).toHaveCount(0);
		if (process.env.RETENTION_OUTPUT)
			writeFileSync(
				`${process.env.RETENTION_OUTPUT}/adoption-entry.json`,
				JSON.stringify({ id, slug }),
			);
	} finally {
		await guest.close();
	}
});

test("invalid and read-only imports cannot escape the dialog, with Arabic controls", async ({
	page,
}) => {
	await page.goto(
		"/_emdash/api/auth/dev-bypass?redirect=" +
			encodeURIComponent("/_emdash/puck-native-fixture?suite=field-dialog&rtl=1"),
	);
	await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
	await page.getByRole("button", { name: "استيراد JSON", exact: true }).click();
	await page
		.getByRole("textbox", { name: "Field JSON", exact: true })
		.fill('{"document":"invalid"}');
	await page.getByRole("button", { name: "معاينة الاستيراد", exact: true }).click();
	await expect(page.getByRole("alert")).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Use imported document", exact: true }),
	).toHaveCount(0);
	await page.getByRole("button", { name: "إلغاء", exact: true }).click();
	await expect(page.getByTestId("field-emissions")).toHaveText("0");
	await page.evaluate(() =>
		window.dispatchEvent(new CustomEvent("field-fixture-update", { detail: "lock" })),
	);
	await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
	await expect(page.getByRole("button", { name: "استيراد JSON", exact: true })).toBeDisabled();
	await expect(page.getByRole("button", { name: "تصدير JSON", exact: true })).toBeEnabled();
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	if (process.env.RETENTION_OUTPUT)
		await page.screenshot({
			path: `${process.env.RETENTION_OUTPUT}/adoption-rtl.png`,
			fullPage: true,
		});
});
