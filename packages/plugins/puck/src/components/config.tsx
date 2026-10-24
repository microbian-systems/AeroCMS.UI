import type { Config } from "@puckeditor/core";
import { createElement, useContext, type ComponentType, type ReactNode } from "react";

import { appearanceAttributes } from "../core/appearance.js";
import { resolveBoundProps } from "../core/bindings.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import { layoutStyle, type LayoutType } from "../core/layout.js";
import { imageStyle } from "../core/media.js";
import {
	COMPONENTS,
	BLOCK_TYPES,
	allowedBlocks,
	type Blocks,
	type BlockType,
	type ComponentSet,
} from "../core/registry.js";
import { responsiveAttributes } from "../core/responsive.js";
import { embedSource } from "../core/structured.js";
import { LEGACY_THEME, themeStyle, type PageTheme } from "../core/theme.js";
import { ContentList } from "./ContentList.js";
import { EntryBindings } from "./EntryBindings.js";
import { Navigation } from "./Navigation.js";
import { SiteRuntime } from "./SiteRuntime.js";
import { TabSections } from "./Structured.js";

function layoutRenderer(type: LayoutType): Config<Blocks>["components"]["Container"]["render"] {
	return ({ content: Content, layout = {}, appearance, puck }) => {
		const visual = appearanceAttributes(`puck-layout puck-${type.toLowerCase()}`, appearance);
		const arrangement = responsiveAttributes(
			"",
			layoutStyle(layout),
			layoutStyle(layout.tablet),
			layoutStyle(layout.mobile),
		);
		return (
			<Content
				ref={puck.dragRef}
				className={[visual.className, arrangement.className].filter(Boolean).join(" ")}
				style={{ ...visual.style, ...arrangement.style }}
			/>
		);
	};
}

const renderers: { [K in BlockType]: Config<Blocks>["components"][K]["render"] } = {
	ContentList: ({ appearance, puck, ...props }) => (
		<div ref={puck.dragRef} {...appearanceAttributes("puck-query-block", appearance)}>
			<ContentList {...props} editing={puck.isEditing} />
		</div>
	),
	Navigation: ({ appearance, puck, ...props }) => (
		<div ref={puck.dragRef} {...appearanceAttributes("puck-navigation-block", appearance)}>
			<Navigation {...props} editing={puck.isEditing} />
		</div>
	),
	Table: ({ caption, columns, rows, rowHeaders, appearance, puck }) => {
		const count = Math.max(columns.length, ...rows.map((row) => row.cells.length));
		return (
			<div
				ref={puck.dragRef}
				{...appearanceAttributes("puck-table-scroll", appearance)}
				tabIndex={0}
				role="region"
				aria-label={caption || "Table"}
			>
				<table className="puck-table">
					<caption>{caption}</caption>
					<thead>
						<tr>
							{Array.from({ length: count }, (_, i) => (
								<th key={i} scope="col">
									{columns[i]?.label || String(i + 1)}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{rows.map((row, index) => (
							<tr key={index}>
								{Array.from({ length: count }, (_, i) =>
									rowHeaders === "on" && i === 0 ? (
										<th key={i} scope="row">
											{row.cells[i]?.text}
										</th>
									) : (
										<td key={i}>{row.cells[i]?.text}</td>
									),
								)}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		);
	},
	Accordion: ({ items, appearance, puck }) => (
		<div ref={puck.dragRef} {...appearanceAttributes("puck-accordion", appearance)}>
			{items.map((item, i) => (
				<details key={i}>
					<summary>{item.title || String(i + 1)}</summary>
					<div className="puck-rich-text">{item.body}</div>
				</details>
			))}
		</div>
	),
	Tabs: ({ label, items, appearance, puck }) => (
		<div ref={puck.dragRef} {...appearanceAttributes("puck-tabs-block", appearance)}>
			<TabSections label={label} items={items} />
		</div>
	),
	Embed: ({ provider, url, title, appearance, puck }) => {
		let src = "";
		try {
			src = embedSource(provider, url);
		} catch {
			/* Authors can correct a partially entered URL in the editor. */
		}
		return (
			<figure ref={puck.dragRef} {...appearanceAttributes("puck-embed", appearance)}>
				{src && !puck.isEditing ? (
					<iframe
						src={src}
						title={title || provider}
						loading="lazy"
						allow="fullscreen; picture-in-picture"
						allowFullScreen
						referrerPolicy="strict-origin-when-cross-origin"
						sandbox="allow-scripts allow-same-origin allow-presentation"
					/>
				) : (
					<div className="puck-embed-placeholder">
						{title || provider}
						{url && <p>{url}</p>}
					</div>
				)}
			</figure>
		);
	},
	Form: ({ formId, title, height, appearance, puck }) => (
		<div ref={puck.dragRef} {...appearanceAttributes("puck-form", appearance)}>
			{formId && !puck.isEditing ? (
				<iframe
					src={`/_emdash/puck-form/${encodeURIComponent(formId)}`}
					title={title || formId}
					loading="lazy"
					style={{ height }}
				/>
			) : (
				<div className="puck-embed-placeholder">
					{title}
					{formId && <p>{formId}</p>}
				</div>
			)}
		</div>
	),
	RichText: ({ html, appearance, puck }) => (
		<div ref={puck.dragRef} {...appearanceAttributes("puck-rich-text", appearance)}>
			{html}
		</div>
	),
	List: ({ items, style, start, appearance, puck }) => {
		const Tag = style === "ordered" ? "ol" : "ul";
		return (
			<Tag
				ref={puck.dragRef}
				{...appearanceAttributes("puck-list", appearance)}
				start={style === "ordered" ? start : undefined}
			>
				{items.map((item, index) => (
					<li key={index}>{item.text}</li>
				))}
			</Tag>
		);
	},
	Quote: ({ text, attribution, citation, appearance, puck }) => (
		<figure ref={puck.dragRef} {...appearanceAttributes("puck-quote", appearance)}>
			<blockquote cite={citation || undefined}>
				<p>{text}</p>
			</blockquote>
			{attribution && (
				<figcaption>{citation ? <a href={citation}>{attribution}</a> : attribution}</figcaption>
			)}
		</figure>
	),
	Divider: ({ appearance, puck }) => (
		<hr ref={puck.dragRef} {...appearanceAttributes("puck-divider", appearance)} />
	),
	Code: ({ code, caption, wrap, appearance, puck }) => (
		<figure ref={puck.dragRef} {...appearanceAttributes("puck-code", appearance)}>
			{caption && <figcaption>{caption}</figcaption>}
			<pre
				style={{
					whiteSpace: wrap === "wrap" ? "pre-wrap" : "pre",
					overflowWrap: wrap === "wrap" ? "anywhere" : undefined,
				}}
			>
				<code>{code}</code>
			</pre>
		</figure>
	),
	Container: layoutRenderer("Container"),
	Stack: layoutRenderer("Stack"),
	Row: layoutRenderer("Row"),
	Grid: layoutRenderer("Grid"),
	Column: layoutRenderer("Column"),
	Hero: ({
		title,
		text,
		variant = "legacy",
		eyebrow,
		level: Tag = "h1",
		image,
		alt,
		display,
		actions: Actions,
		appearance,
		puck,
	}) => {
		if (variant === "legacy")
			return (
				<section ref={puck.dragRef} {...appearanceAttributes("puck-hero", appearance)}>
					<h1>{title}</h1>
					<p>{text}</p>
				</section>
			);
		const hasImage = Boolean(image?.id && image.url);
		return (
			<section
				ref={puck.dragRef}
				{...appearanceAttributes(
					`puck-hero puck-composed-hero puck-hero-${variant}${hasImage ? " puck-has-image" : ""}`,
					appearance,
				)}
			>
				{hasImage && variant === "background" && (
					<img
						className="puck-hero-backdrop"
						src={image!.url}
						alt=""
						style={{ objectPosition: `${display?.focalX ?? 50}% ${display?.focalY ?? 50}%` }}
					/>
				)}
				<div className="puck-composed-copy">
					{eyebrow && <p className="puck-eyebrow">{eyebrow}</p>}
					<Tag>{title}</Tag>
					<p className="puck-composed-text">{text}</p>
					{Actions && <Actions className="puck-actions" />}
				</div>
				{hasImage && variant !== "background" && (
					<img
						className="puck-image puck-composed-image"
						src={image!.url}
						alt={alt ?? ""}
						style={imageStyle(display)}
					/>
				)}
			</section>
		);
	},
	Card: ({
		title,
		text,
		level: Tag,
		variant,
		image,
		alt,
		caption,
		display,
		content: Content,
		actions: Actions,
		appearance,
		puck,
	}) => (
		<article
			ref={puck.dragRef}
			{...appearanceAttributes(
				`puck-card puck-card-${variant}${image.id && image.url ? " puck-has-image" : ""}`,
				appearance,
			)}
		>
			{image.id && image.url && (
				<figure className="puck-media-figure">
					<img
						className="puck-image puck-composed-image"
						src={image.url}
						alt={alt}
						style={imageStyle(display)}
						loading="lazy"
					/>
					{caption && <figcaption>{caption}</figcaption>}
				</figure>
			)}
			<div className="puck-composed-copy">
				<Tag>{title}</Tag>
				<p className="puck-composed-text">{text}</p>
				<Content />
				<Actions className="puck-actions" />
			</div>
		</article>
	),
	CTA: ({ title, text, level: Tag, variant, actions: Actions, appearance, puck }) => (
		<section
			ref={puck.dragRef}
			{...appearanceAttributes(`puck-cta puck-cta-${variant}`, appearance)}
		>
			<div className="puck-composed-copy">
				<Tag>{title}</Tag>
				<p className="puck-composed-text">{text}</p>
			</div>
			<Actions className="puck-actions" />
		</section>
	),
	FeatureList: ({ items, level: Tag, columns, gap, appearance, puck }) => (
		<ul
			ref={puck.dragRef}
			{...appearanceAttributes("puck-feature-list", appearance, {
				"--puck-list-columns": columns,
				gap,
			} as React.CSSProperties)}
		>
			{items.map((item, index) => (
				<li key={index}>
					<Tag>
						{item.href && item.title.trim() ? <a href={item.href}>{item.title}</a> : item.title}
					</Tag>
					<p>{item.text}</p>
				</li>
			))}
		</ul>
	),
	Testimonial: ({ quote, author, detail, citation, image, alt, display, appearance, puck }) => (
		<figure ref={puck.dragRef} {...appearanceAttributes("puck-testimonial", appearance)}>
			<blockquote cite={citation || undefined}>
				<p>{quote}</p>
			</blockquote>
			<figcaption>
				{image.id && image.url && (
					<img
						className="puck-testimonial-portrait"
						src={image.url}
						alt={alt}
						loading="lazy"
						style={imageStyle(display)}
					/>
				)}
				<div>
					<div className="puck-testimonial-author">
						{citation ? <a href={citation}>{author}</a> : author}
					</div>
					<div>{detail}</div>
				</div>
			</figcaption>
		</figure>
	),
	LogoGrid: ({ items, columns, gap, height, appearance, puck }) => (
		<ul
			ref={puck.dragRef}
			{...appearanceAttributes("puck-logo-grid", appearance, {
				"--puck-list-columns": columns,
				"--puck-logo-height": `${height}px`,
				gap,
			} as React.CSSProperties)}
		>
			{items.map((item, index) => {
				const logo =
					item.image.id && item.image.url ? (
						<img src={item.image.url} alt={item.name} loading="lazy" />
					) : (
						<span>{item.name}</span>
					);
				return <li key={index}>{item.href ? <a href={item.href}>{logo}</a> : logo}</li>;
			})}
		</ul>
	),
	Heading: ({ text, level: Tag, appearance, puck }) => (
		<Tag ref={puck.dragRef} {...appearanceAttributes("", appearance)}>
			{text}
		</Tag>
	),
	Text: ({ text, appearance, puck }) => (
		<p ref={puck.dragRef} {...appearanceAttributes("", appearance, { whiteSpace: "pre-wrap" })}>
			{text}
		</p>
	),
	Image: ({ image, alt, caption, display, appearance, puck }) => {
		const picture =
			image.id && image.url ? (
				<img
					ref={caption ? undefined : puck.dragRef}
					{...appearanceAttributes(
						"puck-image",
						caption ? undefined : appearance,
						imageStyle(display),
						true,
					)}
					src={image.url}
					alt={alt}
					loading="lazy"
				/>
			) : (
				<div
					ref={caption ? undefined : puck.dragRef}
					{...appearanceAttributes(
						"puck-image-placeholder",
						caption ? undefined : appearance,
						{},
						true,
					)}
				/>
			);
		return caption ? (
			<figure
				ref={puck.dragRef}
				{...appearanceAttributes("puck-media-figure", appearance, {}, true)}
			>
				{picture}
				<figcaption>{caption}</figcaption>
			</figure>
		) : (
			picture
		);
	},
	Gallery: ({ images, columns, gap, appearance, puck }) => (
		<div
			ref={puck.dragRef}
			{...appearanceAttributes("puck-gallery", appearance, {
				"--puck-gallery-columns": columns,
				gap,
			} as React.CSSProperties)}
		>
			{images.length ? (
				images.map((item, index) => (
					<figure key={index} className="puck-media-figure">
						{item.image.id && item.image.url ? (
							<img
								className="puck-image"
								src={item.image.url}
								alt={item.alt}
								style={imageStyle(item.display)}
								loading="lazy"
							/>
						) : (
							<div className="puck-image-placeholder" />
						)}
						{item.caption && <figcaption>{item.caption}</figcaption>}
					</figure>
				))
			) : (
				<div className="puck-image-placeholder" />
			)}
		</div>
	),
	Video: ({ media, poster, caption, loop, muted, appearance, puck }) => (
		<figure
			ref={puck.dragRef}
			{...appearanceAttributes("puck-media-figure puck-video", appearance)}
		>
			{media.id && media.url ? (
				<video
					src={media.url}
					poster={poster.id && poster.url ? poster.url : undefined}
					controls
					playsInline
					preload="metadata"
					loop={loop === "on"}
					muted={muted === "on"}
				/>
			) : (
				<div className="puck-image-placeholder" />
			)}
			{caption && <figcaption>{caption}</figcaption>}
		</figure>
	),
	Audio: ({ media, caption, loop, appearance, puck }) => (
		<figure
			ref={puck.dragRef}
			{...appearanceAttributes("puck-media-figure puck-audio", appearance)}
		>
			{media.id && media.url ? (
				<audio src={media.url} controls preload="metadata" loop={loop === "on"} />
			) : (
				<div className="puck-image-placeholder" />
			)}
			{caption && <figcaption>{caption}</figcaption>}
		</figure>
	),
	Download: ({ media, label, appearance, puck }) =>
		media.id && media.url ? (
			<a
				ref={puck.dragRef}
				{...appearanceAttributes("puck-download", appearance)}
				href={media.url}
				download
			>
				{label || media.id}
			</a>
		) : (
			<span ref={puck.dragRef} {...appearanceAttributes("puck-download", appearance)}>
				{label}
			</span>
		),
	Button: ({ label, href, appearance, puck }) => {
		const aligned = appearance?.align || appearance?.tablet?.align || appearance?.mobile?.align;
		const link = (
			<a
				ref={aligned ? undefined : puck.dragRef}
				{...appearanceAttributes("puck-button", appearance)}
				href={href}
			>
				{label}
			</a>
		);
		return aligned ? (
			<div
				ref={puck.dragRef}
				{...responsiveAttributes(
					"",
					{ textAlign: appearance?.align },
					{ textAlign: appearance?.tablet?.align },
					{ textAlign: appearance?.mobile?.align },
				)}
			>
				{link}
			</div>
		) : (
			link
		);
	},
	Columns: ({ columns, content: Content, appearance, puck }) => (
		<Content
			ref={puck.dragRef}
			{...appearanceAttributes("puck-columns", appearance, {
				"--puck-columns": columns,
			} as React.CSSProperties)}
		/>
	),
	Section: ({ content: Content, appearance, puck }) => (
		<section ref={puck.dragRef} {...appearanceAttributes("puck-section", appearance)}>
			<Content />
		</section>
	),
	Spacer: ({ height, appearance, puck }) => (
		<div
			ref={puck.dragRef}
			aria-hidden="true"
			{...appearanceAttributes("", appearance, { height })}
		/>
	),
};

function BoundBlock({ type, props }: { type: BlockType; props: Record<string, unknown> }) {
	const values = useContext(EntryBindings);
	return createElement(
		renderers[type] as ComponentType<Record<string, unknown>>,
		resolveBoundProps(type, props, values, true),
	);
}

/** Shared render functions. Public Astro output remains server-rendered. */
export function componentConfig(
	set: ComponentSet,
	theme: PageTheme = { ...LEGACY_THEME },
	extensions: PuckExtensions = NO_EXTENSIONS,
): Config<Blocks> {
	const components = Object.fromEntries(
		BLOCK_TYPES.map((type) => [
			type,
			{
				inline: true,
				fields: structuredClone(COMPONENTS[type].fields),
				defaultProps: structuredClone(COMPONENTS[type].defaultProps),
				render: (props: Record<string, unknown>) => <BoundBlock type={type} props={props} />,
			},
		]),
	) as unknown as Config<Blocks>["components"];
	for (const [name, definition] of Object.entries(extensions.components))
		Object.assign(components, { [name]: { ...definition.config } });
	return {
		root: {
			fields: {},
			render: ({ children }) => <ContentRoot theme={theme}>{children}</ContentRoot>,
		},
		components,
		categories: {
			content: {
				components: [
					...allowedBlocks(set),
					...Object.entries(extensions.components)
						.filter(([, definition]) => definition.sets.includes(set))
						.map(([name]) => name as BlockType),
				],
			},
			other: { visible: false },
		},
	};
}

export function ContentRoot({ theme, children }: { theme: PageTheme; children: ReactNode }) {
	const global = useContext(SiteRuntime).theme;
	theme = theme.site && global ? global : theme;
	return (
		<div
			className="puck-content"
			data-puck-heading={theme.headingFont === "inherit" ? undefined : "custom"}
			style={themeStyle(theme)}
		>
			{children}
		</div>
	);
}
