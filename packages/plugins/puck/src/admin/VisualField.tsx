import { useLingui } from "@lingui/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { EntryBindings } from "../components/EntryBindings.js";
import { Renderer } from "../components/Renderer.js";
import type { EntryField } from "../core/bindings.js";
import { emptyDocument, parseDocument, type VisualDocument } from "../core/document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import {
	emptyFieldDocument,
	readFieldProfile,
	validateFieldProfile,
	type FieldProfile,
} from "../core/field-profile.js";
import { Editor } from "./Editor.js";
import { EntryPreview, type FieldEntryContext } from "./EntryPreview.js";
import { FieldTransfer } from "./FieldTransfer.js";
import { SitePreview } from "./SitePreview.js";

export function VisualField({
	value,
	onChange,
	label,
	id,
	componentSet = "fragment",
	readOnly = false,
	required = false,
	options,
	extensions = NO_EXTENSIONS,
	entryContext,
	entryFields,
}: {
	value: unknown;
	onChange: (value: unknown) => void;
	label: string;
	id: string;
	componentSet?: "page" | "fragment";
	readOnly?: boolean;
	required?: boolean;
	options?: unknown;
	extensions?: PuckExtensions;
	entryContext?: FieldEntryContext;
	entryFields?: EntryField[];
}) {
	const { i18n } = useLingui();
	const bindingFields = componentSet === "fragment" ? entryFields : undefined;
	const [expanded, setExpanded] = useState(false);
	const lastEmitted = useRef<unknown>(undefined);
	const lastOptions = useRef<unknown>(undefined);
	const [profile, setProfile] = useState<FieldProfile>();
	const [profileIssue, setProfileIssue] = useState("");
	const [visual, setVisual] = useState<VisualDocument>(emptyDocument(componentSet));
	const [error, setError] = useState("");
	useEffect(() => {
		if (value === lastEmitted.current && value !== undefined && options === lastOptions.current)
			return;
		lastOptions.current = options;
		try {
			const nextProfile = readFieldProfile(options, componentSet, extensions);
			setProfile(nextProfile);
			const next =
				value == null
					? emptyFieldDocument(componentSet, nextProfile)
					: parseDocument(value, componentSet, extensions);
			setVisual(next);
			try {
				validateFieldProfile(next, nextProfile, extensions);
				setProfileIssue("");
			} catch (issue) {
				setProfileIssue(issue instanceof Error ? issue.message : String(issue));
			}
			setError("");
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		}
	}, [value, componentSet, extensions, options]);
	if (error)
		return (
			<div role="alert">
				{label}: {error}
			</div>
		);
	return (
		<section id={id} aria-label={label} className="puck-admin puck-field">
			<div className="puck-toolbar">
				<strong>{label}</strong>
				{required && <span>{i18n._({ id: "puck.field.required", message: "Required" })}</span>}
				<button type="button" onClick={() => setExpanded(true)}>
					{i18n._({ id: "puck.openEditor", message: "Open visual editor" })}
				</button>
			</div>
			<p>
				{i18n._({
					id: "puck.fieldSave",
					message: "Apply editor changes to this entry, then save or publish with EmDash.",
				})}
			</p>
			{profileIssue && <p role="alert">{profileIssue}</p>}
			{entryContext && (
				<EntryPreview key={`${entryContext.collection}:${entryContext.id}`} entry={entryContext} />
			)}
			<EntryBindings.Provider
				value={Object.fromEntries((bindingFields ?? []).map((field) => [field.name, field.value]))}
			>
				<FieldPreview visual={visual} extensions={extensions} />
			</EntryBindings.Provider>
			{expanded &&
				createPortal(
					<FieldDialog
						entryFields={bindingFields}
						extensions={extensions}
						label={label}
						readOnly={readOnly}
						profile={profile}
						profileIssue={profileIssue}
						sourceKey={JSON.stringify([value, options, componentSet])}
						onClose={() => setExpanded(false)}
						visual={visual}
						onChange={(next) => {
							if (readOnly) return;
							lastEmitted.current = next;
							setVisual(next);
							try {
								validateFieldProfile(next, profile, extensions);
								setProfileIssue("");
							} catch (issue) {
								setProfileIssue(issue instanceof Error ? issue.message : String(issue));
							}
							onChange(next);
						}}
					/>,
					document.body,
				)}
		</section>
	);
}

function FieldPreview({
	visual,
	extensions,
}: {
	visual: VisualDocument;
	extensions: PuckExtensions;
}) {
	try {
		return (
			<div className="puck-preview">
				<SitePreview document={visual} extensions={extensions}>
					<Renderer document={visual} extensions={extensions} />
				</SitePreview>
			</div>
		);
	} catch (e) {
		return <p role="alert">{e instanceof Error ? e.message : String(e)}</p>;
	}
}

function FieldDialog({
	label,
	visual,
	onChange,
	onClose,
	readOnly,
	extensions,
	profile,
	profileIssue,
	sourceKey,
	entryFields,
}: {
	label: string;
	visual: VisualDocument;
	onChange: (value: VisualDocument) => void;
	onClose: () => void;
	readOnly: boolean;
	extensions: PuckExtensions;
	profile?: FieldProfile;
	profileIssue: string;
	sourceKey: string;
	entryFields?: EntryField[];
}) {
	const { i18n } = useLingui();
	const dialog = useRef<HTMLDialogElement>(null);
	const baseline = useRef(sourceKey);
	const initialDocument = useRef(JSON.stringify(visual));
	const [working, setWorking] = useState(() => structuredClone(visual));
	const [editorGeneration, setEditorGeneration] = useState(0);
	const [issue, setIssue] = useState(profileIssue);
	const changedOutside = baseline.current !== sourceKey;
	useEffect(() => {
		const element = dialog.current;
		if (!element) return;
		element.showModal();
		const frames = new Set<Document>();
		const escape = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
			const nestedOverlay = [element.ownerDocument, ...frames].some((doc) =>
				[
					...doc.querySelectorAll(
						'dialog[open], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]',
					),
				].some((overlay) => overlay !== element && overlay.getClientRects().length > 0),
			);
			if (nestedOverlay) return;
			event.preventDefault();
			event.stopPropagation();
			element.requestClose();
		};
		const attach = () => {
			for (const frame of element.querySelectorAll("iframe")) {
				const doc = frame.contentDocument;
				if (doc && !frames.has(doc)) {
					frames.add(doc);
					// Keyboard events in Puck's canvas do not reach the outer dialog.
					doc.addEventListener("keydown", escape, true);
				}
			}
		};
		attach();
		element.addEventListener("load", attach, true);
		const observer = new MutationObserver(attach);
		observer.observe(element, { childList: true, subtree: true });
		return () => {
			observer.disconnect();
			element.removeEventListener("load", attach, true);
			for (const doc of frames) doc.removeEventListener("keydown", escape, true);
			element.close();
		};
	}, []);
	function close() {
		dialog.current?.close();
		onClose();
	}
	function apply() {
		if (readOnly || changedOutside) return;
		try {
			const next = parseDocument(working, working.componentSet, extensions);
			validateFieldProfile(next, profile, extensions);
			if (JSON.stringify(next) !== initialDocument.current) onChange(next);
			close();
		} catch (error) {
			setIssue(error instanceof Error ? error.message : String(error));
		}
	}
	return (
		<dialog
			ref={dialog}
			aria-label={label}
			className="puck-admin puck-dialog"
			onCancel={(event) => {
				if (event.target !== event.currentTarget) return;
				event.preventDefault();
				close();
			}}
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
			}}
		>
			<div className="puck-toolbar">
				<strong>{label}</strong>
				<button type="button" onClick={close}>
					{readOnly
						? i18n._({ id: "puck.closeEditor", message: "Close visual editor" })
						: i18n._({ id: "puck.field.cancel", message: "Cancel" })}
				</button>
				{!readOnly && (
					<button type="button" disabled={changedOutside} onClick={apply}>
						{i18n._({ id: "puck.field.apply", message: "Apply changes" })}
					</button>
				)}
			</div>
			{changedOutside && (
				<p role="alert">
					{i18n._({
						id: "puck.field.conflict",
						message:
							"This field or its settings changed outside the dialog. Cancel and reopen the editor to use the latest value.",
					})}
				</p>
			)}
			{issue && <p role="alert">{issue}</p>}
			<EntryBindings.Provider
				value={Object.fromEntries((entryFields ?? []).map((field) => [field.name, field.value]))}
			>
				<FieldTransfer
					document={working}
					profile={profile}
					extensions={extensions}
					disabled={readOnly || changedOutside}
					replace={(next) => {
						setWorking(next);
						setIssue("");
						setEditorGeneration((value) => value + 1);
					}}
				/>
			</EntryBindings.Provider>
			<Editor
				key={editorGeneration}
				entryFields={entryFields}
				document={working}
				onChange={(next) => {
					if (readOnly) return;
					setWorking(next);
					try {
						validateFieldProfile(next, profile, extensions);
						setIssue("");
					} catch (error) {
						setIssue(error instanceof Error ? error.message : String(error));
					}
				}}
				readOnly={readOnly}
				extensions={extensions}
				allowedTypes={profile?.allowedBlocks}
				fieldProfile={profile}
			/>
		</dialog>
	);
}
