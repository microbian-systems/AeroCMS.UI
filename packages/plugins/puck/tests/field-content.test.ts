import { describe, expect, it } from "vitest";

import { emptyDocument } from "../src/core/document.js";
import { entryFieldDocument } from "../src/core/field-content.js";

describe("entry fragment rendering", () => {
	it("leaves entries without the optional field unchanged", () => {
		expect(entryFieldDocument({ data: { title: "Existing article" } }, "visual")).toBeNull();
		expect(entryFieldDocument({ data: { visual: null } }, "visual")).toBeNull();
		expect(entryFieldDocument({ data: {} }, "toString")).toBeNull();
	});
	it("renders the loader-selected snapshot without mutating it", () => {
		const visual = emptyDocument("fragment");
		visual.data.content = [
			{ type: "Heading", props: { id: "title", text: "Saved draft", level: "h2" } },
		];
		const entry = { data: { visual } };
		const before = structuredClone(entry);
		const result = entryFieldDocument(entry, "visual");
		expect(JSON.stringify(result)).toContain("Saved draft");
		expect(entry).toEqual(before);
	});
	it("rejects page documents and invalid blocks in a fragment slot", () => {
		expect(() => entryFieldDocument({ data: { visual: emptyDocument("page") } }, "visual")).toThrow(
			"Expected a fragment",
		);
		const visual = emptyDocument("fragment");
		visual.data.content = [{ type: "Unknown" as never, props: { id: "unknown" } }];
		expect(() => entryFieldDocument({ data: { visual } }, "visual")).toThrow(
			"Unsupported component",
		);
	});
});
