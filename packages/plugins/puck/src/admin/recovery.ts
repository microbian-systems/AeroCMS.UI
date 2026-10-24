import { z } from "zod";

import type { PageDraft } from "../core/pages.js";
import { pageSeoSchema } from "../core/seo.js";

const recoverySchema = z.object({
	version: z.literal(1),
	id: z.string().optional(),
	slug: z.string().max(100),
	revision: z.string().nullable(),
	savedAt: z.string(),
	draft: z.object({
		seo: pageSeoSchema.optional(),
		shell: z.enum(["host", "shared", "blank"]).optional(),
		path: z.string().max(500).optional(),
		title: z.string().max(200),
		description: z.string().max(500),
		document: z.unknown(),
	}),
});
export type Recovery = Omit<z.infer<typeof recoverySchema>, "draft"> & { draft: PageDraft };
export type RecoveryEntry = { key: string; value: Recovery };

// Each editing session owns its record; another tab must never replace or clear it.
export function recoveryPrefix(userId: string) {
	return `emdash:puck:recovery:v1:${encodeURIComponent(userId)}:`;
}
export function readRecovery(storage: Storage, userId: string): RecoveryEntry[] {
	const entries: RecoveryEntry[] = [];
	for (let index = 0; index < storage.length; index++) {
		const key = storage.key(index);
		if (!key?.startsWith(recoveryPrefix(userId))) continue;
		try {
			const value = recoverySchema.parse(JSON.parse(storage.getItem(key) ?? "null"));
			entries.push({ key, value: value as Recovery });
		} catch {
			/* A damaged record must not hide other recoverable drafts. */
		}
	}
	return entries.toSorted((a, b) => b.value.savedAt.localeCompare(a.value.savedAt));
}
export function exportDraft(value: unknown, slug: string) {
	const url = URL.createObjectURL(
		new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
	);
	const link = document.createElement("a");
	link.href = url;
	link.download = `${slug.replace(/[^a-z0-9-]/gi, "") || "untitled"}-draft.json`;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
