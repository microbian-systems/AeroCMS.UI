import { describe, expect, it } from "vitest";

import { emptyDocument, parseDocument } from "../src/core/document.js";
import {
	defaultFieldProfile,
	emptyFieldDocument,
	parseFieldDocument,
	readFieldProfile,
} from "../src/core/field-profile.js";
import { COMPONENTS } from "../src/core/registry.js";
import { nativeDocument, nativeExtensions } from "./native-extension-fixture.js";

describe("field editing profiles", () => {
	const profile = {
		...defaultFieldProfile("fragment"),
		allowedBlocks: ["Container", "Heading"],
		allowAppearance: false,
		allowLayout: false,
		defaultTheme: "site" as const,
	};
	const options = { puckProfile: profile };
	it("keeps Navigation orientation independent of shared layout restrictions", () => {
		const doc = emptyDocument("fragment");
		doc.data.content = [
			{ type: "Navigation", props: { id: "nav", ...COMPONENTS.Navigation.defaultProps } },
		];
		const restricted = { ...profile, allowedBlocks: ["Navigation"] };
		expect(() => parseFieldDocument(doc, "fragment", { puckProfile: restricted })).not.toThrow();
	});
	function document() {
		const doc = emptyDocument("fragment");
		doc.data.content = [
			{
				type: "Container",
				props: {
					id: "container",
					content: [{ type: "Heading", props: { id: "heading", text: "Retained", level: "h2" } }],
				},
			},
		];
		return doc;
	}
	it("leaves unconfigured and existing documents unchanged; defaults apply only to empty values", () => {
		const doc = document();
		expect(parseFieldDocument(doc, "fragment")).toEqual(parseDocument(doc, "fragment"));
		expect(parseFieldDocument(doc, "fragment", options).theme).toEqual(doc.theme);
		expect(emptyFieldDocument("fragment", profile).theme.site).toBe(true);
		expect(emptyFieldDocument("fragment")).toEqual(emptyDocument("fragment"));
	});
	it("rejects disallowed blocks in nested slots without changing the input", () => {
		const doc = document();
		const before = structuredClone(doc);
		expect(() =>
			parseFieldDocument(doc, "fragment", {
				puckProfile: { ...profile, allowedBlocks: ["Container"] },
			}),
		).toThrow(/Heading/);
		expect(doc).toEqual(before);
		expect(() =>
			parseFieldDocument(doc, "fragment", { puckProfile: { ...profile, allowedBlocks: [] } }),
		).toThrow(/Container/);
	});
	it("rejects shared appearance and responsive layout overrides but permits empty controls", () => {
		const doc = document();
		doc.data.content[0]!.props.appearance = { backgroundColor: "accent" };
		expect(() => parseFieldDocument(doc, "fragment", options)).toThrow(
			/profile does not allow Appearance/,
		);
		delete doc.data.content[0]!.props.appearance;
		doc.data.content[0]!.props.layout = { mobile: { maxWidth: 800 } };
		expect(() => parseFieldDocument(doc, "fragment", options)).toThrow(
			/profile does not allow Layout/,
		);
		doc.data.content[0]!.props.layout = {};
		expect(() => parseFieldDocument(doc, "fragment", options)).not.toThrow();
	});
	it.each([
		null,
		{},
		{ ...profile, version: 9 },
		{ ...profile, allowedBlocks: ["Heading", "Heading"] },
		{ ...profile, allowedBlocks: ["Missing"] },
		{ ...profile, allowLayout: "yes" },
		{ ...profile, surprise: true },
	])("fails closed for malformed profile %j", (puckProfile) => {
		expect(() => readFieldProfile({ puckProfile }, "fragment")).toThrow(
			/Invalid Puck field profile/,
		);
	});
	it("supports native extension names and validates them against the same server registration", () => {
		const extended = defaultFieldProfile("page", nativeExtensions);
		expect(extended.allowedBlocks).toContain("NativeProbe");
		expect(() =>
			parseFieldDocument(nativeDocument(), "page", { puckProfile: extended }, nativeExtensions),
		).not.toThrow();
		expect(() => readFieldProfile({ puckProfile: extended }, "page")).toThrow();
	});
});
