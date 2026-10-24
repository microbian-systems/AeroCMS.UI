import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { marketingDocument } from "./marketing-fixture.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };

test("Feature lists, testimonials and logos support native fields and draft publication", async ({
	page,
	browser,
}) => {
	test.setTimeout(150_000);
	page.setDefaultTimeout(10_000);
	const slug = `puck-marketing-${randomUUID()}`;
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
	const document = marketingDocument({ id: media.item.id, url: media.item.url });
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
		await frame.getByText("Arrange content with native Puck controls.", { exact: true }).click();
		await page
			.getByText("Build visually", { exact: true })
			.filter({ visible: true })
			.first()
			.click();
		await page.getByRole("textbox", { name: "Title", exact: true }).last().fill("Build together");
		await page.getByRole("button", { name: "Duplicate", exact: true }).first().click();
		await expect(frame.locator(".puck-feature-list > li")).toHaveCount(4);
		await page.getByRole("button", { name: "Delete", exact: true }).nth(1).click();
		await expect(frame.locator(".puck-feature-list > li")).toHaveCount(3);
		await page
			.getByRole("combobox", { name: "Column count", exact: true })
			.selectOption(JSON.stringify({ value: "2" }));
		await frame
			.getByText("Our team can shape a page and review it before publishing.", { exact: true })
			.click();
		await page
			.getByRole("textbox", { name: "Quotation", exact: true })
			.fill("Edited with native Puck controls.");
		await page.getByRole("textbox", { name: "Author name", exact: true }).fill("Review customer");
		await frame.getByAltText("Second organization", { exact: true }).click();
		await page
			.getByText("Example organization", { exact: true })
			.filter({ visible: true })
			.first()
			.click();
		await page
			.getByRole("textbox", { name: "Organization name (required)", exact: true })
			.fill("Reviewed organization");
		await page.getByRole("spinbutton", { name: "Height in pixels", exact: true }).fill("80");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
		await expect(frame.getByText("Build together", { exact: true })).toBeVisible();
		await expect(
			frame.getByText("Edited with native Puck controls.", { exact: true }),
		).toBeVisible();
		const publicPage = await anonymous.newPage();
		await publicPage.goto(`/visual/${slug}`);
		await expect(publicPage.getByText("Build visually", { exact: true })).toBeVisible();
		await expect(
			publicPage.getByText("Edited with native Puck controls.", { exact: true }),
		).toHaveCount(0);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		await publicPage.reload();
		await expect(
			publicPage.getByText("Edited with native Puck controls.", { exact: true }),
		).toBeVisible();
		await expect(
			publicPage.getByRole("link", { name: "Build together", exact: true }),
		).toHaveAttribute("href", "/visual/test");
		await expect(
			publicPage.getByRole("link", { name: "Reviewed organization", exact: true }),
		).toHaveAttribute("href", "/visual/test");
		await expect(publicPage.getByAltText("Sample portrait")).toHaveJSProperty("naturalWidth", 640);
		await expect(publicPage.getByAltText("Reviewed organization")).toHaveJSProperty(
			"naturalWidth",
			640,
		);
		await expect(publicPage.getByAltText("Reviewed organization")).toHaveCSS(
			"object-fit",
			"contain",
		);
		for (const colorScheme of ["light", "dark"] as const) {
			await publicPage.emulateMedia({ colorScheme });
			await publicPage.reload();
			for (const selector of [".puck-feature-list a", ".puck-testimonial a", ".puck-logo-grid a"]) {
				const colors = await publicPage
					.locator(selector)
					.first()
					.evaluate((el) => ({
						link: getComputedStyle(el).color,
						parent: getComputedStyle(el.parentElement!).color,
					}));
				expect(colors.link).toBe(colors.parent);
			}
		}
		for (const width of [375, 768, 1280]) {
			await publicPage.setViewportSize({ width, height: 900 });
			expect(
				await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
			).toBe(true);
			const columns = await publicPage
				.locator(".puck-feature-list")
				.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
			expect(columns).toBe(width === 375 ? 1 : 2);
			const logoColumns = await publicPage
				.locator(".puck-logo-grid")
				.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
			expect(logoColumns).toBe(width < 1024 ? 2 : 4);
		}
		await publicPage.screenshot({
			path: test.info().outputPath("marketing-public.png"),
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
