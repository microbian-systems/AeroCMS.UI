import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";
import { starterSection, type SiteKind, type SiteSection } from "../src/core/site.js";
import { THEME_PRESETS } from "../src/core/theme.js";

const api = "/_emdash/api/plugins/plugin-puck/";
async function read(page: Page, path: string) {
	const response = await page.request.get(api + path, { timeout: 30000 });
	expect(response.status(), await response.text()).toBe(200);
	return (await response.json()).data;
}
async function write(page: Page, path: string, data: unknown) {
	const response = await page.request.post(api + path, {
		headers: { "X-EmDash-Request": "1" },
		data,
		timeout: 30000,
	});
	expect(response.status(), await response.text()).toBe(200);
	return (await response.json()).data;
}

test("full-page preview composes private drafts without changing live pages, shared content or URLs", async ({
	page,
	context,
	browser,
}) => {
	test.setTimeout(180000);
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await expect(page.getByRole("heading", { name: "Visual Pages", exact: true })).toBeVisible({
		timeout: 30000,
	});
	const originals = {} as Record<SiteKind, SiteSection>;
	for (const kind of ["header", "footer", "theme"] as const)
		originals[kind] = await read(page, `site-section?kind=${kind}`);
	const existing = await read(page, "page?slug=test");
	const slug = `preview-${randomUUID()}`;
	const visitorContext = await browser.newContext();
	const preview = await context.newPage();
	try {
		for (const kind of ["header", "footer", "theme"] as const) {
			const document = starterSection(kind);
			if (kind === "theme") document.theme = { ...THEME_PRESETS.light };
			else
				document.data.content = [
					{ type: "Text", props: { id: `${kind}-text`, text: `Published ${kind}` } },
				];
			let state = await write(page, "site-save", {
				kind,
				revision: originals[kind].revision,
				document,
			});
			state = await write(page, "site-publish", { kind, revision: state.revision });
			if (kind === "theme") document.theme = { ...THEME_PRESETS.dark };
			else document.data.content[0].props.text = `Private ${kind}`;
			await write(page, "site-save", { kind, revision: state.revision, document });
		}
		const document = emptyDocument();
		document.theme.site = true;
		document.data.content = [
			{ type: "Text", props: { id: "body", text: "Published page body" } },
			{
				type: "Navigation",
				props: {
					id: "nav",
					menu: "primary",
					label: "Preview navigation",
					mobileLabel: "Menu",
					layout: "horizontal",
				},
			},
		];
		let saved = await write(page, "publish", {
			slug,
			revision: null,
			draft: { title: slug, description: "", path: `/${slug}`, shell: "shared", document },
		});
		document.data.content[0].props.text = "Private page body";
		saved = await write(page, "save", {
			id: saved.id,
			revision: saved.revision,
			draft: { ...saved.draft, path: `/${slug}-draft`, document },
		});
		const sectionSnapshots = await Promise.all(
			["header", "footer", "theme"].map((kind) => read(page, `site-section?kind=${kind}`)),
		);
		const url = `/_emdash/puck-preview/${saved.id}`;
		const anonymous = await visitorContext.request.get(`http://localhost:4321${url}`, {
			maxRedirects: 0,
		});
		expect(anonymous.status()).toBe(401);
		expect(anonymous.headers()["cache-control"]).toContain("no-store");
		expect(await anonymous.text()).not.toContain("Private page body");
		const response = await preview.goto(url);
		expect(response?.status()).toBe(200);
		expect(response?.headers()["cache-control"]).toContain("no-store");
		expect(response?.headers()["x-robots-tag"]).toContain("noindex");
		expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
		await expect(preview.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
		await expect(preview.getByText("Private page body", { exact: true })).toBeVisible();
		await expect(preview.getByText("Published header", { exact: true })).toBeVisible();
		await expect(preview.getByText("Private header", { exact: true })).toHaveCount(0);
		await expect(preview.locator("main .puck-content")).toHaveCSS(
			"background-color",
			"rgb(255, 255, 255)",
		);
		await preview.goto(`${url}?shared=draft`);
		await expect(preview.getByText("Private header", { exact: true })).toBeVisible();
		await expect(preview.getByText("Private footer", { exact: true })).toBeVisible();
		await expect(preview.locator("main .puck-content")).toHaveCSS(
			"background-color",
			"rgb(17, 24, 39)",
		);
		await preview.setViewportSize({ width: 390, height: 844 });
		await preview.getByRole("button", { name: "Menu", exact: true }).click();
		await expect(
			preview
				.getByRole("navigation", { name: "Preview navigation" })
				.getByRole("link", { name: "Home", exact: true }),
		).toBeVisible();
		await preview.setViewportSize({ width: 1280, height: 900 });
		const live = await visitorContext.request.get(`http://localhost:4321/${slug}`);
		expect(await live.text()).toContain("Published page body");
		expect(await live.text()).not.toContain("Private page body");
		expect((await visitorContext.request.get(`http://localhost:4321/${slug}-draft`)).status()).toBe(
			404,
		);
		expect(await read(page, `page?id=${saved.id}`)).toEqual(saved);
		expect(
			await Promise.all(
				["header", "footer", "theme"].map((kind) => read(page, `site-section?kind=${kind}`)),
			),
		).toEqual(sectionSnapshots);
		for (const shell of ["host", "blank"] as const) {
			saved = await write(page, "save", {
				id: saved.id,
				revision: saved.revision,
				draft: { ...saved.draft, shell },
			});
			await preview.goto(url);
			await expect(preview.getByText("Private page body", { exact: true })).toBeVisible();
			await expect(preview.locator("[data-puck-site]")).toHaveCount(0);
			await expect(preview.locator("body > header")).toHaveCount(shell === "host" ? 1 : 0);
		}
		await page.reload();
		const row = page.getByRole("button", { name: slug, exact: true });
		await expect(async () => {
			if (await row.isVisible()) return;
			const more = page.getByRole("button", { name: "More pages", exact: true });
			if (await more.isVisible()) await more.click();
			await expect(row).toBeVisible({ timeout: 500 });
		}).toPass({ timeout: 30000 });
		await row.click();
		await expect(page.getByRole("link", { name: "Open full-page draft preview" })).toHaveAttribute(
			"href",
			`${url}?shared=published`,
		);
		await page
			.getByRole("checkbox", { name: "Include saved header, footer and theme drafts" })
			.check();
		await expect(page.getByRole("link", { name: "Open full-page draft preview" })).toHaveAttribute(
			"href",
			`${url}?shared=draft`,
		);
		await write(page, "delete", { id: saved.id, revision: saved.revision });
		expect((await page.request.get(url)).status()).toBe(404);
		expect(await read(page, "page?slug=test")).toEqual(existing);
	} finally {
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
			await write(page, "site-save", {
				kind,
				revision: current.revision,
				document: original.draft,
			});
		}
		await preview.close();
		await visitorContext.close();
	}
});
