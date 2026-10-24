import { DocumentValidationError } from "./errors.js";
import { sanitizeRichText } from "./rich-text.js";
import { record, string } from "./validation.js";

export function structuredItems<T>(
	value: unknown,
	keys: string[],
	max: number,
	parse: (item: Record<string, unknown>) => T,
): T[] {
	if (!Array.isArray(value) || value.length > max)
		throw new DocumentValidationError(`Expected at most ${max} items`);
	return value.map((raw) => {
		const item = record(raw);
		if (Object.keys(item).some((key) => !keys.includes(key)))
			throw new DocumentValidationError("Unknown item property");
		return parse(item);
	});
}

export function panelItems(value: unknown) {
	return structuredItems(value, ["title", "body"], 20, (item) => ({
		title: string(item.title, 300),
		body: sanitizeRichText(item.body),
	}));
}

export function tableColumns(value: unknown) {
	return structuredItems(value, ["label"], 12, (item) => ({ label: string(item.label, 300) }));
}

export function tableRows(value: unknown) {
	return structuredItems(value, ["cells"], 100, (item) => ({
		cells: structuredItems(item.cells, ["text"], 12, (cell) => ({ text: string(cell.text, 4000) })),
	}));
}

const UNSAFE_URL_CHARACTERS = /[\\\s]/;
const YOUTUBE_PATH = /^\/(?:embed|shorts)\/([^/]+)$/;
const YOUTUBE_ID = /^[a-zA-Z0-9_-]{11}$/;
const VIMEO_PATH = /^\/(?:video\/)?([0-9]{1,12})$/;
const FORM_ID = /^[a-zA-Z0-9_-]+$/;

export type EmbedProvider = "youtube" | "vimeo";

/** Store a provider URL, but construct iframe URLs from the validated video ID only. */
export function embedSource(provider: EmbedProvider, value: unknown): string {
	const raw = string(value, 2000);
	if (!raw) return "";
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		throw new DocumentValidationError("Invalid video URL");
	}
	if (
		url.protocol !== "https:" ||
		url.username ||
		url.password ||
		url.port ||
		UNSAFE_URL_CHARACTERS.test(raw)
	)
		throw new DocumentValidationError("Use an HTTPS video URL");
	if (provider === "youtube") {
		const host = url.hostname;
		const id =
			host === "youtu.be"
				? url.pathname.slice(1)
				: ["youtube.com", "www.youtube.com", "www.youtube-nocookie.com"].includes(host)
					? url.pathname === "/watch"
						? url.searchParams.get("v")
						: YOUTUBE_PATH.exec(url.pathname)?.[1]
					: null;
		if (id && YOUTUBE_ID.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
	} else if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(url.hostname)) {
		const id = VIMEO_PATH.exec(url.pathname)?.[1];
		if (id) return `https://player.vimeo.com/video/${id}`;
	}
	throw new DocumentValidationError("URL does not match the selected video provider");
}

export function formIdentifier(value: unknown): string {
	const id = string(value, 200);
	if (id && !FORM_ID.test(id)) throw new DocumentValidationError("Use an EmDash form ID or slug");
	return id;
}
