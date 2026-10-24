import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";
import { starterSection, type SiteKind, type SiteSection } from "../src/core/site.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };
async function read(page: Page, route: string) {
	const response = await page.request.get(api + route);
	expect(response.status()).toBe(200);
	return (await response.json()).data;
}
async function write(page: Page, route: string, data: unknown) {
	const response = await page.request.post(api + route, { headers, data });
	expect(response.status(), await response.text()).toBe(200);
	return (await response.json()).data;
}

test("shared header and footer publication updates opted-in pages while preserving drafts, shells and URLs", async ({
	page,
	browser,
	context,
}) => {
	test.setTimeout(180_000);
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/site");
	await expect(
		page.getByRole("heading", { name: "Shared site sections", exact: true }),
	).toBeVisible({ timeout: 30_000 });
	const originals: Record<Exclude<SiteKind, "theme">, SiteSection> = {
		header: await read(page, "site-section?kind=header"),
		footer: await read(page, "site-section?kind=footer"),
	};
	const slugs = [`puck-site-${randomUUID()}`, `puck-site-${randomUUID()}`];
	const existing = await read(page, "page?slug=test");
	const anonymous = await browser.newContext();
	const visitor = await anonymous.newPage();
	try {
		for (const kind of ["header", "footer"] as const) {
			const current = originals[kind];
			if (current.published)
				await write(page, "site-unpublish", { kind, revision: current.revision });
			const latest = await read(page, `site-section?kind=${kind}`);
			await write(page, "site-save", {
				kind,
				revision: latest.revision,
				document: starterSection(kind),
			});
		}
		for (const slug of slugs)
			await write(page, "publish", {
				slug,
				revision: null,
				draft: {
					title: slug,
					description: "Shared section acceptance",
					shell: "shared",
					path: `/${slug}`,
					document: emptyDocument(),
				},
			});
		const before = await read(page, `page?slug=${slugs[0]}`);
		await page.reload();
		const frame = page.frameLocator("iframe");
		await frame.getByText("Your site name", { exact: true }).click();
		await page.getByRole("textbox", { name: "Text", exact: true }).fill("Shared header live");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Section draft saved.", { exact: true })).toBeVisible();
		await expect(page.getByRole("button", { name: "undo", exact: true })).toBeEnabled();
		await page.getByRole("button", { name: "undo", exact: true }).click();
		await expect(frame.getByText("Your site name", { exact: true })).toBeVisible();
		await page.getByRole("button", { name: "redo", exact: true }).click();
		await expect(frame.getByText("Shared header live", { exact: true })).toBeVisible();
		await visitor.goto(`/${slugs[0]}`);
		await expect(visitor.getByText("Shared header live", { exact: true })).toHaveCount(0);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		const impact = page.getByRole("region", { name: "Affected published pages", exact: true });
		await expect(impact).toContainText("Affected published pages: 2");
		await expect(impact.getByRole("link")).toHaveCount(2);
		await impact.getByRole("button", { name: "Cancel", exact: true }).click();
		expect((await read(page, "site-public")).header).toBeNull();
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await impact.getByRole("button", { name: "Confirm section publication", exact: true }).click();
		await expect(page.getByText("Shared section published.", { exact: true })).toBeVisible();
		const history = await read(page, "site-history?kind=header");
		const liveRevision = history.items[0].id;
		for (const slug of slugs) {
			await visitor.goto(`/${slug}`);
			await expect(visitor.locator("header[data-puck-site=header]")).toHaveText(
				"Shared header live",
			);
			await expect(visitor.locator("header.site-header")).toHaveCount(0);
		}
		expect(await read(page, `page?slug=${slugs[0]}`)).toEqual(before);
		await frame.getByText("Shared header live", { exact: true }).click();
		await page.getByRole("textbox", { name: "Text", exact: true }).fill("Private header change");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Section draft saved.", { exact: true })).toBeVisible();
		await visitor.reload();
		await expect(visitor.locator("header[data-puck-site=header]")).toHaveText("Shared header live");
		await page.getByText("Section revision history", { exact: true }).click();
		await page
			.getByRole("combobox", { name: "Saved revision", exact: true })
			.selectOption(liveRevision);
		await page.getByRole("button", { name: "Restore section to draft", exact: true }).click();
		await expect(
			page.getByText("Section revision restored to draft. Review before publishing.", {
				exact: true,
			}),
		).toBeVisible();
		await expect(frame.getByText("Shared header live", { exact: true })).toBeVisible();
		await page.getByRole("combobox", { name: "Section", exact: true }).selectOption("footer");
		await frame.getByText("Your footer text", { exact: true }).click();
		await page.getByRole("textbox", { name: "Text", exact: true }).fill("Shared footer live");
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await impact.getByRole("button", { name: "Confirm section publication", exact: true }).click();
		await expect(page.getByText("Shared section published.", { exact: true })).toBeVisible();
		await visitor.reload();
		await expect(visitor.locator("footer[data-puck-site=footer]")).toHaveText("Shared footer live");
		await visitor.setViewportSize({ width: 375, height: 812 });
		expect(await visitor.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true,
		);
		await visitor.screenshot({
			path: test.info().outputPath("shared-shell-mobile.png"),
			fullPage: true,
		});
		await page.goto("/_emdash/admin/plugins/plugin-puck/pages");
		const open = page.getByRole("button", { name: slugs[0], exact: true });
		await expect(async () => {
			if (await open.isVisible()) return;
			const more = page.getByRole("button", { name: "More pages", exact: true });
			if (await more.isVisible()) await more.click();
			await expect(open).toBeVisible({ timeout: 500 });
		}).toPass({ timeout: 20_000 });
		await open.click();
		await page.getByRole("combobox", { name: "Page layout", exact: true }).selectOption("blank");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		await visitor.goto(`/${slugs[0]}`);
		await expect(visitor.locator("header[data-puck-site=header]")).toHaveText("Shared header live");
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		await visitor.reload();
		await expect(visitor.locator("header,footer")).toHaveCount(0);
		expect((await read(page, "site-usage")).total).toBe(1);
		const redirect = await visitor.request.get(`/visual/${slugs[0]}`, { maxRedirects: 0 });
		expect(redirect.status()).toBe(301);
		expect(redirect.headers().location).toBe(`/${slugs[0]}`);
		await context.addCookies([
			{ name: "emdash-locale", value: "ar", domain: "localhost", path: "/_emdash" },
		]);
		await page.goto("/_emdash/admin/plugins/plugin-puck/site");
		await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
		await expect(page.getByRole("button", { name: "Save draft", exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Review unpublish", exact: true }).click();
		await expect(impact).toContainText("Affected published pages: 1");
		await page.screenshot({
			path: test.info().outputPath("shared-section-arabic.png"),
			fullPage: true,
		});
		await impact.getByRole("button", { name: "Confirm section unpublish", exact: true }).click();
		await expect(
			page.getByText("Shared section unpublished. Draft kept.", { exact: true }),
		).toBeVisible();
		await visitor.goto(`/${slugs[1]}`);
		await expect(visitor.locator("header")).toHaveCount(0);
		await expect(visitor.locator("footer[data-puck-site=footer]")).toHaveText("Shared footer live");
		expect(await read(page, "page?slug=test")).toEqual(existing);
		await visitor.goto("/visual/test");
		await expect(visitor.locator("header.site-header")).toBeVisible();
	} finally {
		await anonymous.close();
		for (const slug of slugs) {
			const response = await page.request.get(`${api}page?slug=${slug}`);
			if (response.ok()) {
				const current = (await response.json()).data;
				await write(page, "delete", { id: current.id, revision: current.revision });
			}
		}
		for (const kind of ["header", "footer"] as const) {
			let current = await read(page, `site-section?kind=${kind}`);
			const original = originals[kind];
			if (current.published)
				current = await write(page, "site-unpublish", { kind, revision: current.revision });
			if (original.published) {
				current = await write(page, "site-save", {
					kind,
					revision: current.revision,
					document: original.published,
				});
				current = await write(page, "site-publish", { kind, revision: current.revision });
			}
			await write(page, "site-save", {
				kind,
				revision: current.revision,
				document: original.draft,
			});
		}
	}
});
