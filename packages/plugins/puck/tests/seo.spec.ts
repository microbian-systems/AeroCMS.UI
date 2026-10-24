import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

import { emptyDocument } from "../src/core/document.js";
import { emptyPageSeo } from "../src/core/seo.js";

const api = "/_emdash/api/plugins/plugin-puck/";
async function write(page: Page, action: string, data: unknown) {
	const response = await page.request.post(api + action, {
		data,
		headers: { "X-EmDash-Request": "1" },
		timeout: 30000,
	});
	expect(response.status(), await response.text()).toBe(200);
	return (await response.json()).data;
}

test("SEO publication, canonical discovery and private drafts work across the real host", async ({
	page,
	context,
	browser,
}) => {
	test.setTimeout(180000);
	page.setDefaultTimeout(15000);
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await expect(page.getByRole("heading", { name: "Visual Pages", exact: true })).toBeVisible({
		timeout: 30000,
	});
	await write(page, "setup-discovery", {});
	const original = await (await page.request.get(api + "page?slug=test")).json();
	const slug = `seo-${randomUUID()}`;
	const document = emptyDocument();
	document.data.content = [
		{ type: "RichText", props: { id: "rich", html: "<p>Marigold albatross habitat.</p>" } },
	];
	let saved = await write(page, "publish", {
		slug,
		revision: null,
		draft: {
			title: slug,
			description: "Published description",
			path: `/${slug}`,
			document,
			seo: { ...emptyPageSeo(), title: "Published SEO title" },
		},
	});
	const visitorContext = await browser.newContext();
	const visitor = await visitorContext.newPage();
	const preview = await context.newPage();
	try {
		await visitor.goto(`http://localhost:4321/${slug}?tracking=ignored`);
		await expect(visitor).toHaveTitle(/Published SEO title/);
		await expect(visitor.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			`http://localhost:4321/${slug}`,
		);
		await expect(visitor.locator('meta[property="og:title"]')).toHaveAttribute(
			"content",
			/Published SEO title/,
		);
		const search = async (q: string) =>
			(
				await (
					await visitorContext.request.get(
						`http://localhost:4321/_emdash/api/search?q=${q}&collections=puck_pages`,
					)
				).json()
			).data.items;
		expect(
			(await search("Marigold")).some(
				(item: { id: string; url: string }) => item.id === saved.id && item.url === `/${slug}`,
			),
		).toBe(true);
		await visitor.getByRole("searchbox", { name: "Search", exact: true }).fill("Marigold");
		await expect(visitor.locator("emdash-live-search a").filter({ hasText: slug })).toHaveAttribute(
			"href",
			`/${slug}`,
		);
		expect(
			await (
				await visitorContext.request.get("http://localhost:4321/sitemap-puck_pages.xml")
			).text(),
		).toContain(`<loc>http://localhost:4321/${slug}</loc>`);
		document.data.content[0]!.props.html = "<p>Secretquokka unpublished text.</p>";
		saved = await write(page, "save", {
			id: saved.id,
			revision: saved.revision,
			draft: {
				...saved.draft,
				document,
				path: `/${slug}-new`,
				seo: { ...saved.draft.seo, title: "Private SEO title", noIndex: true },
			},
		});
		await visitor.reload();
		await expect(visitor).toHaveTitle(/Published SEO title/);
		expect(await search("Secretquokka")).toHaveLength(0);
		await preview.goto(`http://localhost:4321/_emdash/puck-preview/${saved.id}`);
		await expect(preview).toHaveTitle(/Private SEO title/);
		await expect(preview.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
		saved = await write(page, "publish", {
			id: saved.id,
			revision: saved.revision,
			draft: saved.draft,
		});
		await visitor.goto(`http://localhost:4321/${slug}`);
		await expect(visitor).toHaveURL(`http://localhost:4321/${slug}-new`);
		await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
		expect(await search("Secretquokka")).toHaveLength(0);
		expect(
			await (
				await visitorContext.request.get("http://localhost:4321/sitemap-puck_pages.xml")
			).text(),
		).not.toContain(`${slug}-new`);
		saved = await write(page, "publish", {
			id: saved.id,
			revision: saved.revision,
			draft: { ...saved.draft, seo: { ...saved.draft.seo, noIndex: false } },
		});
		expect((await search("Secretquokka"))[0]).toMatchObject({ id: saved.id, url: `/${slug}-new` });
		await visitor.goto("http://localhost:4321/search?q=Secretquokka");
		await expect(visitor.getByRole("link", { name: slug, exact: true })).toHaveAttribute(
			"href",
			`/${slug}-new`,
		);
		await page.reload();
		await expect(async () => {
			if (await page.getByRole("button", { name: slug, exact: true }).isVisible()) return;
			await page.getByRole("button", { name: "More pages", exact: true }).click();
			await expect(page.getByRole("button", { name: slug, exact: true })).toBeVisible({
				timeout: 1000,
			});
		}).toPass({ timeout: 30000 });
		await page.getByRole("button", { name: slug, exact: true }).click();
		await expect(page.getByRole("textbox", { name: "SEO title", exact: true })).toHaveValue(
			"Private SEO title",
		);
		await expect(
			page.getByRole("checkbox", {
				name: "Exclude from search engines, sitemap and site search",
				exact: true,
			}),
		).not.toBeChecked();
		const assetName = `seo-social-${randomUUID()}.png`;
		const upload = await page.request.post("/_emdash/api/media", {
			headers: { "X-EmDash-Request": "1" },
			multipart: {
				file: {
					name: assetName,
					mimeType: "image/png",
					buffer: await readFile(
						new URL("./fixtures/media/puck-media-landscape.png", import.meta.url),
					),
				},
			},
		});
		expect(upload.ok()).toBe(true);
		const asset = (await upload.json()).data.item;
		await page.getByRole("button", { name: "Choose social sharing image", exact: true }).click();
		await page.getByRole("textbox", { name: "Search media", exact: true }).fill(asset.filename);
		await page.getByRole("button", { name: asset.filename, exact: true }).click();
		await page
			.getByRole("textbox", { name: "SEO title", exact: true })
			.fill("Sharing title from editor");
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		await visitor.goto(`http://localhost:4321/${slug}-new`);
		await expect(visitor).toHaveTitle(/Sharing title from editor/);
		saved = (await (await page.request.get(api + `page?id=${saved.id}`)).json()).data;
		expect(saved.published.seo.image.id).toBe(asset.id);
		const imageUrl = new URL(saved.published.seo.image.url, "http://localhost:4321").href;
		await expect(visitor.locator('meta[property="og:image"]')).toHaveAttribute("content", imageUrl);
		const sharedImage = await visitorContext.request.get(imageUrl);
		expect(sharedImage.status()).toBe(200);
		expect(sharedImage.headers()["content-type"]).toContain("image/");
		await expect(visitor.locator('meta[name="twitter:card"]')).toHaveAttribute(
			"content",
			"summary_large_image",
		);
		await page.getByRole("textbox", { name: "SEO title", exact: true }).scrollIntoViewIfNeeded();
		await page.screenshot({ path: test.info().outputPath("seo-editor.png") });
		await context.addCookies([
			{ name: "emdash-locale", value: "ar", domain: "localhost", path: "/_emdash" },
		]);
		await page.reload();
		await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
		await expect(async () => {
			const open = page.getByRole("button", { name: slug, exact: true });
			if (await open.isVisible()) return;
			const more = page.getByRole("button", { name: "More pages", exact: true });
			if (await more.isVisible()) await more.click();
			await expect(open).toBeVisible({ timeout: 500 });
		}).toPass({ timeout: 30000 });
		await page.getByRole("button", { name: slug, exact: true }).click();
		await expect(page.getByRole("textbox", { name: "SEO title", exact: true })).toHaveValue(
			"Sharing title from editor",
		);
		await page.getByRole("textbox", { name: "SEO title", exact: true }).scrollIntoViewIfNeeded();
		await page.screenshot({ path: test.info().outputPath("seo-editor-rtl.png") });
		expect(await (await page.request.get(api + "page?slug=test")).json()).toEqual(original);
		saved = (await (await page.request.get(api + `page?id=${saved.id}`)).json()).data;
		await write(page, "unpublish", { id: saved.id, revision: saved.revision });
		expect(await search("Secretquokka")).toHaveLength(0);
	} finally {
		const current = (
			await (await page.request.get(api + `page?id=${saved.id}`, { timeout: 10000 })).json()
		).data;
		if (current) await write(page, "delete", { id: current.id, revision: current.revision });
		await visitorContext.close();
		await preview.close();
	}
});
