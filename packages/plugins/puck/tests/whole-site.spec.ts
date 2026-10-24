import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";
import { emptyPageSeo } from "../src/core/seo.js";
import { starterSection, type SiteKind, type SiteSection } from "../src/core/site.js";
import { THEME_PRESETS } from "../src/core/theme.js";

const api = "/_emdash/api/plugins/plugin-puck/";
const headers = { "X-EmDash-Request": "1" };
async function read(page: Page, route: string) {
	const response = await page.request.get(api + route);
	expect(response.status(), await response.text()).toBe(200);
	return (await response.json()).data;
}
async function write(page: Page, route: string, data: unknown) {
	const response = await page.request.post(api + route, { headers, data });
	expect(response.status(), await response.text()).toBe(200);
	return (await response.json()).data;
}

test("whole-site homepage, nested routes, shared menus, themes, private preview and discovery survive rollback", async ({
	page,
	browser,
	context,
}) => {
	test.setTimeout(240_000);
	page.setDefaultTimeout(15000);
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await expect(page.getByRole("heading", { name: "Visual Pages", exact: true })).toBeVisible({
		timeout: 30000,
	});
	expect((await read(page, "capabilities")).routing.allowHomepage).toBe(true);
	await write(page, "setup-discovery", {});
	const originalPage = await read(page, "page?slug=test");
	const originals = {} as Record<SiteKind, SiteSection>;
	for (const kind of ["header", "footer", "theme"] as const)
		originals[kind] = await read(page, `site-section?kind=${kind}`);
	const suffix = randomUUID();
	const homeSlug = `stage2-home-${suffix}`;
	const nestedSlug = `stage2-guide-${suffix}`;
	const path = `/stage2-${suffix}/guide`;
	const renamed = `/stage2-${suffix}/handbook`;
	const menu = `stage2-${suffix}`;
	const created = await page.request.post("/_emdash/api/menus", {
		headers,
		data: { name: menu, label: "Stage 2 navigation" },
	});
	expect(created.status()).toBe(201);
	for (const [label, customUrl] of [
		["Home", "/"],
		["Field guide", path],
	]) {
		const item = await page.request.post(`/_emdash/api/menus/${menu}/items`, {
			headers,
			data: { type: "custom", label, customUrl },
		});
		expect(item.status()).toBe(201);
	}
	const visitorContext = await browser.newContext();
	const visitor = await visitorContext.newPage();
	const preview = await context.newPage();
	let homeId: string | undefined;
	let nestedId: string | undefined;
	try {
		for (const kind of ["header", "footer", "theme"] as const) {
			const document = starterSection(kind);
			if (kind === "theme") document.theme = { ...THEME_PRESETS.light };
			else {
				document.theme.site = true;
				document.data.content =
					kind === "header"
						? [
								{
									type: "Navigation",
									props: {
										id: "site-navigation",
										menu,
										label: "Stage 2 navigation",
										mobileLabel: "Site menu",
										layout: "horizontal",
									},
								},
							]
						: [{ type: "Text", props: { id: "site-footer", text: "Stage 2 shared footer" } }];
			}
			const saved = await write(page, "site-save", {
				kind,
				revision: originals[kind].revision,
				document,
			});
			await write(page, "site-publish", { kind, revision: saved.revision });
		}
		const document = emptyDocument();
		document.theme.site = true;
		document.data.content = [
			{ type: "Heading", props: { id: "title", level: "h1", text: "Copperfinch whole-site home" } },
		];
		const home = await write(page, "publish", {
			slug: homeSlug,
			revision: null,
			draft: {
				title: "Copperfinch home",
				description: "Whole-site acceptance",
				path: "/",
				shell: "shared",
				document,
				seo: emptyPageSeo(),
			},
		});
		homeId = home.id;
		document.data.content[0]!.props.text = "Copperfinch field guide";
		let nested = await write(page, "publish", {
			slug: nestedSlug,
			revision: null,
			draft: {
				title: "Copperfinch guide",
				description: "Guide description",
				path,
				shell: "shared",
				document,
				seo: { ...emptyPageSeo(), title: "Copperfinch guide SEO" },
			},
		});
		nestedId = nested.id;
		await visitor.goto("/");
		await expect(
			visitor.getByRole("heading", { name: "Copperfinch whole-site home", exact: true }),
		).toBeVisible();
		await expect(visitor.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			"http://localhost:4321/",
		);
		await visitor.getByRole("link", { name: "Field guide", exact: true }).click();
		await expect(visitor).toHaveURL(`http://localhost:4321${path}`);
		await expect(visitor.getByText("Stage 2 shared footer", { exact: true })).toBeVisible();
		await expect(visitor).toHaveTitle(/Copperfinch guide SEO/);
		await page.reload();
		await page.getByRole("button", { name: "Copperfinch guide", exact: true }).click();
		await page.getByRole("textbox", { name: "Draft URL path", exact: true }).fill(renamed);
		await page
			.getByRole("textbox", { name: "SEO title", exact: true })
			.fill("Private copperfinch SEO");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		nested = await read(page, `page?id=${nested.id}`);
		expect(nested.draft.path).toBe(renamed);
		expect((await visitorContext.request.get(`http://localhost:4321${renamed}`)).status()).toBe(
			404,
		);
		await visitor.reload();
		await expect(visitor).toHaveTitle(/Copperfinch guide SEO/);
		const previewUrl = `/_emdash/puck-preview/${nested.id}?shared=draft`;
		const denied = await visitorContext.request.get(`http://localhost:4321${previewUrl}`, {
			maxRedirects: 0,
		});
		expect(denied.status()).toBe(401);
		expect(denied.headers()["cache-control"]).toContain("no-store");
		const previewResponse = await preview.goto(previewUrl);
		expect(previewResponse?.headers()["x-robots-tag"]).toContain("noindex");
		expect(previewResponse?.headers()["cache-control"]).toContain("no-store");
		await expect(preview).toHaveTitle(/Private copperfinch SEO/);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		const redirect = await visitorContext.request.get(`http://localhost:4321${path}?from=old`, {
			maxRedirects: 0,
		});
		expect(redirect.status()).toBe(301);
		expect(redirect.headers().location).toBe(`${renamed}?from=old`);
		await visitor.goto("/");
		await visitor.getByRole("link", { name: "Field guide", exact: true }).click();
		await expect(visitor).toHaveURL(`http://localhost:4321${renamed}`);
		const search = await visitorContext.request.get(
			"http://localhost:4321/_emdash/api/search?q=Copperfinch&collections=puck_pages",
		);
		const results = (await search.json()).data.items;
		expect(results.find((item: { id: string }) => item.id === home.id)?.url).toBe("/");
		expect(results.find((item: { id: string }) => item.id === nested.id)?.url).toBe(renamed);
		const sitemap = await (
			await visitorContext.request.get("http://localhost:4321/sitemap-puck_pages.xml")
		).text();
		expect(sitemap).toContain("<loc>http://localhost:4321/</loc>");
		expect(sitemap).toContain(`<loc>http://localhost:4321${renamed}</loc>`);
		expect(sitemap).not.toContain(`<loc>http://localhost:4321${path}</loc>`);
		const beforeTheme = await read(page, `page?id=${nested.id}`);
		await page.goto("/_emdash/admin/plugins/plugin-puck/theme");
		await page.getByText("Page theme", { exact: true }).click();
		await page.getByRole("combobox", { name: "Theme preset", exact: true }).selectOption("dark");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Theme draft saved.", { exact: true })).toBeVisible();
		await visitor.reload();
		await expect(visitor.locator("main .puck-content")).toHaveCSS(
			"background-color",
			"rgb(255, 255, 255)",
		);
		await page.getByRole("button", { name: "Review theme publication", exact: true }).click();
		const impact = page.getByRole("region", { name: "Affected published pages" });
		await expect(impact).toContainText("Copperfinch home");
		await expect(impact).toContainText("Copperfinch guide");
		await impact.getByRole("button", { name: "Confirm theme publication", exact: true }).click();
		await expect(page.getByText("Global theme published.", { exact: true })).toBeVisible();
		await visitor.reload();
		for (const selector of [
			"main .puck-content",
			"header[data-puck-site] .puck-content",
			"footer[data-puck-site] .puck-content",
		])
			await expect(visitor.locator(selector)).toHaveCSS("background-color", "rgb(17, 24, 39)");
		expect(await read(page, `page?id=${nested.id}`)).toEqual(beforeTheme);
		await visitor.setViewportSize({ width: 390, height: 844 });
		const toggle = visitor.getByRole("button", { name: "Site menu", exact: true });
		await toggle.focus();
		await visitor.keyboard.press("Enter");
		await expect(toggle).toHaveAttribute("aria-expanded", "true");
		await visitor.keyboard.press("Tab");
		await expect(
			visitor
				.getByRole("navigation", { name: "Stage 2 navigation" })
				.getByRole("link", { name: "Home", exact: true }),
		).toBeFocused();
		await visitor.keyboard.press("Escape");
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await expect(toggle).toBeFocused();
		expect(
			await visitor.locator('script[src*="puckeditor"],script[src*="VisualPages"]').count(),
		).toBe(0);
		expect(await read(page, "page?slug=test")).toEqual(originalPage);
		if (process.env.RETENTION_OUTPUT)
			await writeFile(
				join(process.env.RETENTION_OUTPUT, "whole-site-result.json"),
				JSON.stringify(
					{ homeId, nestedId, homeSlug, nestedSlug, menu, path, renamed, originals },
					null,
					2,
				),
			);
	} finally {
		for (const id of [homeId, nestedId])
			if (id) {
				const current = await read(page, `page?id=${id}`);
				if (current.published) await write(page, "unpublish", { id, revision: current.revision });
			}
		for (const kind of ["header", "footer", "theme"] as const) {
			let current = await read(page, `site-section?kind=${kind}`);
			const original = originals[kind];
			if (original.published) {
				current = await write(page, "site-save", {
					kind,
					revision: current.revision,
					document: original.published,
				});
				current = await write(page, "site-publish", { kind, revision: current.revision });
			} else if (current.published)
				current = await write(page, "site-unpublish", { kind, revision: current.revision });
			const restored = await write(page, "site-save", {
				kind,
				revision: current.revision,
				document: original.draft,
			});
			expect(restored.draft).toEqual(original.draft);
			expect(restored.published).toEqual(original.published);
		}
		expect((await visitorContext.request.get("http://localhost:4321/")).status()).toBe(404);
		expect((await visitorContext.request.get(`http://localhost:4321${path}`)).status()).toBe(404);
		expect(await read(page, "page?slug=test")).toEqual(originalPage);
		await preview.close();
		await visitorContext.close();
	}
});
