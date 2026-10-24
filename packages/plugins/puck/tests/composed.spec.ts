import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { composedDocument } from "./composed-fixture.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };

test("Hero, Card and CTA retain legacy rendering, native edits, drafts and responsive publication", async ({
	page,
	browser,
}) => {
	test.setTimeout(150_000);
	const slug = `puck-composed-${randomUUID()}`;
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await expect(page.getByRole("button", { name: "New visual page", exact: true })).toBeVisible({
		timeout: 30_000,
	});
	const upload = await page.request.post("/_emdash/api/media", {
		headers,
		multipart: {
			file: {
				name: "puck-media-landscape.png",
				mimeType: "image/png",
				buffer: await readFile(
					new URL("./fixtures/media/puck-media-landscape.png", import.meta.url),
				),
			},
		},
	});
	expect(upload.ok()).toBe(true);
	const { data: media } = await upload.json();
	const document = composedDocument({ id: media.item.id, url: media.item.url });
	const published = await page.request.post(`${api}publish`, {
		headers,
		data: {
			slug,
			revision: null,
			draft: { title: slug, description: "Composed block acceptance", document },
		},
	});
	expect(published.status()).toBe(200);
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
		const frame = page.frameLocator("iframe");
		await expect
			.poll(() =>
				frame
					.locator(".puck-cta-inline .puck-composed-copy")
					.last()
					.evaluate((el) => el.clientWidth),
			)
			.toBeGreaterThan(200);
		await frame.getByText("Legacy welcome", { exact: true }).click();
		await expect(page.getByRole("combobox", { name: "Composition", exact: true })).toHaveValue(
			JSON.stringify({ value: "legacy" }),
		);
		await expect(frame.locator(".puck-hero").first()).toHaveAttribute("class", "puck-hero");
		await expect(page.getByRole("textbox", { name: "Eyebrow text", exact: true })).toHaveCount(0);
		// An existing Hero can opt in and return to its original appearance without losing its copy.
		await page
			.getByRole("combobox", { name: "Composition", exact: true })
			.selectOption(JSON.stringify({ value: "stacked" }));
		await expect(frame.getByText("Legacy welcome", { exact: true })).toBeVisible();
		await page
			.getByRole("combobox", { name: "Composition", exact: true })
			.selectOption(JSON.stringify({ value: "legacy" }));
		await frame.getByText("Build something useful", { exact: true }).click();
		await page
			.getByRole("textbox", { name: "Title", exact: true })
			.last()
			.fill("A better introduction");
		await page
			.getByRole("combobox", { name: "Composition", exact: true })
			.selectOption(JSON.stringify({ value: "background" }));
		await expect(page.getByRole("combobox", { name: "Image fit", exact: true })).toHaveCount(0);
		await page
			.getByRole("spinbutton", { name: "Focal point horizontal (%)", exact: true })
			.fill("20");
		await page
			.getByRole("spinbutton", { name: "Focal point vertical (%)", exact: true })
			.fill("80");
		await expect(frame.locator(".puck-hero-backdrop")).toHaveCSS("object-position", "20% 80%");
		await page
			.getByRole("combobox", { name: "Composition", exact: true })
			.selectOption(JSON.stringify({ value: "split" }));
		await expect(frame.getByAltText("Hero test pattern")).toHaveCSS("object-position", "20% 80%");
		await frame.getByText("A considered detail", { exact: true }).click();
		await page.getByRole("textbox", { name: "Caption", exact: true }).fill("A useful detail");
		await page
			.getByRole("combobox", { name: "Composition", exact: true })
			.selectOption(JSON.stringify({ value: "split" }));
		await frame.getByText("Ready to begin?", { exact: true }).click();
		await page
			.getByRole("textbox", { name: "Title", exact: true })
			.last()
			.fill("Start your next chapter");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
		await expect(frame.getByText("A better introduction", { exact: true })).toBeVisible();
		await expect(frame.getByText("A useful detail", { exact: true })).toBeVisible();
		const publicPage = await anonymous.newPage();
		await publicPage.goto(`/visual/${slug}`);
		await expect(
			publicPage.getByRole("heading", { name: "Build something useful", exact: true }),
		).toBeVisible();
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		await publicPage.reload();
		await expect(
			publicPage.getByRole("heading", { name: "A better introduction", exact: true }),
		).toBeVisible();
		await expect(publicPage.getByText("Nested card content", { exact: true })).toBeVisible();
		await expect(
			publicPage.getByRole("heading", { name: "Start your next chapter", exact: true }),
		).toBeVisible();
		await expect(
			publicPage.getByRole("link", { name: "Get started", exact: true }),
		).toHaveAttribute("href", "/visual/test");
		await expect(publicPage.getByAltText("Hero test pattern")).toHaveJSProperty(
			"naturalWidth",
			640,
		);
		await expect(publicPage.getByAltText("Card test pattern")).toHaveJSProperty(
			"naturalWidth",
			640,
		);
		for (const width of [375, 768, 1280]) {
			await publicPage.setViewportSize({ width, height: 900 });
			expect(
				await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
			).toBe(true);
			expect(
				await publicPage
					.locator(".puck-cta-inline .puck-composed-copy")
					.last()
					.evaluate((el) => el.clientWidth),
			).toBeGreaterThan(150);
			const copy = await publicPage
				.locator(".puck-composed-hero .puck-composed-copy")
				.boundingBox();
			const image = await publicPage.getByAltText("Hero test pattern").boundingBox();
			if (!copy || !image) throw new Error("Hero contents must be visible");
			if (width === 375) expect(image.y).toBeGreaterThanOrEqual(copy.y + copy.height);
			else expect(image.x).toBeGreaterThanOrEqual(copy.x + copy.width);
		}
		await publicPage.screenshot({
			path: test.info().outputPath("composed-public.png"),
			fullPage: true,
		});
	} finally {
		await anonymous.close();
		const { data } = await (await page.request.get(`${api}page?slug=${slug}`)).json();
		expect(
			(
				await page.request.post(`${api}delete`, {
					headers,
					data: { slug, revision: data.revision },
				})
			).status(),
		).toBe(200);
	}
});
