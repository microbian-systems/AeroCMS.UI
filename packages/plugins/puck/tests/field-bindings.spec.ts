import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";

test("entry bindings preserve fallback values, cancel edits and use native publication", async ({
	page,
	browser,
}) => {
	test.setTimeout(150_000);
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
	const slug = `field-binding-${randomUUID().slice(0, 8)}`;
	const visual = emptyDocument("fragment");
	visual.data.content = [
		{ type: "Heading", props: { id: "bound-heading", text: "Authored fallback", level: "h2" } },
	];
	visual.data.content.push({
		type: "Button",
		props: {
			id: "bound-link",
			label: "Bound link",
			href: "/fallback",
			bindings: { href: "excerpt" },
		},
	});
	visual.data.content.push({
		type: "Image",
		props: {
			id: "bound-image",
			image: { id: "", url: "" },
			alt: "Bound image",
			bindings: { image: "featured_image" },
		},
	});
	const mediaResponse = await page.request.get("/_emdash/api/media?mimeType=image%2F&limit=1");
	expect(mediaResponse.ok()).toBe(true);
	const media = (await mediaResponse.json()).data.items[0];
	expect(media?.id).toBeTruthy();
	const response = await page.request.post("/_emdash/api/content/posts", {
		headers,
		data: {
			slug,
			data: {
				title: "Published entry title",
				excerpt: "/published-target",
				featured_image: { id: media.id, src: media.url, alt: "Entry cover" },
				visual,
			},
		},
	});
	expect(response.ok(), await response.text()).toBe(true);
	const item = (await response.json()).data.item;
	const endpoint = `/_emdash/api/content/posts/${item.id}`;
	await page.goto(`/_emdash/admin/content/posts/${item.id}`);
	await expect(page.getByRole("button", { name: "Open visual editor" })).toBeVisible({
		timeout: 30_000,
	});
	const dialog = page.getByRole("dialog", { name: "Visual", exact: true });
	async function bind() {
		await page.getByRole("button", { name: "Open visual editor" }).click();
		await page.frameLocator("iframe").getByText("Authored fallback", { exact: true }).click();
		await dialog
			.getByRole("combobox", { name: "Text", exact: true })
			.selectOption({ label: "Title" });
		await expect(
			page.frameLocator("iframe").getByText("Published entry title", { exact: true }),
		).toBeVisible();
		await expect
			.poll(async () =>
				page
					.frameLocator("iframe")
					.locator('img[alt="Bound image"]')
					.evaluate((image: HTMLImageElement) => image.naturalWidth),
			)
			.toBeGreaterThan(0);
	}
	await bind();
	await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
	await page.waitForTimeout(2600);
	expect(
		(await (await page.request.get(endpoint)).json()).data.item.data.visual.data.content[0].props
			.bindings,
	).toBeUndefined();
	await bind();
	await dialog.getByRole("button", { name: "Apply changes" }).click();
	await expect
		.poll(
			async () =>
				(await (await page.request.get(endpoint)).json()).data.item.data.visual.data.content[0]
					.props.bindings?.text,
		)
		.toBe("title");
	let saved = (await (await page.request.get(endpoint)).json()).data.item.data;
	expect(saved.visual.data.content[0].props.text).toBe("Authored fallback");
	expect((await page.request.post(`${endpoint}/publish`, { headers, data: {} })).ok()).toBe(true);
	const guest = await browser.newContext();
	const publicPage = await guest.newPage();
	try {
		await publicPage.goto(`http://localhost:4321/posts/${slug}`);
		await expect(
			publicPage.getByRole("heading", { level: 2, name: "Published entry title", exact: true }),
		).toBeVisible();
		await expect(publicPage.getByRole("link", { name: "Bound link", exact: true })).toHaveAttribute(
			"href",
			"/published-target",
		);
		await expect(publicPage.getByRole("img", { name: "Bound image", exact: true })).toBeVisible();
		await expect
			.poll(async () =>
				publicPage
					.getByRole("img", { name: "Bound image", exact: true })
					.evaluate((image: HTMLImageElement) => image.naturalWidth),
			)
			.toBeGreaterThan(0);
		expect(
			(
				await page.request.put(endpoint, {
					headers,
					data: { data: { ...saved, title: "Private bound title", excerpt: "/private-target" } },
				})
			).ok(),
		).toBe(true);
		await publicPage.reload();
		await expect(
			publicPage.getByRole("heading", { level: 2, name: "Published entry title", exact: true }),
		).toBeVisible();
		await expect(publicPage.getByRole("link", { name: "Bound link", exact: true })).toHaveAttribute(
			"href",
			"/published-target",
		);
		await page.reload();
		await expect(
			page.getByRole("button", { name: "Preview saved entry", exact: true }),
		).toBeVisible({ timeout: 30_000 });
		const popup = page.waitForEvent("popup");
		await page.getByRole("button", { name: "Preview saved entry", exact: true }).click();
		const preview = await popup;
		await expect(
			preview.getByRole("heading", { level: 2, name: "Private bound title", exact: true }),
		).toBeVisible();
		await expect(preview.getByRole("link", { name: "Bound link", exact: true })).toHaveAttribute(
			"href",
			"/private-target",
		);
		await page.getByRole("button", { name: "Open visual editor" }).click();
		await page.frameLocator("iframe").getByText("Private bound title", { exact: true }).click();
		await expect(dialog.getByRole("textbox", { name: /^Text(?: Read-only)?$/ })).toHaveAttribute(
			"readonly",
			"",
		);
		await dialog
			.getByRole("combobox", { name: "Text", exact: true })
			.selectOption({ label: "Use authored value" });
		await expect(
			page.frameLocator("iframe").getByText("Authored fallback", { exact: true }),
		).toBeVisible();
		await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
		saved = (await (await page.request.get(endpoint)).json()).data.item.data;
		expect(saved.visual.data.content[0].props.bindings.text).toBe("title");
		expect((await page.request.post(`${endpoint}/publish`, { headers, data: {} })).ok()).toBe(true);
		await publicPage.reload();
		await expect(
			publicPage.getByRole("heading", { level: 2, name: "Private bound title", exact: true }),
		).toBeVisible();
		if (process.env.RETENTION_OUTPUT)
			writeFileSync(
				`${process.env.RETENTION_OUTPUT}/field-binding-entry.json`,
				JSON.stringify({ id: item.id, slug }),
			);
	} finally {
		await guest.close();
	}
});

test("binding controls localize in Arabic and retain native keyboard selection", async ({
	page,
}) => {
	await page.goto(
		"/_emdash/api/auth/dev-bypass?redirect=" +
			encodeURIComponent("/_emdash/puck-native-fixture?suite=field-dialog&bindings=1&rtl=1"),
	);
	await page.getByRole("button", { name: "Open visual editor" }).click();
	await page.frameLocator("iframe").getByText("Original field", { exact: true }).click();
	await expect(
		page.getByText("ربط حقول الإدخال", { exact: true }).filter({ visible: true }),
	).toBeVisible();
	const select = page.getByRole("combobox", { name: "Text", exact: true });
	await select.focus();
	await select.selectOption({ label: "Entry title" });
	await expect(
		page.frameLocator("iframe").getByText("Bound entry title", { exact: true }),
	).toBeVisible();
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	if (process.env.RETENTION_OUTPUT)
		await page.screenshot({
			path: `${process.env.RETENTION_OUTPUT}/bindings-rtl.png`,
			fullPage: true,
		});
	await page.getByRole("button", { name: "إلغاء", exact: true }).click();
	await expect(page.getByTestId("field-emissions")).toHaveText("0");
});
