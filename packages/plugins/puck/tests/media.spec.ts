import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

import { mediaDocument } from "./media-fixture.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };
const files = () =>
	process.env.PUCK_MEDIA_FIXTURES ?? fileURLToPath(new URL("./fixtures/media/", import.meta.url));
async function openPage(page: Page, title: string) {
	await page.reload();
	const button = page.getByRole("button", { name: title, exact: true });
	await expect(async () => {
		if (await button.isVisible()) return;
		const more = page.getByRole("button", { name: "More pages", exact: true });
		if (await more.isVisible()) await more.click();
		await expect(button).toBeVisible({ timeout: 500 });
	}).toPass({ timeout: 20_000 });
	await button.click();
	await page.getByRole("button", { name: "Expand editor", exact: true }).click();
}
test.afterEach(async ({ page }) => {
	const slug = test.info().annotations.find((a) => a.type === "puck-test-slug")?.description;
	if (!slug) return;
	const result = await page.request.get(`${api}page?slug=${slug}`);
	if (result.status() === 404) return;
	expect(result.status()).toBe(200);
	const { data } = await result.json();
	expect(
		(
			await page.request.post(`${api}delete`, { headers, data: { slug, revision: data.revision } })
		).status(),
	).toBe(200);
});

test("media search, upload, image controls and all media blocks publish for anonymous visitors", async ({
	page,
	browser,
}) => {
	test.setTimeout(150_000);
	page.setDefaultTimeout(15_000);
	const slug = `puck-media-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page
		.getByRole("button", { name: "New visual page", exact: true })
		.waitFor({ timeout: 30_000 });
	const refs = {} as Record<"image" | "video" | "audio" | "download", { id: string; url: string }>;
	for (const [kind, filename, mimeType] of [
		["image", "puck-media-landscape.png", "image/png"],
		["video", "puck-media-video.mp4", "video/mp4"],
		["audio", "puck-media-audio.wav", "audio/wav"],
		["download", "puck-media-guide.pdf", "application/pdf"],
	] as const) {
		const response = await page.request.post("/_emdash/api/media", {
			headers,
			multipart: {
				file: { name: filename, mimeType, buffer: await readFile(join(files(), filename)) },
			},
		});
		expect(response.ok()).toBe(true);
		const { data } = await response.json();
		refs[kind] = { id: data.item.id, url: data.item.url };
	}
	expect(
		(
			await page.request.post(`${api}publish`, {
				headers,
				data: {
					slug,
					revision: null,
					draft: { title: slug, description: "Media acceptance", document: mediaDocument(refs) },
				},
			})
		).status(),
	).toBe(200);
	await openPage(page, slug);
	const frame = page.frameLocator("iframe");
	await frame.getByAltText("Landscape", { exact: true }).click();
	await page.getByRole("button", { name: "Choose from media library", exact: true }).click();
	await page
		.getByRole("textbox", { name: "Search media", exact: true })
		.fill("no-such-media-acceptance");
	await expect(
		page.getByText("No matching media. Try another search or upload a file."),
	).toBeVisible();
	await page
		.getByRole("textbox", { name: "Search media", exact: true })
		.fill("puck-media-landscape");
	await expect(
		page.getByRole("button", { name: "puck-media-landscape.png", exact: true }),
	).toBeVisible();
	await page.getByRole("button", { name: "puck-media-landscape.png", exact: true }).click();
	await page.getByRole("button", { name: "Choose from media library", exact: true }).click();
	await page.route("**/_emdash/api/media", async (route) => {
		if (route.request().method() === "POST")
			await route.fulfill({
				status: 403,
				contentType: "application/json",
				body: JSON.stringify({ success: false, error: { message: "Upload permission denied" } }),
			});
		else await route.continue();
	});
	await page
		.getByLabel("Upload media", { exact: true })
		.setInputFiles(join(files(), "puck-media-landscape.png"));
	await expect(page.getByRole("alert")).toContainText("Upload permission denied");
	await expect(frame.getByAltText("Landscape", { exact: true })).toBeVisible();
	await page.unroute("**/_emdash/api/media");
	await page
		.getByLabel("Upload media", { exact: true })
		.setInputFiles(join(files(), "puck-media-landscape.png"));
	await expect(
		page.getByText("Uploaded to EmDash. Save the page to keep this selection."),
	).toBeVisible();
	await page.getByRole("textbox", { name: "Caption", exact: true }).fill("Updated image caption");
	await page
		.getByRole("combobox", { name: "Aspect ratio", exact: true })
		.selectOption(JSON.stringify({ value: "1/1" }));
	await page
		.getByRole("combobox", { name: "Image fit", exact: true })
		.selectOption(JSON.stringify({ value: "contain" }));
	await page
		.getByRole("spinbutton", { name: "Focal point horizontal (%)", exact: true })
		.fill("20");
	await page.getByRole("spinbutton", { name: "Focal point vertical (%)", exact: true }).fill("80");
	await expect(frame.getByAltText("Landscape", { exact: true })).toHaveCSS(
		"object-position",
		"20% 80%",
	);
	await frame.getByAltText("Gallery first", { exact: true }).click();
	await page.getByRole("spinbutton", { name: "Image gap (px)", exact: true }).fill("24");
	await page
		.getByRole("combobox", { name: "Column count", exact: true })
		.selectOption(JSON.stringify({ value: "2" }));
	// Keep native array controls responsible for gallery item edits and ordering.
	await page.getByRole("button", { name: "Gallery first Duplicate Delete", exact: true }).click();
	await page.getByRole("textbox", { name: "Caption", exact: true }).fill("Edited gallery caption");
	await page.getByRole("navigation").getByText("Outline", { exact: true }).click();
	for (const [name, filename] of [
		["Video", "puck-media-video.mp4"],
		["Audio", "puck-media-audio.wav"],
		["Download", "puck-media-guide.pdf"],
	]) {
		await page
			.locator("button")
			.filter({ hasText: new RegExp(`^${name}$`) })
			.click();
		await page
			.getByRole("button", { name: "Choose from media library", exact: true })
			.first()
			.click();
		await page.getByLabel("Upload media", { exact: true }).setInputFiles(join(files(), filename!));
		await expect(
			page.getByText("Uploaded to EmDash. Save the page to keep this selection."),
		).toBeVisible();
	}
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
	await expect(frame.getByText("Updated image caption", { exact: true })).toBeVisible();
	await expect(frame.getByText("Edited gallery caption", { exact: true })).toBeVisible();
	const anonymous = await browser.newContext();
	try {
		const publicPage = await anonymous.newPage();
		await publicPage.goto(`/visual/${slug}`);
		await expect(publicPage.getByText("Image caption", { exact: true })).toBeVisible();
		await expect(publicPage.getByAltText("Landscape", { exact: true })).toHaveJSProperty(
			"naturalWidth",
			640,
		);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		await publicPage.reload();
		await expect(publicPage.getByText("Updated image caption", { exact: true })).toBeVisible();
		await expect(publicPage.getByAltText("Landscape", { exact: true })).toHaveCSS(
			"object-fit",
			"contain",
		);
		await expect(publicPage.locator("video")).toHaveJSProperty("readyState", 4);
		await expect(publicPage.locator("audio")).toHaveJSProperty("readyState", 4);
		for (const element of [publicPage.locator("video"), publicPage.locator("audio")]) {
			await element.evaluate((media: HTMLMediaElement) => media.play());
			await expect
				.poll(() => element.evaluate((media: HTMLMediaElement) => media.currentTime))
				.toBeGreaterThan(0);
			await element.evaluate((media: HTMLMediaElement) => media.pause());
		}
		const download = publicPage.waitForEvent("download");
		await publicPage.getByRole("link", { name: "Download sample", exact: true }).click();
		expect(await (await download).failure()).toBeNull();
		for (const width of [375, 768, 1280]) {
			await publicPage.setViewportSize({ width, height: 900 });
			expect(
				await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
			).toBe(true);
		}
		await publicPage.screenshot({
			path: test.info().outputPath("media-public.png"),
			fullPage: true,
		});
	} finally {
		await anonymous.close();
	}
});
