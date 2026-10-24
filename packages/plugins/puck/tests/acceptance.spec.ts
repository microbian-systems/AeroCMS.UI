import { expect, test, type Page, type Locator } from "@playwright/test";

async function current(page: Page) {
	return JSON.parse(await page.getByTestId("current-document").innerText());
}
async function save(page: Page) {
	await page.getByRole("button", { name: "Save draft", exact: true }).click();
	return JSON.parse(await page.getByTestId("saved-document").innerText());
}
async function drag(page: Page, source: Locator, target: Locator, valid = true) {
	await source.scrollIntoViewIfNeeded();
	await target.scrollIntoViewIfNeeded();
	const a = await source.boundingBox(),
		b = await target.boundingBox();
	if (!a || !b) throw new Error("Visible drag endpoints required");
	await page.mouse.move(a.x + a.width - 12, a.y + a.height / 2);
	await page.mouse.down();
	await page.mouse.move(b.x + b.width / 2, b.y + b.height - 10, { steps: 30 });
	if (valid) await expect(target).toHaveClass(/DropZone--hoveringOverArea/);
	const end = (await target.boundingBox())!;
	await page.mouse.move(end.x + end.width / 2, end.y + end.height - 8, { steps: 15 });
	await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
	await page.goto(
		"/_emdash/api/auth/dev-bypass?redirect=" +
			encodeURIComponent("/_emdash/puck-native-fixture?suite=acceptance"),
	);
	await expect(page.getByRole("heading", { name: "Native acceptance verification" })).toBeVisible({
		timeout: 30_000,
	});
	await expect(
		page.frameLocator("iframe").getByText("Move this heading", { exact: true }),
	).toBeVisible();
});

test("N5 changes translated native labels without remounting or losing edits", async ({ page }) => {
	const frame = page.frameLocator("iframe");
	await frame.getByText("Move this heading", { exact: true }).click();
	await page.getByRole("textbox", { name: "Text", exact: true }).fill("Keep this edit");
	await expect(page.getByRole("button", { name: "undo", exact: true })).toBeEnabled();
	await page.getByRole("button", { name: "Activate Arabic labels" }).click();
	await expect(page.getByRole("button", { name: "تراجع", exact: true })).toBeVisible();
	await expect(page.getByRole("button", { name: "عرض جوال", exact: true })).toBeVisible();
	await expect(page.getByRole("heading", { name: "عنوان", exact: true })).toBeVisible();
	await expect(frame.getByText("Keep this edit", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "تراجع", exact: true }).click();
	await expect(frame.getByText("Move this heading", { exact: true })).toBeVisible();
	await save(page);
});

test("N5 native duplication and keyboard history preserve nested IDs and content", async ({
	page,
}) => {
	const frame = page.frameLocator("iframe");
	await page.getByRole("navigation").getByText("Outline", { exact: true }).click();
	await page
		.locator("button")
		.filter({ hasText: /^Container$/ })
		.first()
		.click();
	await expect(frame.getByRole("button", { name: "Duplicate", exact: true })).toHaveCount(1);
	await frame.getByRole("button", { name: "Duplicate", exact: true }).click();
	await expect.poll(async () => (await current(page)).data.content.length).toBe(4);
	const duplicated = await save(page);
	const collect = (nodes: any[]): string[] =>
		nodes.flatMap((n) => [n.props.id, ...collect(n.props.content ?? [])]);
	const ids = collect(duplicated.data.content);
	expect(new Set(ids).size).toBe(ids.length);
	expect(duplicated.data.content[1].props.content.map((n: any) => n.type)).toEqual([
		"Heading",
		"RichText",
	]);
	await page.getByRole("button", { name: "Reload saved fixture" }).click();
	await expect(frame.getByText("Move this heading", { exact: true })).toHaveCount(2);
	await page.getByRole("navigation").getByText("Outline", { exact: true }).click();
	await page
		.locator("button")
		.filter({ hasText: /^Container$/ })
		.nth(1)
		.click();
	await page.keyboard.press("Delete");
	await expect.poll(async () => (await current(page)).data.content.length).toBe(3);
	await expect(page.getByRole("button", { name: "undo", exact: true })).toBeEnabled();
	await page.keyboard.press("ControlOrMeta+z");
	await expect.poll(async () => (await current(page)).data.content.length).toBe(4);
	await expect(page.getByRole("button", { name: "redo", exact: true })).toBeEnabled();
	await page.keyboard.press("ControlOrMeta+Shift+z");
	await expect.poll(async () => (await current(page)).data.content.length).toBe(3);
	await page.keyboard.press("ControlOrMeta+i");
	await expect(page.getByRole("button", { name: "Edit canvas" })).toBeVisible();
	await page.keyboard.press("Delete");
	expect((await current(page)).data.content.length).toBe(3);
	await page.keyboard.press("ControlOrMeta+i");
	await expect(page.getByRole("button", { name: "Preview draft" })).toBeVisible();
	await save(page);
});

test("N5 canvas cross-slot moves and invalid Grid drops preserve the document", async ({
	page,
}) => {
	const frame = page.frameLocator("iframe");
	// Drag from the block edge, outside its inline text-editing surface.
	const source = frame.locator('[data-puck-component="moving"]');
	const target = frame.getByTestId("dropzone:destination:content");
	await drag(page, source, target);
	await expect
		.poll(async () =>
			(await current(page)).data.content[1].props.content.some((n: any) => n.props.id === "moving"),
		)
		.toBe(true);
	const moved = await save(page);
	expect(moved.data.content[0].props.content.map((n: any) => n.props.id)).toEqual(["formatting"]);
	const beforeInvalid = await current(page);
	await drag(
		page,
		page.getByTestId("drawer-item:Heading"),
		frame.getByTestId("dropzone:restricted:content"),
		false,
	);
	// Puck may fall back to an allowed parent zone. A Grid itself accepts only Columns.
	expect(
		(await current(page)).data.content
			.find((node: any) => node.props.id === "restricted")
			.props.content.map((node: any) => node.type),
	).toEqual(["Column"]);
	expect(
		(await current(page)).data.content.flatMap((node: any) => [
			node.props.id,
			...(node.props.content ?? []).map((child: any) => child.props.id),
		]),
	).toEqual(expect.arrayContaining(beforeInvalid.data.content.map((node: any) => node.props.id)));
	await page.getByRole("button", { name: "Reload saved fixture" }).click();
	await expect(frame.locator('[data-puck-component="destination"] h2')).toHaveText(
		"Move this heading",
	);
});

test("N5 native and integrated viewport, zoom and sidebar controls remain usable", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1600, height: 1000 });
	for (const mode of ["native", "integrated"]) {
		await page.getByRole("combobox", { name: "Editor mode", exact: true }).selectOption(mode);
		const left = page.locator('[class*="_Sidebar--left_"]');
		await page.getByRole("button", { name: "Toggle left sidebar", exact: true }).click();
		await expect(left).not.toBeVisible();
		await page.getByRole("button", { name: "Toggle left sidebar", exact: true }).click();
		await expect(left).toBeVisible();
		const before = (await left.boundingBox())!.width;
		const handle = page.locator('[class*="_ResizeHandle--left_"]');
		const box = (await handle.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 15 });
		await page.mouse.up();
		await expect.poll(async () => (await left.boundingBox())!.width).toBeGreaterThan(before + 50);
		await page.getByRole("button", { name: "Toggle right sidebar", exact: true }).click();
		await expect(page.locator('[class*="_Sidebar--right_"]')).not.toBeVisible();
		await page.getByRole("button", { name: "Toggle right sidebar", exact: true }).click();
		await expect(page.locator('[class*="_Sidebar--right_"]')).toBeVisible();
		for (const label of mode === "native"
			? ["Small", "Medium", "Large", "Full-width"]
			: ["Mobile", "Tablet", "Desktop"]) {
			await page.getByRole("button", { name: `Switch to ${label} viewport`, exact: true }).click();
			await expect(
				page.getByRole("button", { name: `Switch to ${label} viewport`, exact: true }),
			).toBeDisabled();
			if (mode === "integrated")
				await expect
					.poll(async () =>
						page
							.frameLocator("iframe")
							.locator("body")
							.evaluate((el) => el.ownerDocument.defaultView!.innerWidth),
					)
					.toBe({ Mobile: 375, Tablet: 768, Desktop: 1280 }[label]);
		}
		const zoom = page.locator('select[class*="ViewportControls-zoomSelect"]');
		const max = await zoom.locator("option").last().getAttribute("value");
		await zoom.selectOption(max!);
		await expect(zoom).toHaveValue(max!);
		await page.getByRole("button", { name: "Zoom viewport out", exact: true }).click();
		await expect(zoom).not.toHaveValue(max!);
		await page.getByRole("button", { name: "Zoom viewport in", exact: true }).click();
		await expect(zoom).toHaveValue(max!);
	}
	await page.setViewportSize({ width: 420, height: 900 });
	await page.getByRole("button", { name: "Toggle menu bar", exact: true }).click();
	await expect(page.getByRole("button", { name: "Save draft", exact: true })).toBeVisible();
	await page.screenshot({ path: test.info().outputPath("acceptance-mobile.png"), fullPage: true });
});

test("N5 field Apply, failed parent save and reopen retain changes and keyboard behavior", async ({
	page,
}) => {
	await page.getByRole("combobox", { name: "Editor mode", exact: true }).selectOption("field");
	await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Acceptance field", exact: true });
	await dialog.getByRole("navigation").getByText("Outline", { exact: true }).click();
	await dialog.getByRole("button", { name: "Expand", exact: true }).first().click();
	await dialog
		.locator("button")
		.filter({ hasText: /^Heading$/ })
		.click();
	const text = dialog.getByRole("textbox", { name: "Text", exact: true });
	await text.fill("Parent owned edit");
	await text.press("End");
	await text.press("Backspace");
	await expect(text).toHaveValue("Parent owned edi");
	expect((await current(page)).data.content[0].props.content).toHaveLength(2);
	await expect
		.poll(
			async () =>
				JSON.parse(await page.getByTestId("recorded-data").innerText()).content[0].props.content[0]
					.props.text,
		)
		.toBe("Parent owned edi");
	await dialog
		.locator("button")
		.filter({ hasText: /^Heading$/ })
		.click();
	await page.keyboard.press("Delete");
	expect((await current(page)).data.content[0].props.content).toHaveLength(2);
	await expect
		.poll(
			async () =>
				JSON.parse(await page.getByTestId("recorded-data").innerText()).content[0].props.content
					.length,
		)
		.toBe(1);
	await expect(dialog.getByRole("button", { name: "undo", exact: true })).toBeEnabled();
	await dialog.getByRole("button", { name: "undo", exact: true }).click();
	await expect.poll(async () => (await current(page)).data.content[0].props.content.length).toBe(2);
	await dialog.getByRole("button", { name: "Apply changes", exact: true }).click();
	await expect(dialog).toHaveCount(0);
	await page.getByRole("checkbox", { name: "Fail parent save" }).check();
	await page.getByRole("button", { name: "Save parent entry" }).click();
	await expect(page.getByRole("alert")).toContainText("Parent save failed");
	await page.getByRole("button", { name: "Open visual editor", exact: true }).click();
	await expect(
		dialog.frameLocator("iframe").getByText("Parent owned edi", { exact: true }),
	).toBeVisible();
	await expect(dialog.getByRole("button", { name: "undo", exact: true })).toBeDisabled();
	await expect(dialog.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
	await page.getByRole("button", { name: "Cancel", exact: true }).click();
	await page.getByRole("checkbox", { name: "Fail parent save" }).uncheck();
	await page.getByRole("button", { name: "Save parent entry" }).click();
	await expect(page.getByRole("region", { name: "Validated public rendering" })).toContainText(
		"Parent owned edi",
	);
});

test("N5 native rich-text marks and block nodes survive save and reload", async ({ page }) => {
	const frame = page.frameLocator("iframe");
	await frame.getByText("Native formatting sample", { exact: true }).click();
	const input = page.locator('.tiptap[contenteditable="true"]:visible');
	const rendered = page
		.getByRole("region", { name: "Validated public rendering" })
		.locator(".puck-rich-text");
	for (const [label, tag] of [
		["Bold", "strong"],
		["Italic", "em"],
		["Underline", "u"],
		["Strikethrough", "s"],
		["Inline code", "code"],
		["Blockquote", "blockquote"],
		["Code block", "pre"],
	]) {
		await input.fill(`Native ${label}`);
		await input.press("ControlOrMeta+a");
		await page.getByRole("button", { name: label, exact: true }).click();
		await save(page);
		await expect(rendered.locator(tag)).toContainText(`Native ${label}`);
		await page.getByRole("button", { name: "Reload saved fixture", exact: true }).click();
		await expect(frame.locator(`.puck-rich-text ${tag}`)).toContainText(`Native ${label}`);
		await frame.getByText(`Native ${label}`, { exact: true }).click();
		await input.press(
			["Blockquote", "Code block"].includes(label) ? "ArrowLeft" : "ControlOrMeta+a",
		);
		await page.getByRole("button", { name: label, exact: true }).click();
	}
	await input.press("ControlOrMeta+End");
	await page.getByRole("button", { name: "Horizontal rule", exact: true }).click();
	await save(page);
	await expect(rendered.locator("hr")).toHaveCount(1);
});

test("N5 Outline reorders nested content with native drag and undo", async ({ page }) => {
	await page.getByRole("navigation").getByText("Outline", { exact: true }).click();
	await page.getByRole("button", { name: "Expand", exact: true }).first().click();
	const source = page.locator("button").filter({ hasText: /^Heading$/ });
	const target = page.locator("button").filter({ hasText: /^Rich text$/ });
	await drag(page, source, target, false);
	await expect
		.poll(async () =>
			(await current(page)).data.content[0].props.content.map((node: any) => node.props.id),
		)
		.toEqual(["formatting", "moving"]);
	await expect
		.poll(
			async () =>
				JSON.parse(await page.getByTestId("recorded-data").innerText()).content[0].props.content[0]
					.props.id,
		)
		.toBe("formatting");
	await page.getByRole("button", { name: "undo", exact: true }).click();
	await expect
		.poll(async () =>
			(await current(page)).data.content[0].props.content.map((node: any) => node.props.id),
		)
		.toEqual(["moving", "formatting"]);
});

test("N5 native headings lists alignment soft breaks and pasted HTML round trip", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const frame = page.frameLocator("iframe");
	await frame.getByText("Native formatting sample", { exact: true }).click();
	const input = page.locator('.tiptap[contenteditable="true"]:visible');
	const selectors = page
		.locator(".puck-richtext-menu")
		.getByRole("button", { name: "Select", exact: true });
	const rendered = page
		.getByRole("region", { name: "Validated public rendering" })
		.locator(".puck-rich-text");
	await input.fill("مرحبا Native selectors");
	for (let level = 1; level <= 6; level++) {
		await selectors.nth(0).click();
		await page.getByRole("button", { name: `Heading ${level}`, exact: true }).click();
		await save(page);
		await expect(rendered.locator(`h${level}`)).toHaveText("مرحبا Native selectors");
	}
	await selectors.nth(0).click();
	await page.getByRole("button", { name: "Heading 6", exact: true }).click();
	for (const alignment of ["Left", "Center", "Right", "Justify"]) {
		await input.press("ArrowLeft");
		await selectors.nth(2).click();
		await page.getByRole("button", { name: alignment, exact: true }).click();
		await save(page);
		await expect(rendered.locator("p")).toHaveCSS("text-align", alignment.toLowerCase());
	}
	for (const [label, tag] of [
		["Bullet list", "ul"],
		["Ordered list", "ol"],
	]) {
		await selectors.nth(1).click();
		await page.getByRole("button", { name: label, exact: true }).click();
		await save(page);
		await expect(rendered.locator(`${tag} li`)).toHaveText("مرحبا Native selectors");
	}
	await input.press("ArrowLeft");
	await selectors.nth(1).click();
	await page.getByRole("button", { name: "Ordered list", exact: true }).click();
	await input.press("ControlOrMeta+End");
	await input.press("Shift+Enter");
	await input.pressSequentially("Soft break");
	await save(page);
	await expect(rendered.locator("br")).toHaveCount(1);
	await input.press("ControlOrMeta+a");
	await input.evaluate((el) => {
		const transfer = new DataTransfer();
		transfer.setData(
			"text/html",
			'<p style="text-align:right;color:red" onclick="alert(1)"><strong>Safe paste</strong><a href="javascript:alert(1)"> link</a></p><script>alert(1)</script>',
		);
		el.dispatchEvent(
			new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: transfer }),
		);
	});
	await save(page);
	await expect(rendered.locator("strong")).toHaveText("Safe paste");
	const html = await rendered.innerHTML();
	expect(html).not.toMatch(/javascript:|onclick|script|color:red/);
	await page.getByRole("button", { name: "Reload saved fixture", exact: true }).click();
	await expect(frame.locator(".puck-rich-text strong")).toHaveText("Safe paste");
});
