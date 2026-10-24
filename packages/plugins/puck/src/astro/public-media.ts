import type { EmDashHandlers } from "emdash/astro";

import { parseDocument, resolveImages } from "../core/document.js";
import { componentDefinitions, NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import type { MediaReference } from "../core/media.js";

/** Trusted SSR only: plugin media URLs require login, while published content uses public storage URLs. */
export async function resolvePublicMedia(
	value: unknown,
	host:
		| {
				db: EmDashHandlers["db"] | (() => Promise<EmDashHandlers["db"]>);
				getPublicMediaUrl?: EmDashHandlers["getPublicMediaUrl"];
		  }
		| undefined,
	extensions: PuckExtensions = NO_EXTENSIONS,
) {
	const doc = parseDocument(value, undefined, extensions);
	const ids = new Set<string>();
	const definitions = componentDefinitions(extensions);
	function visit(nodes: Array<{ type: string; props: Record<string, unknown> }>) {
		for (const { type, props } of nodes) {
			const refs: MediaReference[] = [];
			if (type === "Image") refs.push(props.image as MediaReference);
			if (["Hero", "Card", "Testimonial"].includes(type) && props.image)
				refs.push(props.image as MediaReference);
			if (type === "LogoGrid")
				refs.push(...(props.items as Array<{ image: MediaReference }>).map((item) => item.image));
			if (type === "Gallery")
				refs.push(...(props.images as Array<{ image: MediaReference }>).map((item) => item.image));
			if (["Video", "Audio", "Download"].includes(type)) refs.push(props.media as MediaReference);
			if (type === "Video") refs.push(props.poster as MediaReference);
			for (const ref of refs) if (ref.id) ids.add(ref.id);
			for (const slot of definitions[type as keyof typeof definitions].slots)
				visit((props[slot] ?? []) as typeof nodes);
		}
	}
	visit(doc.data.content);
	if (!ids.size) return doc;
	if (!host) throw new Error("EmDash is required to resolve public media");
	const db = typeof host.db === "function" ? await host.db() : host.db;
	const media = new Map<string, { url: string; mimeType: string }>();
	const keys = [...ids];
	// Bound bind parameters for D1 and avoid one database query per image.
	for (let offset = 0; offset < keys.length; offset += 90) {
		const rows = await db
			.selectFrom("media")
			.select(["id", "storage_key", "mime_type"])
			.where("id", "in", keys.slice(offset, offset + 90))
			.where("status", "=", "ready")
			.execute();
		for (const row of rows)
			media.set(row.id, {
				mimeType: row.mime_type,
				url:
					host.getPublicMediaUrl?.(row.storage_key) ??
					`/_emdash/api/media/file/${row.storage_key.split("/").map(encodeURIComponent).join("/")}`,
			});
	}
	return resolveImages(doc, async (id) => media.get(id) ?? null, extensions);
}
