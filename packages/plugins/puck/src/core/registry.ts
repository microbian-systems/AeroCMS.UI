import type { Fields, Slot } from "@puckeditor/core";

import { appearanceProps } from "./appearance.js";
import type { FieldBindings } from "./bindings.js";
import { parseContentQuery } from "./content-query.js";
import { DocumentValidationError } from "./errors.js";
import { layoutProps, type LayoutType } from "./layout.js";
import { featureItems, logoItems } from "./marketing.js";
import {
	defaultImageDisplay,
	emptyMedia,
	imageDisplayField,
	imageDisplay,
	imageProps,
	mediaChoice,
	mediaNumber,
	mediaReference,
	referenceField,
} from "./media.js";
import { sanitizeRichText } from "./rich-text.js";
import { embedSource, formIdentifier, panelItems, tableColumns, tableRows } from "./structured.js";
import { record, safeUrl, string } from "./validation.js";

export type ComponentSet = "page" | "fragment";
type Definition<P extends Record<string, unknown>> = {
	parseProps: (props: Record<string, unknown>) => P;
	fields: Fields<P>;
	defaultProps: P;
	sets: ComponentSet[];
	slots: (keyof P & string)[];
};
function define<P extends Record<string, unknown>>(definition: Definition<P>): Definition<P> {
	return definition;
}
function choice<T extends string>(value: unknown, options: readonly T[]): T {
	if (typeof value !== "string" || !options.includes(value as T))
		throw new DocumentValidationError("Invalid component option");
	return value as T;
}
// Child nodes are walked centrally so every slot shares the ID, depth and count limits.
function slot(value: unknown): Slot {
	if (!Array.isArray(value)) throw new DocumentValidationError("Invalid component slot");
	return value as Slot;
}
const both: ComponentSet[] = ["page", "fragment"];
const headingLevels = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;
const headingField = {
	type: "select",
	options: headingLevels.map((value) => ({ label: value.toUpperCase(), value })),
} as const;
const actionField = { type: "slot" as const, allow: ["Button"] };
type HeroProps = {
	title: string;
	text: string;
	variant?: "legacy" | "stacked" | "split" | "background";
	eyebrow?: string;
	level?: (typeof headingLevels)[number];
	image?: ReturnType<typeof mediaReference>;
	alt?: string;
	display?: ReturnType<typeof imageDisplay>;
	actions?: Slot;
} & ReturnType<typeof appearanceProps>;
type CardProps = {
	title: string;
	text: string;
	level: (typeof headingLevels)[number];
	variant: "stacked" | "split";
	content: Slot;
	actions: Slot;
} & ImageProps;
type CTAProps = {
	title: string;
	text: string;
	level: (typeof headingLevels)[number];
	variant: "stacked" | "inline";
	actions: Slot;
} & ReturnType<typeof appearanceProps>;

function layoutDefinition(type: LayoutType) {
	return define({
		parseProps: (p) => ({
			content: slot(p.content),
			...layoutProps(p, type),
			...appearanceProps(p),
		}),
		fields: { content: { type: "slot", ...(type === "Grid" ? { allow: ["Column"] } : {}) } },
		defaultProps: { content: [] },
		sets: both,
		slots: ["content"],
	});
}

type ImageProps = ReturnType<typeof imageProps> & ReturnType<typeof appearanceProps>;
type GalleryProps = {
	images: ReturnType<typeof imageProps>[];
	columns: "2" | "3" | "4";
	gap: number;
} & ReturnType<typeof appearanceProps>;
type VideoProps = {
	media: ReturnType<typeof mediaReference>;
	poster: ReturnType<typeof mediaReference>;
	caption: string;
	loop: "off" | "on";
	muted: "off" | "on";
} & ReturnType<typeof appearanceProps>;
type AudioProps = Omit<VideoProps, "poster" | "muted">;
type DownloadProps = { media: ReturnType<typeof mediaReference>; label: string } & ReturnType<
	typeof appearanceProps
>;

/** Server-safe property contracts; the renderer and browser fields are keyed to these definitions. */
export const COMPONENTS = {
	ContentList: define({
		parseProps: (p) => ({
			...parseContentQuery(p),
			title: string(p.title, 300),
			emptyText: string(p.emptyText, 300),
			layout: choice(p.layout, ["list", "grid"]),
			...appearanceProps(p),
		}),
		fields: {
			source: { type: "text" },
			limit: { type: "number", min: 1, max: 12 },
			order: {
				type: "select",
				options: [
					{ label: "Newest", value: "newest" },
					{ label: "Oldest", value: "oldest" },
				],
			},
			title: { type: "text" },
			emptyText: { type: "text" },
			layout: {
				type: "select",
				options: [
					{ label: "List", value: "list" },
					{ label: "Grid", value: "grid" },
				],
			},
		},
		defaultProps: {
			source: "",
			limit: 6,
			order: "newest",
			title: "",
			emptyText: "",
			layout: "list",
		},
		sets: both,
		slots: [],
	}),
	Navigation: define({
		parseProps: (p) => ({
			menu: string(p.menu, 100),
			label: string(p.label, 200),
			mobileLabel: string(p.mobileLabel, 100),
			layout: choice(p.layout, ["horizontal", "vertical"]),
			...appearanceProps(p),
		}),
		fields: {
			menu: { type: "text" },
			label: { type: "text" },
			mobileLabel: { type: "text" },
			layout: {
				type: "select",
				options: [
					{ label: "Horizontal", value: "horizontal" },
					{ label: "Vertical", value: "vertical" },
				],
			},
		},
		defaultProps: { menu: "", label: "Navigation", mobileLabel: "Menu", layout: "horizontal" },
		sets: both,
		slots: [],
	}),
	Table: define({
		parseProps: (p) => ({
			caption: string(p.caption, 500),
			columns: tableColumns(p.columns),
			rows: tableRows(p.rows),
			rowHeaders: choice(p.rowHeaders, ["off", "on"]),
			...appearanceProps(p),
		}),
		fields: {
			caption: { type: "text" },
			columns: { type: "array", max: 12, arrayFields: { label: { type: "text" } } },
			rows: {
				type: "array",
				max: 100,
				arrayFields: {
					cells: { type: "array", max: 12, arrayFields: { text: { type: "textarea" } } },
				},
			},
			rowHeaders: {
				type: "radio",
				options: [
					{ label: "Off", value: "off" },
					{ label: "On", value: "on" },
				],
			},
		},
		defaultProps: {
			caption: "Comparison",
			columns: [{ label: "Feature" }, { label: "Details" }],
			rows: [{ cells: [{ text: "Feature name" }, { text: "Description" }] }],
			rowHeaders: "on",
		},
		sets: both,
		slots: [],
	}),
	Accordion: define({
		parseProps: (p) => ({ items: panelItems(p.items), ...appearanceProps(p) }),
		fields: {
			items: {
				type: "array",
				max: 20,
				arrayFields: { title: { type: "text" }, body: { type: "richtext" } },
			},
		},
		defaultProps: {
			items: [{ title: "Frequently asked question", body: "<p>Write an answer.</p>" }],
		},
		sets: both,
		slots: [],
	}),
	Tabs: define({
		parseProps: (p) => ({
			label: string(p.label, 300),
			items: panelItems(p.items),
			...appearanceProps(p),
		}),
		fields: {
			label: { type: "text" },
			items: {
				type: "array",
				max: 20,
				arrayFields: { title: { type: "text" }, body: { type: "richtext" } },
			},
		},
		defaultProps: {
			label: "Information",
			items: [
				{ title: "Overview", body: "<p>Add an overview.</p>" },
				{ title: "Details", body: "<p>Add details.</p>" },
			],
		},
		sets: both,
		slots: [],
	}),
	Embed: define({
		parseProps: (p) => {
			const provider = choice(p.provider, ["youtube", "vimeo"]);
			embedSource(provider, p.url);
			return {
				provider,
				url: string(p.url, 2000),
				title: string(p.title, 300),
				...appearanceProps(p),
			};
		},
		fields: {
			provider: {
				type: "select",
				options: [
					{ label: "YouTube", value: "youtube" },
					{ label: "Vimeo", value: "vimeo" },
				],
			},
			url: { type: "text" },
			title: { type: "text" },
		},
		defaultProps: { provider: "youtube", url: "", title: "Video" },
		sets: both,
		slots: [],
	}),
	Form: define({
		parseProps: (p) => ({
			formId: formIdentifier(p.formId),
			title: string(p.title, 300),
			height: mediaNumber(p.height, 200, 1600),
			...appearanceProps(p),
		}),
		fields: {
			formId: { type: "text" },
			title: { type: "text" },
			height: { type: "number", min: 200, max: 1600 },
		},
		defaultProps: { formId: "", title: "Contact form", height: 600 },
		sets: both,
		slots: [],
	}),
	Container: layoutDefinition("Container"),
	Stack: layoutDefinition("Stack"),
	Row: layoutDefinition("Row"),
	Grid: layoutDefinition("Grid"),
	Column: layoutDefinition("Column"),
	Hero: define<HeroProps>({
		parseProps: (p) => ({
			title: string(p.title, 300),
			text: string(p.text),
			...(p.variant === undefined
				? {}
				: { variant: choice(p.variant, ["legacy", "stacked", "split", "background"] as const) }),
			...(p.eyebrow === undefined ? {} : { eyebrow: string(p.eyebrow, 300) }),
			...(p.level === undefined ? {} : { level: choice(p.level, headingLevels) }),
			...(p.image === undefined ? {} : { image: mediaReference(p.image) }),
			...(p.alt === undefined ? {} : { alt: string(p.alt, 1000) }),
			...(p.display === undefined ? {} : { display: imageDisplay(p.display) }),
			...(p.actions === undefined ? {} : { actions: slot(p.actions) }),
			...appearanceProps(p),
		}),
		fields: {
			title: { type: "text", contentEditable: true },
			text: { type: "textarea", contentEditable: true },
			variant: {
				type: "select",
				options: ["legacy", "stacked", "split", "background"].map((value) => ({
					label: value,
					value,
				})),
			},
			eyebrow: { type: "text", contentEditable: true },
			level: headingField,
			image: { type: "object", objectFields: { id: { type: "text" }, url: { type: "text" } } },
			alt: { type: "text" },
			display: imageDisplayField,
			actions: actionField,
		},
		defaultProps: {
			title: "Welcome",
			text: "Tell your story.",
			variant: "split",
			eyebrow: "",
			level: "h1",
			image: emptyMedia(),
			alt: "",
			display: { ...defaultImageDisplay, aspectRatio: "4/3" },
			actions: [],
		},
		sets: ["page"],
		slots: ["actions"],
	}),
	Card: define<CardProps>({
		parseProps: (p) => ({
			title: string(p.title, 300),
			text: string(p.text),
			level: choice(p.level, headingLevels),
			variant: choice(p.variant, ["stacked", "split"]),
			content: slot(p.content),
			actions: slot(p.actions),
			...imageProps(p),
			...appearanceProps(p),
		}),
		fields: {
			title: { type: "text", contentEditable: true },
			text: { type: "textarea", contentEditable: true },
			level: headingField,
			variant: {
				type: "select",
				options: ["stacked", "split"].map((value) => ({ label: value, value })),
			},
			image: referenceField,
			alt: { type: "text" },
			caption: { type: "textarea" },
			display: imageDisplayField,
			content: { type: "slot" },
			actions: actionField,
		},
		defaultProps: {
			title: "Card title",
			text: "Describe this item.",
			level: "h2",
			variant: "stacked",
			image: emptyMedia(),
			alt: "",
			display: { ...defaultImageDisplay, aspectRatio: "4/3" },
			content: [],
			actions: [],
		},
		sets: both,
		slots: ["content", "actions"],
	}),
	CTA: define<CTAProps>({
		parseProps: (p) => ({
			title: string(p.title, 300),
			text: string(p.text),
			level: choice(p.level, headingLevels),
			variant: choice(p.variant, ["stacked", "inline"]),
			actions: slot(p.actions),
			...appearanceProps(p),
		}),
		fields: {
			title: { type: "text", contentEditable: true },
			text: { type: "textarea", contentEditable: true },
			level: headingField,
			variant: {
				type: "select",
				options: ["stacked", "inline"].map((value) => ({ label: value, value })),
			},
			actions: actionField,
		},
		defaultProps: {
			title: "Take the next step",
			text: "Tell visitors what to do next.",
			level: "h2",
			variant: "inline",
			actions: [],
		},
		sets: both,
		slots: ["actions"],
	}),
	FeatureList: define({
		parseProps: (p) => ({
			items: featureItems(p.items),
			level: choice(p.level, headingLevels),
			columns: choice(p.columns, ["1", "2", "3", "4"] as const),
			gap: mediaNumber(p.gap, 0, 80),
			...appearanceProps(p),
		}),
		fields: {
			items: {
				type: "array",
				max: 50,
				arrayFields: {
					title: { type: "text" },
					text: { type: "textarea" },
					href: { type: "text" },
				},
			},
			level: headingField,
			columns: {
				type: "select",
				options: ["1", "2", "3", "4"].map((value) => ({ label: value, value })),
			},
			gap: { type: "number", min: 0, max: 80 },
		},
		defaultProps: {
			items: [
				{ title: "A useful feature", text: "Describe how this helps your audience.", href: "" },
			],
			level: "h3",
			columns: "3",
			gap: 24,
		},
		sets: both,
		slots: [],
	}),
	Testimonial: define<
		ImageProps & { quote: string; author: string; detail: string; citation: string }
	>({
		parseProps: (p) => ({
			quote: string(p.quote, 8000),
			author: string(p.author, 300),
			detail: string(p.detail, 500),
			citation: safeUrl(p.citation),
			...imageProps(p),
			...appearanceProps(p),
		}),
		fields: {
			quote: { type: "textarea", contentEditable: true },
			author: { type: "text", contentEditable: true },
			detail: { type: "text", contentEditable: true },
			citation: { type: "text" },
			image: referenceField,
			alt: { type: "text" },
			display: imageDisplayField,
		},
		defaultProps: {
			quote: "Share a customer's experience.",
			author: "Customer name",
			detail: "Role, organization",
			citation: "",
			image: emptyMedia(),
			alt: "",
			display: { ...defaultImageDisplay, aspectRatio: "1/1" },
		},
		sets: both,
		slots: [],
	}),
	LogoGrid: define({
		parseProps: (p) => ({
			items: logoItems(p.items),
			columns: choice(p.columns, ["2", "3", "4", "5", "6"] as const),
			gap: mediaNumber(p.gap, 0, 80),
			height: mediaNumber(p.height, 32, 160),
			...appearanceProps(p),
		}),
		fields: {
			items: {
				type: "array",
				max: 50,
				arrayFields: { image: referenceField, name: { type: "text" }, href: { type: "text" } },
			},
			columns: {
				type: "select",
				options: ["2", "3", "4", "5", "6"].map((value) => ({ label: value, value })),
			},
			gap: { type: "number", min: 0, max: 80 },
			height: { type: "number", min: 32, max: 160 },
		},
		defaultProps: {
			items: [{ image: emptyMedia(), name: "Organization", href: "" }],
			columns: "4",
			gap: 24,
			height: 64,
		},
		sets: both,
		slots: [],
	}),
	Heading: define({
		parseProps: (p) => ({
			text: string(p.text, 500),
			level: choice(p.level, ["h1", "h2", "h3", "h4", "h5", "h6"] as const),
			...appearanceProps(p),
		}),
		fields: {
			text: { type: "text", contentEditable: true },
			level: {
				type: "select",
				options: [
					{ label: "H1", value: "h1" },
					{ label: "H2", value: "h2" },
					{ label: "H3", value: "h3" },
					{ label: "H4", value: "h4" },
					{ label: "H5", value: "h5" },
					{ label: "H6", value: "h6" },
				],
			},
		},
		defaultProps: { text: "Heading", level: "h2" },
		sets: both,
		slots: [],
	}),
	Text: define({
		parseProps: (p) => ({ text: string(p.text), ...appearanceProps(p) }),
		fields: { text: { type: "textarea", contentEditable: true } },
		defaultProps: { text: "Write your text here." },
		sets: both,
		slots: [],
	}),
	RichText: define({
		parseProps: (p) => ({ html: sanitizeRichText(p.html), ...appearanceProps(p) }),
		fields: {
			html: {
				type: "richtext",
				contentEditable: true,
				options: {
					link: { openOnClick: false, HTMLAttributes: { target: null, rel: null } },
				},
			},
		},
		defaultProps: { html: "<p>Write your <strong>rich text</strong> here.</p>" },
		sets: both,
		slots: [],
	}),
	List: define({
		parseProps: (p) => {
			if (!Array.isArray(p.items) || p.items.length > 100)
				throw new DocumentValidationError("Lists may contain at most 100 items");
			if (
				typeof p.start !== "number" ||
				!Number.isInteger(p.start) ||
				p.start < 1 ||
				p.start > 10_000
			)
				throw new DocumentValidationError("List start must be 1–10000");
			return {
				items: p.items.map((item) => {
					const value = record(item);
					if (Object.keys(value).some((key) => key !== "text"))
						throw new DocumentValidationError("Unknown list item property");
					return { text: string(value.text, 2_000) };
				}),
				style: choice(p.style, ["unordered", "ordered"] as const),
				start: p.start,
				...appearanceProps(p),
			};
		},
		fields: {
			items: {
				type: "array",
				max: 100,
				arrayFields: { text: { type: "textarea" } },
				defaultItemProps: { text: "List item" },
			},
			style: {
				type: "select",
				options: [
					{ label: "Bulleted", value: "unordered" },
					{ label: "Numbered", value: "ordered" },
				],
			},
			start: { type: "number", min: 1, max: 10_000 },
		},
		defaultProps: {
			items: [{ text: "First item" }, { text: "Second item" }],
			style: "unordered",
			start: 1,
		},
		sets: both,
		slots: [],
	}),
	Quote: define({
		parseProps: (p) => ({
			text: string(p.text),
			attribution: string(p.attribution, 500),
			citation: safeUrl(p.citation),
			...appearanceProps(p),
		}),
		fields: {
			text: { type: "textarea", contentEditable: true },
			attribution: { type: "text" },
			citation: { type: "text" },
		},
		defaultProps: { text: "A thought worth sharing.", attribution: "", citation: "" },
		sets: both,
		slots: [],
	}),
	Divider: define({
		parseProps: (p) => ({ ...appearanceProps(p) }),
		fields: {},
		defaultProps: {},
		sets: both,
		slots: [],
	}),
	Code: define({
		parseProps: (p) => ({
			code: string(p.code, 50_000),
			caption: string(p.caption, 500),
			wrap: choice(p.wrap, ["scroll", "wrap"] as const),
			...appearanceProps(p),
		}),
		fields: {
			code: { type: "textarea" },
			caption: { type: "text" },
			wrap: {
				type: "select",
				options: [
					{ label: "Scroll long lines", value: "scroll" },
					{ label: "Wrap long lines", value: "wrap" },
				],
			},
		},
		defaultProps: { code: 'console.log("Hello, world!");', caption: "", wrap: "scroll" },
		sets: both,
		slots: [],
	}),
	Image: define<ImageProps>({
		parseProps: (p) => ({ ...imageProps(p), ...appearanceProps(p) }),
		fields: {
			image: referenceField,
			alt: { type: "text" },
			caption: { type: "textarea" },
			display: imageDisplayField,
		},
		defaultProps: {
			image: emptyMedia(),
			alt: "",
			caption: "",
			display: { ...defaultImageDisplay },
		},
		sets: both,
		slots: [],
	}),
	Gallery: define<GalleryProps>({
		parseProps: (p) => {
			if (!Array.isArray(p.images) || p.images.length > 50)
				throw new DocumentValidationError("A gallery may contain at most 50 images");
			return {
				images: p.images.map((item) => {
					const raw = record(item);
					if (Object.keys(raw).some((key) => !["image", "alt", "caption", "display"].includes(key)))
						throw new DocumentValidationError("Unknown gallery item property");
					return imageProps(raw);
				}),
				columns: mediaChoice(p.columns, ["2", "3", "4"]),
				gap: mediaNumber(p.gap, 0, 64),
				...appearanceProps(p),
			};
		},
		fields: {
			images: {
				type: "array",
				max: 50,
				arrayFields: {
					image: referenceField,
					alt: { type: "text" },
					caption: { type: "textarea" },
					display: imageDisplayField,
				},
				defaultItemProps: {
					image: emptyMedia(),
					alt: "",
					caption: "",
					display: { ...defaultImageDisplay, aspectRatio: "4/3" },
				},
			},
			columns: {
				type: "select",
				options: ["2", "3", "4"].map((value) => ({ label: value, value })),
			},
			gap: { type: "number", min: 0, max: 64 },
		},
		defaultProps: { images: [], columns: "3", gap: 16 },
		sets: both,
		slots: [],
	}),
	Video: define<VideoProps>({
		parseProps: (p) => ({
			media: mediaReference(p.media),
			poster: mediaReference(p.poster),
			caption: string(p.caption, 2000),
			loop: mediaChoice(p.loop, ["off", "on"]),
			muted: mediaChoice(p.muted, ["off", "on"]),
			...appearanceProps(p),
		}),
		fields: {
			media: referenceField,
			poster: referenceField,
			caption: { type: "textarea" },
			loop: {
				type: "select",
				options: [
					{ label: "Off", value: "off" },
					{ label: "On", value: "on" },
				],
			},
			muted: {
				type: "select",
				options: [
					{ label: "Off", value: "off" },
					{ label: "On", value: "on" },
				],
			},
		},
		defaultProps: {
			media: emptyMedia(),
			poster: emptyMedia(),
			caption: "",
			loop: "off",
			muted: "off",
		},
		sets: both,
		slots: [],
	}),
	Audio: define<AudioProps>({
		parseProps: (p) => ({
			media: mediaReference(p.media),
			caption: string(p.caption, 2000),
			loop: mediaChoice(p.loop, ["off", "on"]),
			...appearanceProps(p),
		}),
		fields: {
			media: referenceField,
			caption: { type: "textarea" },
			loop: {
				type: "select",
				options: [
					{ label: "Off", value: "off" },
					{ label: "On", value: "on" },
				],
			},
		},
		defaultProps: { media: emptyMedia(), caption: "", loop: "off" },
		sets: both,
		slots: [],
	}),
	Download: define<DownloadProps>({
		parseProps: (p) => ({
			media: mediaReference(p.media),
			label: string(p.label, 500),
			...appearanceProps(p),
		}),
		fields: { media: referenceField, label: { type: "text" } },
		defaultProps: { media: emptyMedia(), label: "Download file" },
		sets: both,
		slots: [],
	}),
	Button: define({
		parseProps: (p) => ({
			label: string(p.label, 200),
			href: safeUrl(p.href, true),
			...appearanceProps(p),
		}),
		fields: { label: { type: "text" }, href: { type: "text" } },
		defaultProps: { label: "Learn more", href: "/" },
		sets: both,
		slots: [],
	}),
	Columns: define({
		parseProps: (p) => ({
			columns: choice(p.columns, ["2", "3"] as const),
			content: slot(p.content),
			...appearanceProps(p),
		}),
		fields: {
			columns: {
				type: "select",
				options: [
					{ label: "2", value: "2" },
					{ label: "3", value: "3" },
				],
			},
			content: { type: "slot" },
		},
		defaultProps: { columns: "2", content: [] },
		sets: both,
		slots: ["content"],
	}),
	Section: define({
		parseProps: (p) => ({ content: slot(p.content), ...appearanceProps(p) }),
		fields: { content: { type: "slot" } },
		defaultProps: { content: [] },
		sets: both,
		slots: ["content"],
	}),
	Spacer: define({
		parseProps: (p) => {
			if (
				typeof p.height !== "number" ||
				!Number.isFinite(p.height) ||
				p.height < 0 ||
				p.height > 240
			)
				throw new DocumentValidationError("Spacer height must be 0–240");
			return { height: p.height, ...appearanceProps(p) };
		},
		fields: { height: { type: "number", min: 0, max: 240 } },
		defaultProps: { height: 32 },
		sets: both,
		slots: [],
	}),
};

export type BlockType = keyof typeof COMPONENTS;
export type Blocks = {
	[K in BlockType]: ReturnType<(typeof COMPONENTS)[K]["parseProps"]> & { bindings?: FieldBindings };
};
export const BLOCK_TYPES = Object.keys(COMPONENTS) as BlockType[];
export function allowedBlocks(set: ComponentSet): BlockType[] {
	return BLOCK_TYPES.filter((type) => COMPONENTS[type].sets.includes(set));
}
