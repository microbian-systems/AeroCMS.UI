import { useLingui } from "@lingui/react";
import { Puck, Button, usePuck, useGetPuck, type Viewports, type Config } from "@puckeditor/core";
import {
	Children,
	cloneElement,
	createContext,
	isValidElement,
	useContext,
	useMemo,
	useRef,
	type RefObject,
	type ComponentProps,
	type ReactNode,
} from "react";

import { componentConfig, ContentRoot } from "../components/config.js";
import { EntryBindings } from "../components/EntryBindings.js";
import type { EntryField } from "../core/bindings.js";
import type { VisualDocument, Blocks } from "../core/document.js";
import {
	toEditorData,
	fromEditorData,
	type EditorData,
	type EditorRoot,
} from "../core/editor-data.js";
import { editorPermissions } from "../core/editor-permissions.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import type { FieldProfile } from "../core/field-profile.js";
import { LAYOUT_TYPES } from "../core/layout.js";
import { BLOCK_TYPES } from "../core/registry.js";
import { AppearanceControls } from "./AppearanceControls.js";
import { bindingEditorData, configureBindingFields } from "./binding-fields.js";
import { blockLabels } from "./block-labels.js";
import { BreakpointProvider } from "./BreakpointControls.js";
import { configureComposedFields } from "./composed-fields.js";
import { LayoutControls } from "./LayoutControls.js";
import { configureMarketingFields } from "./marketing-fields.js";
import { configureMediaFields } from "./media-fields.js";
import { MenuField } from "./MenuField.js";
import { configureQueryFields } from "./query-fields.js";
import { ReadOnlyField } from "./ReadOnlyField.js";
import { usePuckDictionary } from "./rich-text-dictionary.js";
import { RichTextLinks } from "./RichTextLinks.js";
import { SitePreview } from "./SitePreview.js";
import { configureStructuredFields } from "./structured-fields.js";
import { LibraryContext, TemplateLibrary } from "./TemplateLibrary.js";
import { ThemeControls } from "./ThemeControls.js";
import { useEditorKeyboard } from "./useEditorKeyboard.js";

import "@puckeditor/core/puck.css";
import "../components/content.css";
import "./admin.css";

// Puck recalculates the initial viewport when the iframe configuration identity changes.
const EDITOR_IFRAME = { enabled: true, syncHostStyles: true };

export interface EditorActionsProps {
	title: string;
	path?: string;
	busy: boolean;
	canPublish: boolean;
	canSave?: boolean;
	save: (document: VisualDocument) => Promise<void>;
	publish: (document: VisualDocument) => Promise<void>;
}
const ActionsContext = createContext<
	(EditorActionsProps & { document: VisualDocument; extensions: PuckExtensions }) | undefined
>(undefined);
const SurfaceContext = createContext<RefObject<HTMLDivElement | null>>({ current: null });
const EDITOR_OVERRIDES = { headerActions: EditorActions };

export function Editor({
	document,
	onChange,
	actions,
	readOnly: editorReadOnly = false,
	extensions = NO_EXTENSIONS,
	allowedTypes,
	fieldProfile,
	entryFields,
}: {
	document: VisualDocument;
	onChange: (document: VisualDocument) => void;
	actions?: EditorActionsProps;
	readOnly?: boolean;
	extensions?: PuckExtensions;
	allowedTypes?: string[];
	fieldProfile?: FieldProfile;
	entryFields?: EntryField[];
}) {
	const { i18n } = useLingui();
	const dictionary = usePuckDictionary();
	const surface = useRef<HTMLDivElement>(null);
	const viewports = useMemo<Viewports>(
		() => [
			{
				width: 375,
				label: i18n._({ id: "puck.mobile", message: "Mobile" }),
				icon: "Smartphone",
			},
			{ width: 768, label: i18n._({ id: "puck.tablet", message: "Tablet" }), icon: "Tablet" },
			{
				width: 1280,
				label: i18n._({ id: "puck.desktop", message: "Desktop" }),
				icon: "Monitor",
			},
		],
		[i18n, i18n.locale],
	);
	const config = useMemo(() => {
		const editorConfig: Config<Blocks, EditorRoot> = componentConfig(
			document.componentSet,
			document.theme,
			extensions,
		);
		editorConfig.root = {
			fields: {
				theme: {
					type: "custom",
					label: i18n._({ id: "puck.theme.title", message: "Page theme" }),
					render: ({ value, onChange: changeTheme, readOnly }) => (
						<ThemeControls
							theme={value}
							onChange={(next) => {
								if (!readOnly) changeTheme(next);
							}}
							disabled={readOnly ?? false}
						/>
					),
				},
			},
			render: ({ theme, children }) => <ContentRoot theme={theme}>{children}</ContentRoot>,
		};
		editorConfig.components.RichText.defaultProps = {
			html: `<p>${i18n._({ id: "puck.richtext.initial", message: "Write your rich text here." })}</p>`,
		};
		editorConfig.components.List.defaultProps = {
			items: [{ text: i18n._({ id: "puck.list.newItem", message: "List item" }) }],
			style: "unordered",
			start: 1,
		};
		editorConfig.components.Quote.defaultProps = {
			text: i18n._({ id: "puck.quote.initial", message: "A thought worth sharing." }),
			attribution: "",
			citation: "",
		};
		const richTextField = editorConfig.components.RichText.fields!.html;
		if (richTextField.type !== "richtext")
			throw new Error("Rich text field configuration is missing");
		editorConfig.components.RichText.fields!.html = {
			...richTextField,
			type: "richtext",
			renderMenu: (props) => <RichTextLinks {...props} />,
			renderInlineMenu: (props) => <RichTextLinks {...props} inline />,
		};
		editorConfig.components.List.fields!.style = {
			type: "select",
			label: i18n._({ id: "puck.list.style", message: "List style" }),
			options: [
				{ label: i18n._({ id: "puck.list.bulleted", message: "Bulleted" }), value: "unordered" },
				{ label: i18n._({ id: "puck.list.numbered", message: "Numbered" }), value: "ordered" },
			],
		};
		editorConfig.components.List.fields!.items = {
			type: "array",
			max: 100,
			arrayFields: {
				text: { type: "textarea", label: i18n._({ id: "puck.list.item", message: "Item text" }) },
			},
			defaultItemProps: { text: i18n._({ id: "puck.list.newItem", message: "List item" }) },
			getItemSummary: (item) => item.text,
		};
		editorConfig.components.Code.fields!.wrap = {
			type: "select",
			label: i18n._({ id: "puck.code.wrap", message: "Long lines" }),
			options: [
				{
					label: i18n._({ id: "puck.code.scroll", message: "Scroll long lines" }),
					value: "scroll",
				},
				{ label: i18n._({ id: "puck.code.wrapLines", message: "Wrap long lines" }), value: "wrap" },
			],
		};
		configureMediaFields(editorConfig, i18n);
		configureComposedFields(editorConfig, i18n);
		for (const type of BLOCK_TYPES) {
			editorConfig.components[type].fields!.appearance = {
				type: "custom",
				label: i18n._({ id: "puck.appearance.title", message: "Appearance" }),
				render: ({ value, onChange: changeAppearance, readOnly }) => (
					<ReadOnlyField readOnly={readOnly}>
						<AppearanceControls
							value={value}
							onChange={(next) => {
								if (!readOnly) changeAppearance(next);
							}}
						/>
					</ReadOnlyField>
				),
			};
		}
		for (const type of LAYOUT_TYPES) {
			editorConfig.components[type].fields!.layout = {
				type: "custom",
				label: i18n._({ id: "puck.layout.title", message: "Layout" }),
				render: ({ value, onChange: changeLayout, readOnly }) => (
					<ReadOnlyField readOnly={readOnly}>
						<LayoutControls
							type={type}
							value={value}
							onChange={(next) => {
								if (!readOnly) changeLayout(next);
							}}
						/>
					</ReadOnlyField>
				),
			};
			const { layout, ...fields } = editorConfig.components[type].fields!;
			editorConfig.components[type].fields = { layout, ...fields };
		}
		editorConfig.categories!.content!.title = i18n._({
			id: "puck.contentBlocks",
			message: "Content",
		});
		const labels = blockLabels(i18n);
		for (const type of Object.keys(labels) as Array<keyof typeof labels>)
			editorConfig.components[type].label = labels[type];
		const fieldLabels: Record<string, string> = {
			eyebrow: i18n._({ id: "puck.composed.eyebrow", message: "Eyebrow text" }),
			actions: i18n._({ id: "puck.composed.actions", message: "Action buttons" }),
			html: i18n._({ id: "puck.richText", message: "Rich text" }),
			items: i18n._({ id: "puck.list.items", message: "List items" }),
			start: i18n._({ id: "puck.list.start", message: "Start number" }),
			attribution: i18n._({ id: "puck.quote.attribution", message: "Attribution" }),
			citation: i18n._({ id: "puck.quote.citation", message: "Source URL" }),
			code: i18n._({ id: "puck.code.source", message: "Code text" }),
			caption: i18n._({ id: "puck.code.caption", message: "Caption" }),
			title: i18n._({ id: "puck.title", message: "Title" }),
			text: i18n._({ id: "puck.text", message: "Text" }),
			level: i18n._({ id: "puck.level", message: "Heading level" }),
			alt: i18n._({ id: "puck.alt", message: "Alternative text" }),
			label: i18n._({ id: "puck.linkLabel", message: "Link text" }),
			href: i18n._({ id: "puck.href", message: "Link URL" }),
			columns: i18n._({ id: "puck.columnCount", message: "Column count" }),
			content: i18n._({ id: "puck.nested", message: "Content" }),
			height: i18n._({ id: "puck.height", message: "Height in pixels" }),
		};
		for (const type of BLOCK_TYPES) {
			const component = editorConfig.components[type];
			for (const [key, field] of Object.entries(component.fields ?? {}))
				if (fieldLabels[key]) field.label = fieldLabels[key];
		}
		configureMarketingFields(editorConfig, i18n);
		configureStructuredFields(editorConfig, i18n);
		editorConfig.components.Navigation.defaultProps = {
			menu: "",
			label: i18n._({ id: "puck.navigation", message: "Navigation" }),
			mobileLabel: i18n._({ id: "puck.menu.toggle", message: "Menu" }),
			layout: "horizontal",
		};
		editorConfig.components.Navigation.fields = {
			...editorConfig.components.Navigation.fields,
			menu: {
				type: "custom",
				label: i18n._({ id: "puck.menu.select", message: "EmDash menu" }),
				render: ({ value, onChange: selectMenu, readOnly }) => (
					<MenuField value={value} onChange={selectMenu} disabled={!!readOnly} />
				),
			},
			label: {
				type: "text",
				label: i18n._({ id: "puck.menu.label", message: "Navigation accessible name" }),
			},
			mobileLabel: {
				type: "text",
				label: i18n._({ id: "puck.menu.mobileLabel", message: "Mobile toggle label" }),
			},
			layout: {
				type: "select",
				label: i18n._({ id: "puck.menu.layout", message: "Menu layout" }),
				options: [
					{
						label: i18n._({ id: "puck.menu.horizontal", message: "Horizontal" }),
						value: "horizontal",
					},
					{ label: i18n._({ id: "puck.menu.vertical", message: "Vertical" }), value: "vertical" },
				],
			},
		};
		if (allowedTypes) {
			editorConfig.categories = {
				content: {
					...editorConfig.categories!.content,
					components: allowedTypes as Array<keyof Blocks>,
				},
				other: { visible: false },
			};
			for (const component of Object.values(editorConfig.components)) {
				for (const field of Object.values(component.fields ?? {})) {
					if (field.type === "slot")
						field.allow = (field.allow ?? allowedTypes).filter((name) =>
							allowedTypes.includes(name),
						);
				}
			}
		}
		if (editorReadOnly) {
			for (const component of Object.values(editorConfig.components)) {
				// A component resolver cannot re-enable actions in a read-only host field.
				component.resolvePermissions = () => editorPermissions(false);
			}
		}
		if (fieldProfile) {
			if (!fieldProfile.allowAppearance)
				for (const type of BLOCK_TYPES) delete editorConfig.components[type].fields!.appearance;
			if (!fieldProfile.allowLayout)
				for (const type of LAYOUT_TYPES) delete editorConfig.components[type].fields!.layout;
		}
		if (entryFields) configureBindingFields(editorConfig, entryFields, i18n);
		configureQueryFields(editorConfig, i18n);
		return editorConfig;
	}, [
		document.componentSet,
		extensions,
		i18n,
		i18n.locale,
		editorReadOnly,
		allowedTypes,
		fieldProfile,
		entryFields,
	]);
	return (
		<EntryBindings.Provider
			value={Object.fromEntries((entryFields ?? []).map((field) => [field.name, field.value]))}
		>
			<SitePreview document={document} extensions={extensions}>
				<ActionsContext.Provider
					value={
						actions
							? {
									...actions,
									canSave: !editorReadOnly && actions.canSave !== false,
									canPublish: !editorReadOnly && actions.canPublish,
									document,
									extensions,
								}
							: undefined
					}
				>
					<LibraryContext.Provider
						value={{
							document,
							extensions,
							disabled:
								!!allowedTypes || editorReadOnly || !!actions?.busy || actions?.canSave === false,
						}}
					>
						<SurfaceContext.Provider value={surface}>
							<div ref={surface}>
								<BreakpointProvider>
									<Puck
										key={editorReadOnly ? "read-only" : "editable"}
										dictionary={dictionary}
										plugins={extensions.plugins}
										metadata={extensions.metadata}
										config={config}
										data={
											entryFields
												? bindingEditorData(toEditorData(document, extensions), config)
												: toEditorData(document, extensions)
										}
										permissions={editorPermissions(!editorReadOnly)}
										onChange={(data) => {
											if (!editorReadOnly) onChange(fromEditorData(document, data, extensions));
										}}
										iframe={EDITOR_IFRAME}
										viewports={viewports}
										headerTitle={actions?.title}
										headerPath={actions?.path}
										onPublish={(data) => {
											if (!editorReadOnly && actions && !actions.busy && actions.canPublish)
												void actions.publish(fromEditorData(document, data, extensions));
										}}
										overrides={EDITOR_OVERRIDES}
										height="65vh"
									/>
								</BreakpointProvider>
							</div>
						</SurfaceContext.Provider>
					</LibraryContext.Provider>
				</ActionsContext.Provider>
			</SitePreview>
		</EntryBindings.Provider>
	);
}

function EditorActions({ children }: { children: ReactNode }) {
	const { i18n } = useLingui();
	const actions = useContext(ActionsContext);
	useEditorKeyboard(useContext(SurfaceContext));
	const { appState, dispatch } = usePuck();
	const getPuck = useGetPuck();
	const interactive = appState.ui.previewMode === "interactive";
	return (
		<>
			<TemplateLibrary />
			<Button
				type="button"
				variant="secondary"
				onClick={() =>
					dispatch({ type: "setUi", ui: { previewMode: interactive ? "edit" : "interactive" } })
				}
			>
				{interactive
					? i18n._({ id: "puck.edit", message: "Edit canvas" })
					: i18n._({ id: "puck.preview", message: "Preview draft" })}
			</Button>
			{actions && (
				<Button
					type="button"
					variant="secondary"
					disabled={actions.busy || actions.canSave === false}
					onClick={() => {
						if (!actions.busy && actions.canSave !== false)
							return actions.save(
								fromEditorData(
									actions.document,
									getPuck().appState.data as EditorData,
									actions.extensions,
								),
							);
					}}
				>
					{i18n._({ id: "puck.save", message: "Save draft" })}
				</Button>
			)}
			{/* Keep Puck's native Publish button; its callback is not awaited by Puck.
            EmDash owns the pending state and authorization. Field dialogs omit it. */}
			{actions &&
				Children.map(children, (child) =>
					isValidElement<ComponentProps<typeof Button>>(child)
						? cloneElement(child, {
								type: "button",
								disabled: actions.busy || !actions.canPublish,
								loading: actions.busy,
							})
						: child,
				)}
		</>
	);
}
