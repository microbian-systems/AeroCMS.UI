import type { Data } from "@puckeditor/core";

import { parseBindings } from "./bindings.js";
import { parseContentQuery, queryKey, QUERY_BUDGET } from "./content-query.js";
import { NO_EXTENSIONS, componentDefinitions, type PuckExtensions } from "./extensions.js";
import { matchesMedia, type MediaKind, type MediaReference } from "./media.js";
import { COMPONENTS, type Blocks } from "./registry.js";
import { record, string, safeUrl } from "./validation.js";
export { safeUrl } from "./validation.js";

import { DocumentValidationError } from "./errors.js";
import { migrateDocument } from "./migrations.js";
import { LEGACY_THEME, parseTheme, type PageTheme } from "./theme.js";

export { DocumentValidationError } from "./errors.js";

export type { Blocks } from "./registry.js";

export interface VisualDocument {
	version: 2;
	theme: PageTheme;
	componentSet: "page" | "fragment";
	data: Data<Blocks>;
}

export const MAX_DOCUMENT_BYTES = 1_000_000;
const COMPONENT_ID = /^[a-zA-Z0-9_-]+$/;

export function emptyDocument(
	componentSet: VisualDocument["componentSet"] = "page",
): VisualDocument {
	return {
		version: 2,
		theme: { ...LEGACY_THEME },
		componentSet,
		data: { root: { props: {} }, content: [] },
	};
}

/** Migrate older documents, then validate the complete current representation. */
export function parseDocument(
	value: unknown,
	expectedSet?: VisualDocument["componentSet"],
	extensions: PuckExtensions = NO_EXTENSIONS,
): VisualDocument {
	const serialized = JSON.stringify(value);
	if (!serialized || new TextEncoder().encode(serialized).length > MAX_DOCUMENT_BYTES)
		throw new DocumentValidationError("Visual document exceeds 1 MB");
	const doc = migrateDocument(record(value));
	const theme = parseTheme(doc.theme);
	if (doc.componentSet !== "page" && doc.componentSet !== "fragment")
		throw new DocumentValidationError("Unknown component set");
	if (expectedSet && doc.componentSet !== expectedSet)
		throw new DocumentValidationError(`Expected a ${expectedSet} document`);
	const data = record(doc.data);
	if (data.zones && Object.keys(record(data.zones)).length)
		throw new DocumentValidationError("Legacy zones are not supported; use Columns slots");
	const root = record(data.root);
	const rootProps = record(root.props ?? {});
	if (Object.keys(rootProps).some((key) => key !== "id"))
		throw new DocumentValidationError("Unknown root property");
	const definitions = componentDefinitions(extensions);
	const ids = new Set<string>();
	const queries = new Set<string>();
	let count = 0;
	function nodes(list: unknown, depth: number, parent?: string): unknown[] {
		if (!Array.isArray(list) || depth > 8)
			throw new DocumentValidationError("Invalid or deeply nested component list");
		return list.map((raw) => {
			if (++count > 200)
				throw new DocumentValidationError("A document may contain at most 200 components");
			const node = record(raw);
			const type = string(node.type, 50);
			if (parent === "Grid" && type !== "Column")
				throw new DocumentValidationError("Grid accepts Column blocks only");
			if (parent === "Actions" && type !== "Button")
				throw new DocumentValidationError("Action slots accept Button blocks only");
			if (!Object.hasOwn(definitions, type))
				throw new DocumentValidationError(`Unsupported component: ${type}`);
			const definition = definitions[type as keyof typeof definitions];
			if (!definition.sets.includes(doc.componentSet as "page" | "fragment"))
				throw new DocumentValidationError(`Unsupported component: ${type}`);
			const p = record(node.props);
			const id = string(p.id, 200);
			if (!COMPONENT_ID.test(id) || ids.has(id))
				throw new DocumentValidationError("Component IDs must be unique and nonempty");
			ids.add(id);
			let parsed: Record<string, unknown>;
			try {
				parsed = record(definition.parseProps(p));
			} catch (error) {
				if (error instanceof DocumentValidationError) throw error;
				throw new DocumentValidationError(`Invalid properties on ${type}`);
			}
			if (Object.hasOwn(parsed, "id"))
				throw new DocumentValidationError("Component parsers cannot replace IDs");
			const props: Record<string, unknown> = { ...parsed, id };
			if (type === "ContentList" && props.source) {
				queries.add(queryKey(parseContentQuery(props)));
				if (queries.size > QUERY_BUDGET)
					throw new DocumentValidationError(
						"Use at most five distinct content queries per document",
					);
			}
			if (p.bindings !== undefined && Object.hasOwn(COMPONENTS, type))
				props.bindings = parseBindings(p.bindings, type);
			for (const slot of definition.slots) {
				// Legacy Hero records predate the action slot and retain their original shape.
				if (type === "Hero" && slot === "actions" && p[slot] === undefined) continue;
				const actions = slot === "actions" && ["Hero", "Card", "CTA"].includes(type);
				props[slot] = nodes(p[slot], depth + 1, actions ? "Actions" : type);
			}
			if (Object.keys(p).some((key) => !Object.hasOwn(props, key)))
				throw new DocumentValidationError(`Unknown property on ${type}`);
			return { type, props };
		});
	}
	return {
		version: 2,
		theme,
		componentSet: doc.componentSet,
		data: { root: { props: {} }, content: nodes(data.content, 0) },
	} as VisualDocument;
}

/** Resolve all media IDs against EmDash at save and render time. Never trust an editor-provided media URL. */
export async function resolveImages(
	document: VisualDocument,
	get: (id: string) => Promise<{ url: string; mimeType: string } | null>,
	extensions: PuckExtensions = NO_EXTENSIONS,
): Promise<VisualDocument> {
	const result = parseDocument(document, undefined, extensions);
	const definitions = componentDefinitions(extensions);
	const cache = new Map<string, Promise<{ url: string; mimeType: string } | null>>();
	async function resolve(ref: MediaReference, kind: MediaKind) {
		if (!ref.id) {
			ref.url = "";
			return;
		}
		let pending = cache.get(ref.id);
		if (!pending) {
			pending = get(ref.id);
			cache.set(ref.id, pending);
		}
		const media = await pending;
		if (!media || !matchesMedia(kind, media.mimeType))
			throw new DocumentValidationError(
				kind === "image"
					? "Selected image is missing or is not an image"
					: `Selected ${kind} is missing or has the wrong media type`,
			);
		ref.url = safeUrl(media.url);
	}
	async function visit(nodes: Array<{ type: string; props: Record<string, unknown> }>) {
		for (const node of nodes) {
			if (node.type === "Image") await resolve(node.props.image as MediaReference, "image");
			if (["Hero", "Card", "Testimonial"].includes(node.type) && node.props.image)
				await resolve(node.props.image as MediaReference, "image");
			if (node.type === "LogoGrid")
				for (const item of node.props.items as Array<{ image: MediaReference }>)
					await resolve(item.image, "image");
			if (node.type === "Gallery")
				for (const item of node.props.images as Array<{ image: MediaReference }>)
					await resolve(item.image, "image");
			if (["Video", "Audio", "Download"].includes(node.type))
				await resolve(
					node.props.media as MediaReference,
					node.type === "Download" ? "file" : node.type === "Video" ? "video" : "audio",
				);
			if (node.type === "Video") await resolve(node.props.poster as MediaReference, "image");
			for (const slot of definitions[node.type as keyof typeof definitions].slots)
				await visit((node.props[slot] ?? []) as typeof nodes);
		}
	}
	await visit(result.data.content);
	return result;
}
