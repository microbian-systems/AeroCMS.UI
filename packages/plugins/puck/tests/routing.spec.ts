import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { semanticDocument } from "./semantic-fixture.js";

test("edits addresses by stable ID and preserves live URLs through drafts, redirects and restore", async ({
	page,
	context,
}) => {
	test.setTimeout(120_000);
	const slug = `puck-routing-${randomUUID()}`;
	const next = `/${slug}/nested`;
	const original = `/visual/${slug}`;
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).waitFor();
	const created = await page.request.post(`${api}publish`, {
		headers,
		data: {
			slug,
			revision: null,
			draft: { title: slug, description: "Routing acceptance", document: semanticDocument() },
		},
	});
	expect(created.status()).toBe(200);
	const { data: initial } = await created.json();
	const history = (await (await page.request.get(`${api}history?id=${initial.id}`)).json()).data;
	try {
		await page.reload();
		const open = page.getByRole("button", { name: slug, exact: true });
		await expect(async () => {
			if (await open.isVisible()) return;
			const more = page.getByRole("button", { name: "More pages", exact: true });
			if (await more.isVisible())
				await Promise.all([
					page.waitForResponse((r) => r.url().includes("/pages?cursor=")),
					more.click(),
				]);
			await expect(open).toBeVisible({ timeout: 500 });
		}).toPass({ timeout: 20_000 });
		await open.click();
		const path = page.getByRole("textbox", { name: "Draft URL path", exact: true });
		await expect(path).toHaveValue(original);
		await expect(page.getByText(initial.id, { exact: true })).toBeVisible();
		await path.fill("/_emdash/admin");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByRole("alert")).toContainText("reserved or unsupported");
		await path.fill("/visual/test");
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByRole("alert")).toContainText("belongs to another page");
		await path.fill(next);
		const save = page.waitForResponse((r) => r.url().endsWith("/plugin-puck/save"));
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		const saved = await save;
		expect(saved.request().postDataJSON()).toMatchObject({ id: initial.id });
		expect(saved.status()).toBe(200);
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		await expect(page.getByRole("link", { name: "View published page (new tab)" })).toHaveAttribute(
			"href",
			original,
		);
		expect((await page.request.get(next)).status()).toBe(404);
		expect((await page.request.get(original)).status()).toBe(200);
		await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
		await expect(path).toHaveValue(next);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		const redirect = await page.request.get(`${original}?campaign=routing`, { maxRedirects: 0 });
		expect(redirect.status()).toBe(301);
		expect(redirect.headers().location).toBe(`${next}?campaign=routing`);
		expect(redirect.headers()["cache-control"]).toBe("no-store");
		const visitor = await context.newPage();
		await visitor.goto(original);
		await expect(visitor).toHaveURL(`http://localhost:4321${next}`);
		await expect(visitor.getByText("Rich text starts here.", { exact: true })).toBeVisible();
		await visitor.close();
		const current = (await (await page.request.get(`${api}page?id=${initial.id}`)).json()).data;
		expect(current.id).toBe(initial.id);
		expect(
			(
				await page.request.post(`${api}restore-revision`, {
					headers,
					data: { id: initial.id, revision: current.revision, revisionId: history.publishedId },
				})
			).status(),
		).toBe(200);
		await page.getByRole("button", { name: "Reload saved page", exact: true }).click();
		await expect(path).toHaveValue(original);
		await expect(page.getByRole("link", { name: "View published page (new tab)" })).toHaveAttribute(
			"href",
			next,
		);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		expect((await page.request.get(next, { maxRedirects: 0 })).headers().location).toBe(original);
		expect((await page.request.get(original, { maxRedirects: 0 })).status()).toBe(200);
		await page.getByRole("button", { name: "Unpublish", exact: true }).click();
		await expect(page.getByText("Unpublished. Your draft is kept.", { exact: true })).toBeVisible();
		for (const address of [original, next])
			expect((await page.request.get(address, { maxRedirects: 0 })).status()).toBe(404);
		await context.addCookies([
			{ name: "emdash-locale", value: "ar", domain: "localhost", path: "/_emdash" },
		]);
		await page.reload();
		await expect(async () => {
			if (await open.isVisible()) return;
			const more = page.getByRole("button", { name: "More pages", exact: true });
			if (await more.isVisible())
				await Promise.all([
					page.waitForResponse((r) => r.url().includes("/pages?cursor=")),
					more.click(),
				]);
			await expect(open).toBeVisible({ timeout: 500 });
		}).toPass({ timeout: 20_000 });
		await open.click();
		await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
		await expect(path).toHaveValue(original);
		await path.focus();
		await path.press("Tab");
		await page.screenshot({ path: test.info().outputPath("routing-arabic.png"), fullPage: true });
	} finally {
		const current = (await (await page.request.get(`${api}page?id=${initial.id}`)).json()).data;
		expect(
			(
				await page.request.post(`${api}delete`, {
					headers,
					data: { id: initial.id, revision: current.revision },
				})
			).status(),
		).toBe(200);
	}
});

test("creates root URLs in the editor and leaves the host homepage and system routes in charge", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const slug = `puck-root-${randomUUID()}`;
	const api = "/_emdash/api/plugins/plugin-puck/";
	const headers = { "X-EmDash-Request": "1" };
	await page.goto("/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin/plugins/plugin-puck/pages");
	await page.getByRole("button", { name: "New visual page", exact: true }).click();
	try {
		await page.getByRole("textbox", { name: "Title", exact: true }).fill(slug);
		await page.getByRole("textbox", { name: "Slug", exact: true }).fill(slug);
		await page.getByRole("button", { name: "Save draft", exact: true }).click();
		await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
		await expect(page.getByRole("textbox", { name: "Draft URL path", exact: true })).toHaveValue(
			`/${slug}`,
		);
		expect((await page.request.get(`/${slug}`)).status()).toBe(404);
		await page.getByRole("button", { name: "Publish", exact: true }).click();
		await expect(page.getByText("Published.", { exact: true })).toBeVisible();
		await expect(page.getByRole("link", { name: "View published page (new tab)" })).toHaveAttribute(
			"href",
			`/${slug}`,
		);
		expect((await page.request.get(`/${slug}`, { maxRedirects: 0 })).status()).toBe(200);
		const old = await page.request.get(`/visual/${slug}`, { maxRedirects: 0 });
		expect(old.status()).toBe(301);
		expect(old.headers().location).toBe(`/${slug}`);
		const slash = await page.request.get(`/${slug}/?from=slash`, { maxRedirects: 0 });
		expect(slash.status()).toBe(301);
		expect(slash.headers().location).toBe(`/${slug}?from=slash`);
		const current = (await (await page.request.get(`${api}page?slug=${slug}`)).json()).data;
		for (const path of ["/", "/search", "/posts", "/pages/about", "/_emdash/admin", "/api/test"])
			expect(
				(
					await page.request.post(`${api}save`, {
						headers,
						data: { id: current.id, revision: current.revision, draft: { ...current.draft, path } },
					})
				).status(),
			).toBe(400);
		const home = await page.request.get("/");
		expect(home.status()).toBe(200);
		expect(await home.text()).not.toContain(`<title>${slug}`);
		expect((await page.request.get("/search")).status()).toBe(200);
		expect((await page.request.get("/visual/test", { maxRedirects: 0 })).status()).toBe(200);
	} finally {
		const response = await page.request.get(`${api}page?slug=${slug}`);
		if (response.ok()) {
			const { data } = await response.json();
			expect(
				(
					await page.request.post(`${api}delete`, {
						headers,
						data: { id: data.id, revision: data.revision },
					})
				).status(),
			).toBe(200);
		}
	}
});
