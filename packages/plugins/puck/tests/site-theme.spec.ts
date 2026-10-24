import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";
import { starterSection } from "../src/core/site.js";
const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };
async function read(page: Page, path: string) {
	const r = await page.request.get(api + path);
	expect(r.status(), await r.text()).toBe(200);
	return (await r.json()).data;
}
async function write(page: Page, path: string, data: unknown) {
	const r = await page.request.post(api + path, { headers, data });
	expect(r.status(), await r.text()).toBe(200);
	return (await r.json()).data;
}
test("EmDash menus and theme publication preserve page drafts and support keyboard navigation and rollback", async ({
	page,
	browser,
}) => {
	test.setTimeout(180000);
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/theme");
	await expect(page.getByRole("heading", { name: "Global theme", exact: true })).toBeVisible({
		timeout: 30000,
	});
	const menuName = `puck-${randomUUID()}`;
	const create = await page.request.post("/_emdash/api/menus", {
		headers,
		data: { name: menuName, label: "Task 19 menu" },
	});
	expect(create.status(), await create.text()).toBe(201);
	const parent = await page.request.post(`/_emdash/api/menus/${menuName}/items`, {
		headers,
		data: { type: "custom", label: "About navigation", customUrl: "/visual/test" },
	});
	expect(parent.status()).toBe(201);
	const parentId = (await parent.json()).data.id;
	const child = await page.request.post(`/_emdash/api/menus/${menuName}/items`, {
		headers,
		data: { type: "custom", label: "Nested contact", customUrl: "/contact", parentId },
	});
	expect(child.status()).toBe(201);
	const originalHeader = await read(page, "site-section?kind=header");
	const originalFooter = await read(page, "site-section?kind=footer");
	const header = starterSection("header");
	header.theme.site = true;
	header.data.content = [
		{
			type: "Navigation",
			props: {
				id: "shared-nav",
				menu: menuName,
				label: "Header navigation",
				mobileLabel: "Header menu",
				layout: "horizontal",
			},
		},
	];
	const headerSaved = await write(page, "site-save", {
		kind: "header",
		revision: originalHeader.revision,
		document: header,
	});
	const headerLive = await write(page, "site-publish", {
		kind: "header",
		revision: headerSaved.revision,
	});
	const privateHeader = structuredClone(header);
	privateHeader.data.content.push({
		type: "Text",
		props: { id: "private-header", text: "Private shared header" },
	});
	const headerStaged = await write(page, "site-save", {
		kind: "header",
		revision: headerLive.revision,
		document: privateHeader,
	});
	const footer = starterSection("footer");
	footer.theme.background = "#ffffff";
	const footerSaved = await write(page, "site-save", {
		kind: "footer",
		revision: originalFooter.revision,
		document: footer,
	});
	await write(page, "site-publish", { kind: "footer", revision: footerSaved.revision });
	const doc = emptyDocument();
	doc.theme.site = true;
	doc.data.content = [
		{
			type: "Navigation",
			props: {
				id: "nav",
				menu: menuName,
				label: "Site navigation",
				mobileLabel: "Open menu",
				layout: "horizontal",
			},
		},
		{ type: "Hero", props: { id: "hero", title: "Theme consumer", text: "Saved body" } },
	];
	const slug = `puck-theme-${randomUUID()}`;
	const initial = await write(page, "publish", {
		slug,
		revision: null,
		draft: {
			title: slug,
			description: "Theme acceptance",
			path: `/${slug}`,
			shell: "shared",
			document: doc,
		},
	});
	const staged = await write(page, "save", {
		id: initial.id,
		revision: initial.revision,
		draft: { ...initial.draft, title: "Private title" },
	});
	const anonymous = await browser.newContext();
	const visitor = await anonymous.newPage();
	const oldTheme = await read(page, "site-section?kind=theme");
	const publicBefore = await read(page, "page?slug=test");
	try {
		await visitor.goto(`/${slug}`);
		await expect(
			visitor
				.getByRole("navigation", { name: "Site navigation" })
				.getByRole("link", { name: "Nested contact" }),
		).toBeVisible();
		const canvas = visitor.locator("main .puck-content");
		await expect(canvas).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
		await page.getByText("Page theme", { exact: true }).click();
		await page.getByRole("textbox", { name: "Text color", exact: true }).fill("#");
		await expect(
			page.getByText("Enter complete six-digit colors to update the preview.", { exact: true }),
		).toBeVisible();
		await page.getByRole("combobox", { name: "Theme preset", exact: true }).selectOption("dark");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Theme draft saved.", { exact: true })).toBeVisible();
		await visitor.reload();
		await expect(canvas).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
		await page.getByRole("button", { name: "Review theme publication", exact: true }).click();
		const impact = page.getByRole("region", { name: "Affected published pages" });
		await expect(impact).toContainText(slug);
		await impact.getByRole("button", { name: "Preview with theme" }).click();
		await expect(page.getByRole("heading", { name: "Theme consumer", exact: true })).toBeVisible();
		await impact.getByRole("button", { name: "Confirm theme publication", exact: true }).click();
		await expect(page.getByText("Global theme published.", { exact: true })).toBeVisible();
		const darkRevision = (await read(page, "site-history?kind=theme")).items[0].id;
		await visitor.reload();
		await expect(canvas).toHaveCSS("background-color", "rgb(17, 24, 39)");
		await expect(visitor.locator("header[data-puck-site=header] .puck-content")).toHaveCSS(
			"background-color",
			"rgb(17, 24, 39)",
		);
		await expect(visitor.locator("footer[data-puck-site=footer] .puck-content")).toHaveCSS(
			"background-color",
			"rgb(255, 255, 255)",
		);
		await expect(visitor.getByText("Private shared header", { exact: true })).toHaveCount(0);
		expect(await read(page, `page?id=${initial.id}`)).toEqual(staged);
		expect(await read(page, "site-section?kind=header")).toEqual(headerStaged);
		await visitor.setViewportSize({ width: 375, height: 800 });
		const toggle = visitor.getByRole("button", { name: "Open menu", exact: true });
		await expect(toggle).toBeVisible();
		await expect(
			visitor
				.getByRole("navigation", { name: "Site navigation", exact: true })
				.getByRole("link", { name: "Nested contact" }),
		).toBeHidden();
		await toggle.focus();
		await visitor.keyboard.press("Enter");
		await expect(toggle).toHaveAttribute("aria-expanded", "true");
		await visitor.keyboard.press("Tab");
		await expect(
			visitor
				.getByRole("navigation", { name: "Site navigation", exact: true })
				.getByRole("link", { name: "About navigation" }),
		).toBeFocused();
		await visitor.keyboard.press("Escape");
		await expect(toggle).toBeFocused();
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await visitor.setViewportSize({ width: 1280, height: 900 });
		await expect(
			visitor
				.getByRole("navigation", { name: "Site navigation", exact: true })
				.getByRole("link", { name: "Nested contact" }),
		).toBeVisible();
		const update = await page.request.put(`/_emdash/api/menus/${menuName}/items/${parentId}`, {
			headers,
			data: { label: "Updated navigation" },
		});
		expect(update.status(), await update.text()).toBe(200);
		await visitor.reload();
		await expect(
			visitor
				.getByRole("navigation", { name: "Site navigation", exact: true })
				.getByRole("link", { name: "Updated navigation" }),
		).toBeVisible();
		expect(await read(page, `page?id=${initial.id}`)).toEqual(staged);
		expect(await read(page, "site-section?kind=header")).toEqual(headerStaged);
		await page.getByRole("combobox", { name: "Theme preset", exact: true }).selectOption("forest");
		await page.getByRole("button", { name: "Review theme publication", exact: true }).click();
		await impact.getByRole("button", { name: "Confirm theme publication", exact: true }).click();
		await visitor.reload();
		await expect(canvas).toHaveCSS("background-color", "rgb(248, 250, 245)");
		await page.getByText("Theme revision history", { exact: true }).click();
		await page
			.getByRole("combobox", { name: "Saved revision", exact: true })
			.selectOption(darkRevision);
		await page.getByRole("button", { name: "Restore theme to draft", exact: true }).click();
		await expect(
			page.getByText("Theme revision restored to draft. Review before publishing.", {
				exact: true,
			}),
		).toBeVisible();
		await visitor.reload();
		await expect(canvas).toHaveCSS("background-color", "rgb(248, 250, 245)");
		await page.getByRole("button", { name: "Review theme publication", exact: true }).click();
		await impact.getByRole("button", { name: "Confirm theme publication", exact: true }).click();
		await visitor.reload();
		await expect(canvas).toHaveCSS("background-color", "rgb(17, 24, 39)");
		await expect(visitor.locator("header[data-puck-site=header] .puck-content")).toHaveCSS(
			"background-color",
			"rgb(17, 24, 39)",
		);
		await expect(visitor.locator("footer[data-puck-site=footer] .puck-content")).toHaveCSS(
			"background-color",
			"rgb(255, 255, 255)",
		);
		await expect(visitor.getByText("Private shared header", { exact: true })).toHaveCount(0);
		await page.getByRole("button", { name: "Review unpublish", exact: true }).click();
		await impact.getByRole("button", { name: "Confirm theme unpublish", exact: true }).click();
		await visitor.reload();
		await expect(canvas).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
		expect(await read(page, "page?slug=test")).toEqual(publicBefore);
		await page.screenshot({ path: test.info().outputPath("global-theme.png"), fullPage: true });
	} finally {
		const current = await read(page, `page?id=${initial.id}`);
		await write(page, "delete", { id: initial.id, revision: current.revision });
		let theme = await read(page, "site-section?kind=theme");
		if (theme.published)
			theme = await write(page, "site-unpublish", { kind: "theme", revision: theme.revision });
		theme = await write(page, "site-save", {
			kind: "theme",
			revision: theme.revision,
			document: oldTheme.published ?? oldTheme.draft ?? starterSection("theme"),
		});
		if (oldTheme.published) {
			theme = await write(page, "site-publish", { kind: "theme", revision: theme.revision });
			await write(page, "site-save", {
				kind: "theme",
				revision: theme.revision,
				document: oldTheme.draft,
			});
		}
		for (const [kind, original] of [
			["header", originalHeader],
			["footer", originalFooter],
		] as const) {
			let currentSection = await read(page, `site-section?kind=${kind}`);
			if (currentSection.published)
				currentSection = await write(page, "site-unpublish", {
					kind,
					revision: currentSection.revision,
				});
			currentSection = await write(page, "site-save", {
				kind,
				revision: currentSection.revision,
				document: original.published ?? original.draft,
			});
			if (original.published) {
				currentSection = await write(page, "site-publish", {
					kind,
					revision: currentSection.revision,
				});
				await write(page, "site-save", {
					kind,
					revision: currentSection.revision,
					document: original.draft,
				});
			}
		}
		await anonymous.close();
	}
});

test("native root history preserves global-theme opt-in and local fallback values", async ({
	page,
}) => {
	await page.goto(
		"/_emdash/api/auth/dev-bypass?redirect=" +
			encodeURIComponent("/_emdash/puck-native-fixture?suite=acceptance"),
	);
	await expect(page.getByRole("heading", { name: "Native acceptance verification" })).toBeVisible({
		timeout: 30000,
	});
	const current = async () => JSON.parse(await page.getByTestId("current-document").innerText());
	const original = (await current()).theme;
	await page.locator(".puck-theme summary:visible").click();
	await page.getByRole("checkbox", { name: "Use published global theme", exact: true }).check();
	await expect.poll(async () => (await current()).theme.site).toBe(true);
	await expect(page.getByRole("combobox", { name: "Theme preset", exact: true })).toBeDisabled();
	await page.getByRole("button", { name: "undo", exact: true }).click();
	await expect.poll(async () => (await current()).theme).toEqual(original);
	await page.getByRole("button", { name: "redo", exact: true }).click();
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	const saved = JSON.parse(await page.getByTestId("saved-document").innerText());
	expect(saved.theme).toEqual({ ...original, site: true });
});
