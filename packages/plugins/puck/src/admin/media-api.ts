import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

import type { MediaKind, MediaReference } from "../core/media.js";

export interface MediaItem extends MediaReference {
	filename: string;
	mimeType: string;
}
export async function searchMedia(
	kind: MediaKind,
	search: string,
	cursor?: string,
	signal?: AbortSignal,
) {
	const query = new URLSearchParams({ limit: "30" });
	if (kind !== "file") query.set("mimeType", `${kind}/`);
	if (search.trim()) query.set("q", search.trim().slice(0, 200));
	if (cursor) query.set("cursor", cursor);
	return parseApiResponse<{ items: MediaItem[]; nextCursor?: string }>(
		await apiFetch(`/_emdash/api/media?${query}`, { signal }),
	);
}
/** Core enforces upload permissions, MIME/size limits and configured storage. */
export async function uploadMedia(file: File, signal?: AbortSignal) {
	const body = new FormData();
	body.append("file", file);
	body.append("ensureUniqueFilename", "true");
	const result = await parseApiResponse<{ item: MediaItem }>(
		await apiFetch("/_emdash/api/media", { method: "POST", body, signal }),
	);
	return result.item;
}
