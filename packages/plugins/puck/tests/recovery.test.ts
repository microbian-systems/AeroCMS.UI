import { describe, expect, it } from "vitest";

import { readRecovery, recoveryPrefix } from "../src/admin/recovery.js";
import { emptyDocument } from "../src/core/document.js";
import { emptyPageSeo } from "../src/core/seo.js";

function storage(): Storage {
	const values = new Map<string, string>();
	return {
		get length() {
			return values.size;
		},
		key: (index) => [...values.keys()][index] ?? null,
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => {
			values.set(key, value);
		},
		removeItem: (key) => {
			values.delete(key);
		},
		clear: () => values.clear(),
	};
}
describe("browser recovery inventory", () => {
	it("separates accounts and retains independent copies of the same page", () => {
		const store = storage();
		const value = {
			version: 1,
			slug: "test",
			revision: "base",
			savedAt: "2026-10-21T12:00:00Z",
			draft: {
				title: "Title",
				description: "First tab",
				document: emptyDocument(),
				seo: { ...emptyPageSeo(), title: "Private search title", noIndex: true },
			},
		};
		store.setItem(`${recoveryPrefix("alice")}one`, JSON.stringify(value));
		store.setItem(
			`${recoveryPrefix("alice")}two`,
			JSON.stringify({
				...value,
				savedAt: "2026-10-21T12:01:00Z",
				draft: { ...value.draft, description: "Second tab" },
			}),
		);
		store.setItem(`${recoveryPrefix("alice:other")}one`, JSON.stringify(value));
		store.setItem(`${recoveryPrefix("bob")}one`, JSON.stringify(value));
		const copies = readRecovery(store, "alice");
		expect(copies[0]!.value.draft.seo).toEqual(value.draft.seo);
		expect(copies.map((copy) => copy.value.draft.description)).toEqual(["Second tab", "First tab"]);
		store.removeItem(copies[0]!.key);
		expect(readRecovery(store, "alice")).toHaveLength(1);
		expect(readRecovery(store, "bob")).toHaveLength(1);
	});
	it("ignores corrupt and unsupported records without losing untitled drafts", () => {
		const store = storage();
		const prefix = recoveryPrefix("alice");
		store.setItem(`${prefix}bad`, "broken json");
		store.setItem(`${prefix}future`, JSON.stringify({ version: 2 }));
		store.setItem(
			`${prefix}new`,
			JSON.stringify({
				version: 1,
				slug: "",
				revision: null,
				savedAt: "2026-10-21T12:00:00Z",
				draft: { title: "", description: "Incomplete but valuable", document: emptyDocument() },
			}),
		);
		expect(readRecovery(store, "alice").map((copy) => copy.value.draft.description)).toEqual([
			"Incomplete but valuable",
		]);
	});
});
