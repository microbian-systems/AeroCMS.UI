import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { structuredDocument } from "./structured-fixture.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };

test("Structured blocks preserve drafts, support keyboard interaction and render without the editor", async ({
	page,
	browser,
}) => {
	test.setTimeout(150_000);
	page.setDefaultTimeout(10_000);
	const slug = `puck-structured-${randomUUID()}`;
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await expect(page.getByRole("button", { name: "New visual page", exact: true })).toBeVisible({
		timeout: 30_000,
	});
	const response = await page.request.post(`${api}publish`, {
		headers,
		data: {
			slug,
			revision: null,
			draft: { title: slug, description: "Structured acceptance", document: structuredDocument() },
		},
	});
	expect(response.status()).toBe(200);
	const anonymous = await browser.newContext();
	await anonymous.route("https://www.youtube-nocookie.com/**", (route) =>
		route.fulfill({ status: 200, body: "<p>Provider frame fixture</p>", contentType: "text/html" }),
	);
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
		await frame.getByRole("region", { name: "Plan comparison", exact: true }).click();
		await page
			.getByRole("textbox", { name: "Table caption", exact: true })
			.fill("Revised comparison");
		await frame.locator(".puck-accordion").click();
		await page
			.getByText("How does publishing work?", { exact: true })
			.filter({ visible: true })
			.first()
			.click();
		await page
			.getByRole("textbox", { name: "Title", exact: true })
			.last()
			.fill("When is a draft public?");
		await page.getByRole("button", { name: "Duplicate", exact: true }).first().click();
		await expect(frame.locator(".puck-accordion details")).toHaveCount(3);
		await page.getByRole("button", { name: "Delete", exact: true }).nth(1).click();
		await expect(frame.locator(".puck-accordion details")).toHaveCount(2);
		await frame.locator(".puck-tabs-block").click();
		await page.getByText("Overview", { exact: true }).filter({ visible: true }).first().click();
		await expect(page.getByRole("textbox", { name: "Title", exact: true }).last()).toHaveValue(
			"Overview",
		);
		await page.getByRole("button", { name: "Duplicate", exact: true }).first().click();
		await expect(frame.locator(".puck-tab-list > a")).toHaveCount(4);
		await page.getByRole("button", { name: "Delete", exact: true }).nth(1).click();
		await expect(frame.locator(".puck-tab-list > a")).toHaveCount(3);
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
		await expect(frame.getByText("Revised comparison", { exact: true })).toBeVisible();
		const live = await anonymous.newPage();
		const js: string[] = [];
		live.on("request", (request) => {
			if (request.resourceType() === "script") js.push(request.url());
		});
		const errors: string[] = [];
		live.on("pageerror", (error) => errors.push(error.message));
		await live.goto(`/visual/${slug}`);
		await expect(live.getByText("Plan comparison", { exact: true })).toBeVisible();
		await expect(live.getByText("Revised comparison", { exact: true })).toHaveCount(0);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		await live.reload();
		await expect(live.getByRole("table", { name: "Revised comparison" })).toBeVisible();
		await expect(live.getByRole("columnheader", { name: "Feature", exact: true })).toBeVisible();
		await expect(live.getByRole("rowheader", { name: "Feature name" })).toBeVisible();
		const disclosure = live.locator("summary").first();
		await disclosure.focus();
		await disclosure.press("Enter");
		await expect(
			live.getByText("Drafts stay private until publication.", { exact: true }),
		).toBeVisible();
		await disclosure.press("Space");
		await expect(
			live.getByText("Drafts stay private until publication.", { exact: true }),
		).toBeHidden();
		const overview = live.getByRole("tab", { name: "Overview", exact: true });
		await overview.focus();
		await overview.press("ArrowRight");
		await expect(live.getByRole("tab", { name: "Details", exact: true })).toBeFocused();
		await expect(live.getByRole("tabpanel", { name: "Details", exact: true })).toBeVisible();
		await expect(live.getByText("A clear overview.", { exact: true })).toBeHidden();
		await live.getByRole("tab", { name: "Details", exact: true }).press("End");
		await expect(live.getByRole("tab", { name: "Support", exact: true })).toBeFocused();
		await live.getByRole("tab", { name: "Support", exact: true }).press("Home");
		await expect(overview).toBeFocused();
		await live.locator(".puck-tabs").evaluate((node) => {
			node.setAttribute("dir", "rtl");
		});
		await overview.press("ArrowLeft");
		await expect(live.getByRole("tab", { name: "Details", exact: true })).toBeFocused();
		await expect(live.locator("iframe[title='Example video']")).toHaveAttribute(
			"src",
			"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
		);
		await expect(
			live.frameLocator("iframe[title='Contact the team']").getByRole("status"),
		).toContainText("This form is unavailable");
		for (const width of [375, 768, 1280]) {
			await live.setViewportSize({ width, height: 900 });
			expect(
				await live.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
			).toBe(true);
		}
		expect(errors).toEqual([]);
		expect(js.filter((url) => /puckeditor|VisualPages|Editor\.tsx|react-dom/.test(url))).toEqual(
			[],
		);
		await live.screenshot({
			path: test.info().outputPath("structured-public.png"),
			fullPage: true,
		});
		const noJs = await browser.newContext({ javaScriptEnabled: false });
		try {
			const fallback = await noJs.newPage();
			await fallback.goto(`/visual/${slug}`);
			for (const text of [
				"A clear overview.",
				"More detailed information.",
				"Contact the support team.",
			])
				await expect(fallback.getByText(text, { exact: true })).toBeVisible();
			await fallback.locator("summary").first().click();
			await expect(
				fallback.getByText("Drafts stay private until publication.", { exact: true }),
			).toBeVisible();
		} finally {
			await noJs.close();
		}
	} finally {
		await anonymous.close();
		const saved = (await (await page.request.get(`${api}page?slug=${slug}`)).json()).data;
		expect(
			(
				await page.request.post(`${api}delete`, {
					headers,
					data: { slug, revision: saved.revision },
				})
			).ok(),
		).toBe(true);
	}
});
