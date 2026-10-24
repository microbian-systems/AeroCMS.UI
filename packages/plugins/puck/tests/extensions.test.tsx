import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { usePuckDictionary } from "../src/admin/rich-text-dictionary.js";
import { componentConfig } from "../src/components/config.js";
import { Renderer } from "../src/components/Renderer.js";
import { parseDocument } from "../src/core/document.js";
import { editorPermissions } from "../src/core/editor-permissions.js";
import { createPuckExtensions } from "../src/core/extensions.js";
import { nativeDocument, nativeExtensions, nativeProbe } from "./native-extension-fixture.js";

describe("trusted native extension contract", () => {
	it("validates and publicly renders radio, object and external data with authoritative derived fields", () => {
		const value = nativeDocument();
		Object.assign(value.data.content[0].props, {
			variant: "detail",
			settings: { prefix: "Selected" },
			reference: { id: "beta", title: "Forged" },
			resolved: "Forged",
			locked: "Forged",
		});
		const parsed = parseDocument(value, "page", nativeExtensions);
		const html = renderToStaticMarkup(<Renderer document={parsed} extensions={nativeExtensions} />);
		expect(html).toContain("Selected: Beta resource");
		expect(html).toContain('data-native-probe="detail"');
		expect(html).toContain('data-source="trusted-fixture"');
		expect(html).toContain("Managed by the server");
		expect(html).not.toContain("Forged");
		expect(parseDocument(JSON.parse(JSON.stringify(parsed)), "page", nativeExtensions)).toEqual(
			parsed,
		);
		expect(() => parseDocument(parsed)).toThrow("Unsupported component");
	});
	it("rejects collisions, missing renderers, invalid slots and publication overrides", () => {
		expect(() => createPuckExtensions([nativeProbe, nativeProbe])).toThrow("unique");
		expect(() => createPuckExtensions([{ ...nativeProbe, name: "Text" }])).toThrow("built-in");
		expect(() => createPuckExtensions([{ ...nativeProbe, slots: ["reference"] }])).toThrow("slot");
		expect(() =>
			createPuckExtensions([
				{
					...nativeProbe,
					config: {
						...nativeProbe.config,
						fields: { ...nativeProbe.config.fields, content: { type: "slot" } },
					},
				},
			]),
		).toThrow("Every extension slot");
		expect(() =>
			createPuckExtensions([], { plugins: [{ overrides: { headerActions: () => null } }] }),
		).toThrow("publication");
	});
	it("enforces existing component sets, IDs and legacy-zone boundaries for extensions", () => {
		const document = nativeDocument();
		document.data.content.push(document.data.content[0]);
		expect(() => parseDocument(document, "page", nativeExtensions)).toThrow("unique");
		const zones = {
			...nativeDocument(),
			data: { ...nativeDocument().data, zones: { "native-probe:content": [] } },
		};
		expect(() => parseDocument(zones, "page", nativeExtensions)).toThrow("Legacy zones");
		const pageOnly = createPuckExtensions([{ ...nativeProbe, sets: ["page"] }]);
		expect(() =>
			parseDocument({ ...nativeDocument(), componentSet: "fragment" }, "fragment", pageOnly),
		).toThrow("Unsupported component");
	});
	it("keeps all default blocks and adds only explicitly registered components", () => {
		const config = componentConfig("page", undefined, nativeExtensions);
		expect(config.categories?.content.components).toContain("NativeProbe");
		expect(config.components.Hero).toBeDefined();
		expect((config.components as Record<string, unknown>).NativeProbe).not.toBe(nativeProbe.config);
		expect(editorPermissions(false)).toEqual({
			edit: false,
			insert: false,
			drag: false,
			duplicate: false,
			delete: false,
		});
	});
});

it("covers every installed native dictionary key and preserves Puck interpolation", () => {
	let dictionary: ReturnType<typeof usePuckDictionary> = {};
	function Probe() {
		dictionary = usePuckDictionary();
		return null;
	}
	renderToStaticMarkup(
		<I18nProvider i18n={setupI18n({ locale: "en", messages: { en: {} } })}>
			<Probe />
		</I18nProvider>,
	);
	const require = createRequire(import.meta.url);
	const file = readFileSync(
		join(dirname(require.resolve("@puckeditor/core")), "index-DIZKfHDN.d.ts"),
		"utf8",
	);
	const declaration = file.split("declare const defaultDictionary: {")[1].split("\n};")[0];
	const keys = Array.from(declaration.matchAll(/readonly "([^"]+)":/g), (match) => match[1]);
	expect(Object.keys(dictionary).toSorted()).toEqual(keys.toSorted((a, b) => a.localeCompare(b)));
	expect(dictionary["viewport-switch"]).toBe("Switch to {label} viewport");
	expect(dictionary["field-external-result-plural"]).toBe("{count} results");
});
