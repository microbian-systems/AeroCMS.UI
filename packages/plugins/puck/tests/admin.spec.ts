import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

import { layoutDocument } from "./layout-fixture.js";
import { semanticDocument } from "./semantic-fixture.js";

// Existing databases may span multiple pages, including retained trash mappings.
async function openVisualPage(page: Page, title: string) {
	await expect(page.getByRole("heading", { name: "Visual Pages", exact: true })).toBeVisible();
	const target = page.getByRole("button", { name: title, exact: true });
	await expect(async () => {
		if (await target.isVisible()) return;
		const more = page.getByRole("button", { name: "More pages", exact: true });
		if (await more.isVisible()) {
			await Promise.all([
				page.waitForResponse((response) => response.url().includes("/plugin-puck/pages?cursor=")),
				more.click(),
			]);
		}
		await expect(target).toBeVisible({ timeout: 500 });
	}).toPass({ timeout: 30_000, intervals: [100, 250, 500] });
	await target.click();
}

test.afterEach(async ({ page }) => {
	const slug = test.info().annotations.find((item) => item.type === "puck-test-slug")?.description;
	if (!slug) return;
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	const response = await page.request.get(`${api}page?slug=${slug}`, { headers });
	if (response.status() === 404) return;
	expect(response.status()).toBe(200);
	const { data } = await response.json();
	expect(
		(
			await page.request.post(`${api}delete`, { headers, data: { slug, revision: data.revision } })
		).status(),
	).toBe(200);
});

test("edits rich text and semantic blocks and publishes safe responsive HTML", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000);
	const slug = `puck-semantic-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).waitFor();
	expect(
		(
			await page.request.post(`${api}publish`, {
				headers,
				data: {
					slug,
					revision: null,
					draft: { title: slug, description: "Semantic regression", document: semanticDocument() },
				},
			})
		).status(),
	).toBe(200);
	await page.reload();
	await openVisualPage(page, slug);
	await page.getByRole("button", { name: "Expand editor", exact: true }).click();
	const frame = page.frameLocator("iframe");
	await frame.getByText("Rich text starts here.", { exact: true }).click();
	// Puck also mounts a hidden editor for rich-text rendering.
	const input = page.locator('.tiptap[contenteditable="true"]:visible');
	await input.fill("Edited rich text");
	await input.press("ControlOrMeta+a");
	await page.getByRole("button", { name: "Bold", exact: true }).click();
	await page.getByRole("button", { name: "Add or edit link", exact: true }).click();
	await page
		.getByRole("textbox", { name: "Link destination", exact: true })
		.fill("javascript:alert(1)");
	await page.getByRole("button", { name: "Apply link", exact: true }).click();
	await expect(page.getByRole("alert")).toContainText("Enter an http");
	await page.getByRole("textbox", { name: "Link destination", exact: true }).fill("/visual/test");
	await page.getByRole("button", { name: "Apply link", exact: true }).click();
	await expect(frame.locator(".puck-rich-text strong")).toHaveText("Edited rich text");
	await expect(frame.locator(".puck-rich-text a")).toHaveAttribute("href", "/visual/test");
	await page.getByRole("button", { name: "Remove link", exact: true }).click();
	await expect(frame.locator(".puck-rich-text a")).toHaveCount(0);
	await input.press("ControlOrMeta+a");
	await page.getByRole("button", { name: "Add or edit link", exact: true }).click();
	await page.getByRole("textbox", { name: "Link destination", exact: true }).fill("/visual/test");
	await page.getByRole("button", { name: "Apply link", exact: true }).click();
	await expect(frame.locator(".puck-rich-text a")).toHaveAttribute("href", "/visual/test");
	await frame.getByText("Words worth keeping.", { exact: true }).click();
	await page.getByRole("textbox", { name: "Attribution", exact: true }).fill("Edited attribution");
	await frame.getByText("First semantic item", { exact: true }).click();
	await page.getByRole("spinbutton", { name: "Start number", exact: true }).fill("5");
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
	await expect(frame.locator(".puck-rich-text strong")).toHaveText("Edited rich text");
	await expect(frame.locator(".puck-list")).toHaveAttribute("start", "5");
	await expect(frame.locator(".puck-quote figcaption")).toHaveText("Edited attribution");
	const publicPage = await context.newPage();
	await publicPage.goto(`/visual/${slug}`);
	await expect(publicPage.locator(".puck-rich-text")).toContainText("Rich text starts here.");
	await page.getByRole("button", { name: "Publish", exact: true }).click();
	await expect(page.getByText("Published.", { exact: true })).toBeVisible();
	await publicPage.reload();
	await expect(publicPage.locator(".puck-rich-text strong")).toHaveText("Edited rich text");
	await expect(publicPage.locator(".puck-rich-text a")).toHaveAttribute("href", "/visual/test");
	await expect(publicPage.locator("ol.puck-list")).toHaveAttribute("start", "5");
	await expect(publicPage.locator(".puck-quote blockquote")).toHaveAttribute(
		"cite",
		"https://example.com/source",
	);
	await expect(publicPage.locator("hr.puck-divider")).toHaveCount(1);
	await expect(publicPage.locator(".puck-code pre code")).toContainText(
		'<script>alert("shown as text")</script>',
	);
	await expect(publicPage.locator(".puck-code script")).toHaveCount(0);
	for (const width of [375, 768, 1280]) {
		await publicPage.setViewportSize({ width, height: 900 });
		expect(
			await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
		).toBe(true);
	}
	await publicPage.screenshot({
		path: test.info().outputPath("semantic-public.png"),
		fullPage: true,
	});
	await context.addCookies([
		{ name: "emdash-locale", value: "ar", domain: "localhost", path: "/_emdash" },
	]);
	await page.reload();
	await openVisualPage(page, slug);
	await frame.locator(".puck-rich-text").click();
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	await expect(page.getByRole("button", { name: "Add or edit link", exact: true })).toBeVisible();
	await page.screenshot({ path: test.info().outputPath("semantic-arabic.png"), fullPage: true });
	await publicPage.close();
});

test("edits shared block styles and keeps the page stable across admin themes and Arabic layout", async ({
	page,
	context,
}) => {
	test.setTimeout(60_000);
	const slug = `puck-appearance-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).waitFor();
	const created = await page.request.post(`${api}publish`, {
		headers,
		data: {
			slug,
			revision: null,
			draft: {
				title: slug,
				description: "Appearance regression",
				document: {
					version: 1,
					componentSet: "page",
					data: {
						root: { props: {} },
						content: [
							{
								type: "Section",
								props: {
									id: "section",
									content: [
										{
											type: "Heading",
											props: { id: "heading", text: "Style this heading", level: "h2" },
										},
										{ type: "Button", props: { id: "button", label: "Read more", href: "/" } },
									],
								},
							},
						],
					},
				},
			},
		},
	});
	expect(created.status()).toBe(200);
	await page.reload();
	await openVisualPage(page, slug);
	const frame = page.frameLocator("iframe");
	const heading = frame.locator("h2").filter({ hasText: "Style this heading" });
	await heading.click();
	await expect(page.getByRole("button", { name: "Reset block styles" })).toBeVisible();
	await page.getByRole("spinbutton", { name: "Padding (px)", exact: true }).fill("24");
	await page.getByRole("spinbutton", { name: "Corner radius (px)", exact: true }).fill("16");
	await page.getByRole("combobox", { name: "Block background", exact: true }).click();
	await page.getByRole("option", { name: "Theme surface", exact: true }).click();
	await expect(heading).toHaveCSS("padding-top", "24px");
	await expect(heading).toHaveCSS("background-color", "rgb(234, 240, 255)");
	await page.getByRole("combobox", { name: "Alignment", exact: true }).click();
	await page.getByRole("option", { name: "Center", exact: true }).click();
	await expect(heading).toHaveCSS("text-align", "center");
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	const publicBefore = await page.request.get(`/visual/${slug}`);
	expect(await publicBefore.text()).not.toContain("padding:24px");
	await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
	await expect(heading).toHaveCSS("padding-top", "24px");
	await heading.click();
	await page.getByRole("button", { name: "Reset block styles" }).click();
	await expect(heading).toHaveCSS("padding-top", "0px");
	await page.getByRole("spinbutton", { name: "Padding (px)", exact: true }).fill("24");
	await page.getByRole("button", { name: "Publish", exact: true }).click();
	await expect(page.getByText("Published.", { exact: true })).toBeVisible();
	const publicAfter = await page.request.get(`/visual/${slug}`);
	expect(await publicAfter.text()).toContain("padding:24px");
	const pageColor = await heading.evaluate((el) => getComputedStyle(el).color);
	const lightSurface = await page
		.locator(".puck-admin")
		.evaluate((el) => getComputedStyle(el).backgroundColor);
	await page.getByRole("button", { name: "Switch to dark", exact: true }).click();
	await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
	const darkSurface = await page
		.locator(".puck-admin")
		.evaluate((el) => getComputedStyle(el).backgroundColor);
	expect(darkSurface).not.toBe(lightSurface);
	await expect(heading).toHaveCSS("color", pageColor);
	await page.screenshot({ path: test.info().outputPath("dark-appearance.png"), fullPage: true });
	await page.getByRole("button", { name: "Switch to light", exact: true }).click();
	await expect(page.locator(".puck-admin")).toHaveCSS("background-color", lightSurface);
	await page.screenshot({ path: test.info().outputPath("light-appearance.png"), fullPage: true });
	await context.addCookies([
		{ name: "emdash-locale", value: "ar", domain: "localhost", path: "/_emdash" },
	]);
	await page.reload();
	await openVisualPage(page, slug);
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	await expect(page.locator("html")).toHaveAttribute("lang", "ar");
	await heading.click();
	await expect(page.getByRole("spinbutton", { name: "Padding (px)", exact: true })).toHaveValue(
		"24",
	);
	await page.getByRole("spinbutton", { name: "Space before (px)", exact: true }).fill("16");
	await expect(heading).toHaveCSS("margin-block-start", "16px");
	await page.screenshot({
		path: test.info().outputPath("arabic-appearance.png"),
		fullPage: true,
	});
});

test("previews theme changes, preserves published styling until publish, and opens the public URL", async ({
	page,
	context,
}) => {
	const slug = `puck-theme-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).waitFor();
	const created = await page.request.post(`${api}publish`, {
		headers,
		data: {
			slug,
			revision: null,
			draft: {
				title: slug,
				description: "Theme regression",
				document: {
					version: 1,
					componentSet: "page",
					data: {
						root: { props: {} },
						content: [
							{
								type: "Hero",
								props: { id: "hero", title: "Theme regression", text: "Existing words" },
							},
							{ type: "Button", props: { id: "button", label: "Learn more", href: "/" } },
						],
					},
				},
			},
		},
	});
	expect(created.status()).toBe(200);
	await page.reload();
	await openVisualPage(page, slug);
	await expect(
		page.getByRole("heading").getByText(`/visual/${slug}`, { exact: true }),
	).toBeVisible();
	await page.locator(".puck-theme summary:visible").click();
	await page.getByRole("combobox", { name: "Theme preset", exact: true }).selectOption("forest");
	await page.getByRole("textbox", { name: "Button background", exact: true }).fill("#7040a0");
	await page.getByRole("combobox", { name: "Body font", exact: true }).selectOption("mono");
	const width = page.getByRole("slider", { name: "Content width" });
	await width.press("Home");
	for (let n = 0; n < 16; n++) await width.press("ArrowRight");
	await expect(width).toHaveValue("960");
	const canvas = page.frameLocator("iframe").locator(".puck-content");
	await expect(canvas).toHaveCSS("background-color", "rgb(248, 250, 245)");
	await expect(canvas).toHaveCSS("max-width", "960px");
	await expect(page.frameLocator("iframe").locator(".puck-button")).toHaveCSS(
		"background-color",
		"rgb(112, 64, 160)",
	);
	await page.getByRole("textbox", { name: "Button background", exact: true }).fill("#12");
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByRole("alert")).toContainText("six-digit hex color");
	await page.getByRole("textbox", { name: "Button background", exact: true }).fill("#7040a0");
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	await expect(
		page.getByText("Published page has an earlier version. Your draft changes are not public."),
	).toBeVisible();
	const oldPublic = await page.request.get(`/visual/${slug}`);
	expect(await oldPublic.text()).not.toContain("#7040a0");
	await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
	await page.locator(".puck-theme summary:visible").click();
	await expect(page.getByRole("textbox", { name: "Button background", exact: true })).toHaveValue(
		"#7040a0",
	);
	await page.getByRole("button", { name: "Publish", exact: true }).click();
	await expect(page.getByText("Published page matches this draft.")).toBeVisible();
	const popupPromise = context.waitForEvent("page");
	await page.getByRole("link", { name: "View published page (new tab)" }).click();
	const published = await popupPromise;
	await expect(published).toHaveURL(new RegExp(`/visual/${slug}$`));
	await expect(published.locator(".puck-content")).toHaveCSS(
		"background-color",
		"rgb(248, 250, 245)",
	);
	await expect(published.locator(".puck-button")).toHaveCSS(
		"background-color",
		"rgb(112, 64, 160)",
	);
	await expect(published.locator(".puck-content")).toHaveCSS("max-width", "960px");
	await expect(
		published.getByRole("heading", { name: "Theme regression", exact: true }),
	).toBeVisible();
	await page.screenshot({ path: test.info().outputPath("theme-editor.png"), fullPage: true });
	await published.close();
});

test("normalizes uppercase slugs and validates metadata before save or publish", async ({
	page,
}) => {
	const slug = `puck-regression-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).click();
	const title = page.getByRole("textbox", { name: "Title", exact: true });
	const slugField = page.getByRole("textbox", { name: "Slug", exact: true });
	const writes: string[] = [];
	page.on("request", (request) => {
		if (request.method() === "POST" && request.url().includes(api)) writes.push(request.url());
	});
	for (const action of ["Save draft", "Publish"]) {
		await title.fill("   ");
		await page.getByRole("button", { name: action, exact: true }).click();
		await expect(page.getByRole("alert")).toHaveText("Enter a page title before saving.");
		await expect(title).toBeFocused();
		await title.fill("Slug regression");
		for (const invalid of ["", "two words", "bad--slug", "bad/slug"]) {
			await slugField.fill(invalid);
			await page.getByRole("button", { name: action, exact: true }).click();
			await expect(page.getByRole("alert")).toContainText("Enter a slug using lowercase letters");
			await expect(slugField).toBeFocused();
		}
	}
	expect(writes).toEqual([]);
	await slugField.fill(slug.toUpperCase());
	await expect(slugField).toHaveValue(slug);
	const saved = page.waitForResponse((response) => response.url().endsWith(`${api}save`));
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	expect((await saved).status()).toBe(200);
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	expect((await page.request.get(`${api}page-public?slug=${slug}`, { headers })).status()).toBe(
		404,
	);
	const published = page.waitForResponse((response) => response.url().endsWith(`${api}publish`));
	await page.getByRole("button", { name: "Publish", exact: true }).click();
	expect((await published).status()).toBe(200);
	await expect(page.getByText("Published.", { exact: true })).toBeVisible();
	expect((await page.request.get(`/visual/${slug}`)).status()).toBe(200);
	await page.screenshot({ path: test.info().outputPath("published.png"), fullPage: true });
});

test("saves responsive layouts and matches editor/public rendering across breakpoints", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000);
	const slug = `puck-layout-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).waitFor();
	expect(
		(
			await page.request.post(`${api}publish`, {
				headers,
				data: {
					slug,
					revision: null,
					draft: { title: slug, description: "Layout regression", document: layoutDocument() },
				},
			})
		).status(),
	).toBe(200);
	await page.reload();
	await openVisualPage(page, slug);
	const frame = page.frameLocator("iframe");
	const heading = frame.locator("h2").filter({ hasText: "Responsive layout" });
	await heading.click();
	await page.getByRole("combobox", { name: "Appearance breakpoint", exact: true }).click();
	await page.getByRole("option", { name: "Mobile (600px and below)", exact: true }).click();
	await page.getByRole("spinbutton", { name: "Font size (px)", exact: true }).fill("20");
	await page.getByRole("button", { name: "Switch to Mobile viewport", exact: true }).click();
	await expect(heading).toHaveCSS("font-size", "20px");
	await page.getByRole("button", { name: "Switch to Desktop viewport", exact: true }).click();
	await expect(heading).toHaveCSS("font-size", "36px");
	// Puck clears selection on viewport changes; the editing breakpoint must survive.
	await heading.click();
	await expect(
		page.getByRole("combobox", { name: "Appearance breakpoint", exact: true }),
	).toContainText("Mobile");
	if (
		!(await page
			.locator("button")
			.filter({ hasText: /^Grid$/ })
			.isVisible())
	)
		await page.getByRole("navigation").getByText("Outline", { exact: true }).click();
	await page
		.locator("button")
		.filter({ hasText: /^Grid$/ })
		.click();
	await page.getByRole("combobox", { name: "Layout breakpoint", exact: true }).click();
	await page.getByRole("option", { name: "Mobile (600px and below)", exact: true }).click();
	await page.getByRole("spinbutton", { name: "Grid columns", exact: true }).fill("2");
	await page.getByRole("button", { name: "Switch to Mobile viewport", exact: true }).click();
	const grid = frame.locator(".puck-grid");
	await expect(grid).toHaveCSS("--puck-grid-count", "2");
	await heading.click();
	if (
		!(await page
			.locator("button")
			.filter({ hasText: /^Grid$/ })
			.isVisible())
	)
		await page.getByRole("navigation").getByText("Outline", { exact: true }).click();
	await page
		.locator("button")
		.filter({ hasText: /^Grid$/ })
		.click();
	await page
		.locator(".puck-breakpoint-controls")
		.filter({ has: page.getByRole("combobox", { name: "Layout breakpoint", exact: true }) })
		.getByRole("button", { name: "Reset this breakpoint", exact: true })
		.click();
	await expect(page.getByRole("spinbutton", { name: "Grid columns", exact: true })).toHaveAttribute(
		"placeholder",
		"Inherited: 2",
	);
	await expect(grid).toHaveCSS("gap", "16px");
	await page.getByRole("spinbutton", { name: "Grid columns", exact: true }).fill("1");
	await page.getByRole("spinbutton", { name: "Gap (px)", exact: true }).fill("0");
	await expect(grid).toHaveCSS("gap", "0px");
	const editorGeometry = await grid.evaluate((el) => ({
		grid: el.getBoundingClientRect().width,
		first: el.children[0].getBoundingClientRect().width,
	}));
	expect(Math.abs(editorGeometry.grid - editorGeometry.first)).toBeLessThan(2);

	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	const before = await (await page.request.get(`${api}page-public?slug=${slug}`)).json();
	expect(before.data.document.data.content[0].props.content[0].props.layout.mobile.gap).toBe(8);
	await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
	await heading.click();
	await page.getByRole("button", { name: "Switch to Mobile viewport", exact: true }).click();
	await expect(heading).toHaveCSS("font-size", "20px");
	await expect(grid).toHaveCSS("gap", "0px");
	await page.getByRole("button", { name: "Publish", exact: true }).click();
	await expect(page.getByText("Published.", { exact: true })).toBeVisible();
	await writeFile(
		test.info().outputPath("published-layout.json"),
		JSON.stringify((await (await page.request.get(`${api}page-public?slug=${slug}`)).json()).data),
	);
	const publicPage = await context.newPage();
	await publicPage.goto(`/visual/${slug}`);
	for (const width of [1280, 1023, 900, 768, 601, 600, 375]) {
		await publicPage.setViewportSize({ width, height: 900 });
		const mobile = width <= 600;
		const tablet = width <= 1023;
		await expect(
			publicPage.getByRole("heading", { name: "Responsive layout", exact: true }),
		).toHaveCSS("font-size", mobile ? "20px" : tablet ? "28px" : "36px");
		await expect(publicPage.locator(".puck-grid")).toHaveCSS(
			"gap",
			mobile ? "0px" : tablet ? "16px" : "24px",
		);
		await expect(publicPage.locator(".puck-row")).toHaveCSS(
			"flex-direction",
			mobile ? "column" : "row",
		);
		const geometry = await publicPage.locator(".puck-grid").evaluate((el) => {
			const columns = Array.from(el.children, (child) => child.getBoundingClientRect());
			return {
				tracks: getComputedStyle(el).gridTemplateColumns.split(" ").length,
				grid: el.getBoundingClientRect().width,
				first: columns[0].width,
				overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
			};
		});
		expect(geometry.tracks).toBe(mobile ? 1 : tablet ? 2 : 3);
		expect(geometry.overflow).toBe(false);
		if (tablet) expect(Math.abs(geometry.grid - geometry.first)).toBeLessThan(2);
		if ([1280, 768, 375].includes(width))
			await publicPage.screenshot({
				path: test.info().outputPath(`layout-${width}.png`),
				fullPage: true,
			});
	}
	await publicPage.close();
	await context.addCookies([
		{ name: "emdash-locale", value: "ar", domain: "localhost", path: "/_emdash" },
	]);
	await page.reload();
	await openVisualPage(page, slug);
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	// A fresh editor may keep the outline ancestors collapsed until canvas selection settles.
	await heading.click();
	if (
		!(await page
			.locator("button")
			.filter({ hasText: /^Grid$/ })
			.isVisible())
	)
		await page.getByRole("navigation").getByText("Outline", { exact: true }).click();
	const expandContainer = page.getByRole("button", { name: "Expand Container", exact: true });
	if (await expandContainer.isVisible())
		await expandContainer.getByRole("button", { name: "Expand", exact: true }).click();
	await page
		.locator("button")
		.filter({ hasText: /^Grid$/ })
		.click();
	await expect(
		page.getByRole("combobox", { name: "Layout breakpoint", exact: true }),
	).toBeVisible();
	await page.getByRole("spinbutton", { name: "Gap (px)", exact: true }).fill("32");
	await expect(grid).toHaveCSS("gap", "32px");
	await page.screenshot({ path: test.info().outputPath("layout-arabic.png"), fullPage: true });
});

test("builds nested layout slots by dragging from the palette", async ({ page }) => {
	test.setTimeout(60_000);
	const slug = `puck-drag-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).click();
	await page.getByRole("textbox", { name: "Title", exact: true }).fill(slug);
	await page.getByRole("textbox", { name: "Slug", exact: true }).fill(slug);
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Expand editor", exact: true }).click();
	const frame = page.frameLocator("iframe");
	let target = frame.getByTestId("dropzone:root:default-zone");
	for (const type of ["Container", "Grid", "Column", "Stack", "Row", "Heading"]) {
		const source = page.getByTestId(`drawer-item:${type}`);
		await source.scrollIntoViewIfNeeded();
		await target.scrollIntoViewIfNeeded();
		const from = await source.boundingBox();
		const to = await target.boundingBox();
		if (!from || !to) throw new Error("Drag endpoints must be visible");
		await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
		await page.mouse.down();
		await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 30 });
		await expect(target).toHaveClass(/DropZone--isEnabled/);
		// The empty canvas can auto-fit while dragging. Drop only after the current
		// target has accepted the pointer, rather than using its pre-drag bounds.
		await expect(async () => {
			const current = await target.boundingBox();
			if (!current) throw new Error("The drop target must remain visible");
			await page.mouse.move(current.x + current.width / 2, current.y + current.height / 2, {
				steps: 5,
			});
			await expect(target).toHaveClass(/DropZone--hoveringOverArea/, { timeout: 300 });
			await expect(target).toHaveClass(/DropZone--isEnabled/, { timeout: 300 });
			// Auto-fit and scroll can move a highlighted zone while the pointer is held.
			const settled = await target.boundingBox();
			expect(settled).not.toBeNull();
			expect(Math.abs(settled!.x - current.x)).toBeLessThan(1);
			expect(Math.abs(settled!.y - current.y)).toBeLessThan(1);
			expect(Math.abs(settled!.width - current.width)).toBeLessThan(1);
			expect(Math.abs(settled!.height - current.height)).toBeLessThan(1);
		}).toPass({ timeout: 5_000 });
		await page.mouse.up();
		const inserted = target.locator(`:scope > [data-puck-component^="${type}-"]`);
		await expect(inserted).toHaveCount(1);
		if (type !== "Heading") target = inserted;
	}
	await page.getByRole("button", { name: "Publish", exact: true }).click();
	await expect(page.getByText("Published.", { exact: true })).toBeVisible();
	const published = await (
		await page.request.get(`/_emdash/api/plugins/plugin-puck/page-public?slug=${slug}`)
	).json();
	let nodes = published.data.document.data.content;
	for (const type of ["Container", "Grid", "Column", "Stack", "Row", "Heading"]) {
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe(type);
		nodes = nodes[0].props.content;
	}
});

test("native header keeps preview history and publishes the latest canvas through EmDash", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000);
	const slug = `puck-native-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).waitFor();
	const seeded = await page.request.post(`${api}publish`, {
		headers,
		data: {
			slug,
			revision: null,
			draft: { title: slug, description: "Header regression", document: semanticDocument() },
		},
	});
	expect(seeded.status()).toBe(200);
	await page.reload();
	await openVisualPage(page, slug);
	await page.getByRole("button", { name: "Expand editor", exact: true }).click();
	const frame = page.frameLocator("iframe");
	await frame.getByText("Words worth keeping.", { exact: true }).click();
	await page.getByRole("textbox", { name: "Attribution", exact: true }).fill("Native history edit");
	await page.getByRole("button", { name: "Preview draft", exact: true }).click();
	await expect(frame.locator(".puck-quote figcaption")).toHaveText("Native history edit");
	await page.getByRole("button", { name: "Edit canvas", exact: true }).click();
	await page.getByRole("button", { name: "undo", exact: true }).click();
	await expect(frame.locator(".puck-quote figcaption")).not.toHaveText("Native history edit");
	await page.getByRole("button", { name: "redo", exact: true }).click();
	await expect(frame.locator(".puck-quote figcaption")).toHaveText("Native history edit");
	// A failed save must leave a retryable editor, without changing the public snapshot.
	await page.route(`**/plugin-puck/save`, (route) => route.abort(), { times: 1 });
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByRole("alert")).toBeVisible();
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	const publicPage = await context.newPage();
	await publicPage.goto(`/visual/${slug}`);
	await expect(publicPage.locator(".puck-quote figcaption")).not.toHaveText("Native history edit");
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	let publishes = 0;
	await page.route(`**/plugin-puck/publish`, async (route) => {
		publishes++;
		await gate;
		await route.continue();
	});
	await page.getByRole("button", { name: "Publish", exact: true }).click();
	await expect(page.getByRole("button", { name: /^Publish(?: changes)?$/ })).toBeDisabled();
	await expect(page.getByRole("button", { name: /^Save draft/ })).toBeDisabled();
	await page
		.getByRole("textbox", { name: "Attribution", exact: true })
		.fill("Newer in-flight edit");
	release();
	await expect(page.getByText("Published.", { exact: true })).toBeVisible();
	expect(publishes).toBe(1);
	await publicPage.reload();
	await expect(publicPage.locator(".puck-quote figcaption")).toHaveText("Native history edit");
	await expect(frame.locator(".puck-quote figcaption")).toHaveText("Newer in-flight edit");
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
	await expect(frame.locator(".puck-quote figcaption")).toHaveText("Newer in-flight edit");
	await frame.getByText("Words worth keeping.", { exact: true }).click();
	await page
		.getByRole("textbox", { name: "Attribution", exact: true })
		.fill("Unsaved after conflict");
	await page.route(
		"**/plugin-puck/save",
		(route) =>
			route.fulfill({
				status: 401,
				contentType: "application/json",
				body: JSON.stringify({ error: "Session expired" }),
			}),
		{ times: 1 },
	);
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByRole("alert")).toBeVisible();
	await expect(frame.locator(".puck-quote figcaption")).toHaveText("Unsaved after conflict");
	const remote = (await (await page.request.get(`${api}page?slug=${slug}`, { headers })).json())
		.data;
	expect(
		(
			await page.request.post(`${api}save`, {
				headers,
				data: {
					slug,
					revision: remote.revision,
					draft: { ...remote.draft, description: "Concurrent writer" },
				},
			})
		).status(),
	).toBe(200);
	const conflict = page.waitForResponse((response) => response.url().endsWith("/plugin-puck/save"));
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	expect((await conflict).status()).toBe(409);
	await expect(frame.locator(".puck-quote figcaption")).toHaveText("Unsaved after conflict");
	await publicPage.reload();
	await expect(publicPage.locator(".puck-quote figcaption")).toHaveText("Native history edit");
	page.once("dialog", (dialog) => dialog.accept());
	await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
	await expect(frame.locator(".puck-quote figcaption")).toHaveText("Newer in-flight edit");
	await page.screenshot({ path: test.info().outputPath("native-puck-header.png"), fullPage: true });
	await page.getByRole("button", { name: "Unpublish", exact: true }).click();
	await expect(page.getByText("Unpublished. Your draft is kept.", { exact: true })).toBeVisible();
	expect((await publicPage.goto(`/visual/${slug}`))?.status()).toBe(404);
	await publicPage.close();
});

test("full-page field dialog leaves publication with the parent EmDash entry", async ({ page }) => {
	const slug = `puck-field-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).waitFor();
	const saved = await page.request.post("/_emdash/api/plugins/plugin-puck/save", {
		headers: { "X-EmDash-Request": "1" },
		data: {
			slug,
			revision: null,
			draft: { title: slug, description: "Field regression", document: semanticDocument() },
		},
	});
	expect(saved.status()).toBe(200);
	const { data } = await saved.json();
	await page.goto(`/_emdash/admin/content/puck_pages/${data.id}`);
	await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Visual page", exact: true });
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
	await expect(dialog.getByRole("button", { name: "Save draft", exact: true })).toHaveCount(0);
	await dialog.getByRole("button", { name: "Preview draft", exact: true }).click();
	await expect(dialog.getByRole("button", { name: "Edit canvas", exact: true })).toBeVisible();
	await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
	await expect(dialog).toHaveCount(0);
	expect(
		(await page.request.get(`/_emdash/api/plugins/plugin-puck/page-public?slug=${slug}`)).status(),
	).toBe(404);
});

test("native root history and inline text persist through draft and publication", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000);
	const slug = `puck-inline-${randomUUID()}`;
	test.info().annotations.push({ type: "puck-test-slug", description: slug });
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).waitFor();
	const seeded = await page.request.post(`${api}publish`, {
		headers,
		data: {
			slug,
			revision: null,
			draft: { title: slug, description: "Inline regression", document: semanticDocument() },
		},
	});
	expect(seeded.status()).toBe(200);
	await page.reload();
	await openVisualPage(page, slug);
	await page.getByRole("button", { name: "Expand editor", exact: true }).click();
	const frame = page.frameLocator("iframe");
	await page.locator(".puck-theme summary:visible").click();
	await page.getByRole("combobox", { name: "Theme preset", exact: true }).selectOption("forest");
	await expect(frame.locator(".puck-content")).toHaveCSS("background-color", "rgb(248, 250, 245)");
	await page.getByRole("button", { name: "undo", exact: true }).click();
	await expect(frame.locator(".puck-content")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
	await page.getByRole("button", { name: "redo", exact: true }).click();
	await expect(frame.locator(".puck-content")).toHaveCSS("background-color", "rgb(248, 250, 245)");
	const title = frame.locator("h1").filter({ hasText: "Semantic content" });
	await title.click();
	const plain = title.locator("[contenteditable]");
	await plain.click();
	await expect(plain).toHaveAttribute("contenteditable", "plaintext-only");
	await plain.fill("Inline title <not markup>");
	await expect(page.getByRole("textbox", { name: "Text", exact: true })).toHaveValue(
		"Inline title <not markup>",
	);
	const inline = frame.locator(".puck-rich-text .tiptap");
	await inline.click();
	await inline.fill("Inline مرحبا text");
	await inline.press("ControlOrMeta+a");
	const menu = frame.locator(".puck-richtext-menu-inline");
	await expect(menu).toBeVisible();
	await page.screenshot({ path: test.info().outputPath("inline-menu.png") });
	await menu.getByRole("button", { name: "Bold", exact: true }).click({ timeout: 10_000 });
	await expect(inline.locator("strong")).toHaveText("Inline مرحبا text");
	await menu.getByRole("button", { name: "Add or edit link", exact: true }).click();
	await menu.getByRole("textbox", { name: "Link destination", exact: true }).fill("/visual/test");
	await menu.getByRole("button", { name: "Apply link", exact: true }).click();
	await expect(inline.locator("a")).toHaveAttribute("href", "/visual/test");
	for (const [shortcut, alignment] of [
		["l", "left"],
		["r", "right"],
		["j", "justify"],
		["e", "center"],
	]) {
		await inline.press(`ControlOrMeta+Shift+${shortcut}`);
		await expect(inline.locator("p")).toHaveCSS("text-align", alignment!);
	}
	await page.getByRole("button", { name: "Preview draft", exact: true }).click();
	await expect(frame.locator(".puck-rich-text p")).toHaveCSS("text-align", "center");
	await page.getByRole("button", { name: "Edit canvas", exact: true }).click();
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
	const saved = (await (await page.request.get(`${api}page?slug=${slug}`)).json()).data;
	expect(saved.draft.document.data.root.props).toEqual({});
	expect(saved.draft.document.theme.background).toBe("#f8faf5");
	expect(
		saved.draft.document.data.content.find((node: { type: string }) => node.type === "RichText")
			.props.html,
	).toContain("text-align:center");
	const publicPage = await context.newPage();
	await publicPage.goto(`/visual/${slug}`);
	await expect(publicPage.locator(".puck-rich-text")).toContainText("Rich text starts here.");
	await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
	await expect(frame.locator(".puck-rich-text p")).toHaveCSS("text-align", "center");
	await expect(frame.locator("h1").filter({ hasText: "Inline title <not markup>" })).toBeVisible();
	await page.getByRole("button", { name: "Publish", exact: true }).click();
	await expect(page.getByText("Published.", { exact: true })).toBeVisible();
	await publicPage.reload();
	await expect(publicPage.locator(".puck-rich-text p")).toHaveCSS("text-align", "center");
	await expect(publicPage.locator(".puck-rich-text strong a, .puck-rich-text a strong")).toHaveText(
		"Inline مرحبا text",
	);
	await expect(publicPage.locator(".puck-content")).toHaveCSS(
		"background-color",
		"rgb(248, 250, 245)",
	);
	await expect(
		publicPage.getByRole("heading", { name: "Inline title <not markup>", exact: true }),
	).toBeVisible();
	await publicPage.close();
});

test("native extension fields, resolvers and read-only controls survive the host boundary", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/puck-native-fixture");
	await expect(
		page.getByRole("heading", { name: "Native extension verification", exact: true }),
	).toBeVisible();
	const frame = page.frameLocator("iframe");
	const outline = page.getByRole("navigation").getByText("Outline", { exact: true });
	await outline.click();
	await page
		.locator("button")
		.filter({ hasText: /^Native extension probe$/ })
		.click();
	await expect(page.getByRole("textbox", { name: /^Resolved title/ })).toHaveAttribute(
		"readonly",
		"",
	);
	await expect(page.getByRole("textbox", { name: "Managed value", exact: true })).toBeDisabled();
	await expect(page.getByRole("button", { name: "Duplicate", exact: true })).toHaveCount(0);
	await page.getByText("Detailed", { exact: true }).filter({ visible: true }).click();
	await expect(page.getByRole("radio", { name: "Detailed", exact: true })).toBeChecked();
	await page.getByRole("textbox", { name: "Prefix", exact: true }).fill("Selected");
	await page.getByRole("button", { name: "Alpha resource", exact: true }).click();
	await page.getByRole("searchbox", { name: "Search", exact: true }).fill("Beta");
	await page.getByRole("button", { name: "Search", exact: true }).click();
	await expect(page.getByRole("cell", { name: "Alpha resource", exact: true })).toHaveCount(0);
	await page.getByRole("cell", { name: "Beta resource", exact: true }).click();
	await expect(
		frame.getByRole("heading", { name: "Selected: Beta resource", exact: true }),
	).toBeVisible();
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	const saved = JSON.parse(await page.getByTestId("saved-document").innerText());
	expect(saved.data.content[0].props).toMatchObject({
		variant: "detail",
		reference: { id: "beta", title: "Beta resource" },
		resolved: "Selected: Beta resource",
		locked: "Managed by the server",
	});
	await page.getByRole("button", { name: "Reload fixture", exact: true }).click();
	await expect(
		frame.getByRole("heading", { name: "Selected: Beta resource", exact: true }),
	).toBeVisible();
	await expect(
		page.getByRole("region", { name: "Validated public rendering", exact: true }),
	).toContainText("Selected: Beta resource");
	await page.getByRole("navigation").getByText("Extension inspector", { exact: true }).click();
	await expect(page.getByText("Trusted native plugin is active.", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Lock editor", exact: true }).click();
	await expect(page.getByRole("button", { name: "Save draft", exact: true })).toBeDisabled();
	await outline.click();
	await page
		.locator("button")
		.filter({ hasText: /^Image$/ })
		.click();
	await expect(
		page.getByRole("button", { name: "Choose from media library", exact: true }),
	).toBeDisabled();
	await expect(page.locator(".puck-appearance input").first()).toBeDisabled();
	await page
		.locator("button")
		.filter({ hasText: /^Grid$/ })
		.click();
	await expect(page.getByRole("spinbutton", { name: "Grid columns", exact: true })).toBeDisabled();
	await page.keyboard.press("Delete");
	await expect(frame.locator('[data-puck-component="native-grid"]')).toBeVisible();
	await page.getByRole("button", { name: "Page", exact: true }).click();
	await page.locator(".puck-theme summary:visible").click();
	await expect(page.getByRole("combobox", { name: "Theme preset", exact: true })).toBeDisabled();
	await expect(page.getByRole("button", { name: "undo", exact: true })).toBeDisabled();
	await page.keyboard.press("ControlOrMeta+z");
	await expect(
		frame.getByRole("heading", { name: "Selected: Beta resource", exact: true }),
	).toBeVisible();
	expect(JSON.parse(await page.getByTestId("saved-document").innerText())).toEqual(saved);
	await page.getByRole("button", { name: "Enable editing", exact: true }).click();
	await page.getByRole("button", { name: "Switch to RTL", exact: true }).click();
	await expect(page.locator("section.puck-admin")).toHaveAttribute("dir", "rtl");
	await outline.click();
	await page
		.locator("button")
		.filter({ hasText: /^Native extension probe$/ })
		.click();
	await page.getByRole("textbox", { name: "Prefix", exact: true }).fill("مرحبا");
	await expect(
		frame.getByRole("heading", { name: "مرحبا: Beta resource", exact: true }),
	).toBeVisible();
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await page.setViewportSize({ width: 420, height: 900 });
	await page.getByRole("textbox", { name: "Prefix", exact: true }).fill("Mobile مرحبا");
	await page.getByRole("button", { name: "Toggle menu bar", exact: true }).click();
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	await expect(
		page.getByRole("region", { name: "Validated public rendering", exact: true }),
	).toContainText("Mobile مرحبا: Beta resource");
	await page.screenshot({
		path: test.info().outputPath("native-extension-mobile-rtl.png"),
		fullPage: true,
	});
});
