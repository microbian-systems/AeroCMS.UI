import { emptyDocument, parseDocument, type VisualDocument } from "./document.js";
import { DocumentValidationError } from "./errors.js";
import { componentDefinitions, NO_EXTENSIONS, type PuckExtensions } from "./extensions.js";

export const SITE_COLLECTION = "puck_site_sections";
export const SITE_KINDS = ["header", "footer"] as const;
export const SHARED_KINDS = [...SITE_KINDS, "theme"] as const;
export type SiteKind = (typeof SHARED_KINDS)[number];
export const SHELLS = ["host", "shared", "blank"] as const;
export type PageShell = (typeof SHELLS)[number];
export const SITE_BLOCKS = [
	"Navigation",
	"Section",
	"Container",
	"Stack",
	"Row",
	"Grid",
	"Column",
	"Columns",
	"Heading",
	"Text",
	"RichText",
	"Image",
	"Button",
	"List",
	"Divider",
	"Spacer",
];

export function parseShell(value: unknown): PageShell | undefined {
	if (value == null) return undefined;
	if (!SHELLS.includes(value as PageShell))
		throw new DocumentValidationError("Unsupported page shell");
	return value as PageShell;
}

export function parseSiteDocument(
	value: unknown,
	extensions: PuckExtensions = NO_EXTENSIONS,
): VisualDocument {
	const document = parseDocument(value, "fragment", extensions);
	const definitions = componentDefinitions(extensions);
	function visit(nodes: Array<{ type: string; props: Record<string, unknown> }>) {
		for (const node of nodes) {
			if (!SITE_BLOCKS.includes(node.type))
				throw new DocumentValidationError(
					"Shared sections support layout, text, images and links only",
				);
			for (const slot of definitions[node.type as keyof typeof definitions]?.slots ?? []) {
				if (Array.isArray(node.props[slot])) visit(node.props[slot] as typeof nodes);
			}
		}
	}
	visit(document.data.content);
	return document;
}

export function starterSection(kind: SiteKind): VisualDocument {
	const document = emptyDocument("fragment");
	if (kind === "theme") return document;
	document.data.content = [
		{
			type: "Text",
			props: {
				id: `site-${kind}-text`,
				text: kind === "header" ? "Your site name" : "Your footer text",
			},
		},
	];
	return document;
}

export interface SiteSection {
	id: string | null;
	kind: SiteKind;
	revision: string | null;
	draft: VisualDocument;
	published: VisualDocument | null;
}

export function parseSharedDocument(
	kind: SiteKind,
	value: unknown,
	extensions: PuckExtensions = NO_EXTENSIONS,
): VisualDocument {
	const document = parseSiteDocument(value, extensions);
	if (kind === "theme" && (document.data.content.length || document.theme.site))
		throw new DocumentValidationError(
			"Global themes must contain only theme values and cannot inherit themselves",
		);
	return document;
}
