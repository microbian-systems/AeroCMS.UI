import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { parseDocument } from "../src/core/document.js";
import { fromEditorData, toEditorData } from "../src/core/editor-data.js";
import { THEME_PRESETS } from "../src/core/theme.js";
import { composedDocument } from "./composed-fixture.js";
import { semanticDocument } from "./semantic-fixture.js";

describe("native root fields and the versioned document envelope", () => {
	it("removes only Puck-generated empty legacy Hero slots and preserves authored actions", () => {
		const original = composedDocument();
		const editor = toEditorData(original);
		const hero = editor.content[0];
		if (hero?.type !== "Hero") throw new Error("Expected Hero");
		hero.props.actions = [];
		expect(fromEditorData(original, editor)).toEqual(original);
		const savedHero = original.data.content[0];
		if (savedHero?.type !== "Hero") throw new Error("Expected Hero");
		savedHero.props.actions = [];
		expect(fromEditorData(original, editor).data.content[0]?.props.actions).toEqual([]);
		hero.props.actions = [{ type: "Button", props: { id: "retained", label: "Keep", href: "/" } }];
		expect(fromEditorData(original, editor).data.content[0]?.props.actions).toEqual(
			hero.props.actions,
		);
	});
	it("isolates legacy Hero canvas mode from new insertion defaults without rewriting its document", () => {
		const document = composedDocument();
		const editor = toEditorData(document);
		expect(editor.content[0]?.props).toMatchObject({ variant: "legacy" });
		expect(document.data.content[0]?.props).not.toHaveProperty("variant");
		expect(fromEditorData(document, editor)).toEqual(document);
		const hero = editor.content[0];
		if (hero?.type !== "Hero") throw new Error("Expected Hero");
		hero.props.variant = "background";
		expect(fromEditorData(document, editor).data.content[0]?.props).toMatchObject({
			variant: "background",
		});
	});
	it.each(["page", "fragment"] as const)(
		"round trips %s root edits without duplicate theme state",
		(componentSet) => {
			const original = { ...semanticDocument(), componentSet };
			const editor = toEditorData(original);
			const changed = fromEditorData(original, {
				...editor,
				root: { props: { theme: { ...THEME_PRESETS.dark } } },
			});
			expect(changed.theme).toEqual(THEME_PRESETS.dark);
			expect(changed.data.root.props).toEqual({});
			expect(parseDocument(JSON.parse(JSON.stringify(changed)))).toEqual(changed);
			expect(toEditorData(changed).root.props.theme).toEqual(THEME_PRESETS.dark);
			expect(original.theme).not.toEqual(THEME_PRESETS.dark);
			expect(renderToStaticMarkup(<Renderer document={changed} />)).toContain(
				"--puck-page-background:#111827",
			);
		},
	);
	it("keeps legacy and current content and rendering unchanged until an edit is saved", () => {
		for (const version of [1, 2]) {
			const legacy = { ...semanticDocument(), version };
			const before = JSON.stringify(legacy);
			const document = parseDocument(legacy);
			const roundtrip = fromEditorData(document, toEditorData(document));
			expect(roundtrip).toEqual(document);
			expect(JSON.stringify(legacy)).toBe(before);
			expect(renderToStaticMarkup(<Renderer document={roundtrip} />)).toBe(
				renderToStaticMarkup(<Renderer document={legacy} />),
			);
		}
	});
	it("validates root theme edits through the existing server contract", () => {
		const document = semanticDocument();
		const editor = toEditorData(document);
		const changed = fromEditorData(document, {
			...editor,
			root: { props: { theme: { ...document.theme, background: "url(javascript:alert(1))" } } },
		});
		expect(() => parseDocument(changed)).toThrow("six-digit hex color");
	});
});
