import { useLingui } from "@lingui/react";
import { Button, useGetPuck } from "@puckeditor/core";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";

import type { VisualDocument } from "../core/document.js";
import { fromEditorData, toEditorData, type EditorData } from "../core/editor-data.js";
import { componentDefinitions, type PuckExtensions } from "../core/extensions.js";
import type { SavedTemplate, TemplateSummary } from "../core/template-storage.js";
import {
	captureTemplate,
	insertTemplate,
	STARTER_TEMPLATES,
	type TemplateContent,
	type TemplateKind,
} from "../core/templates.js";
import { api } from "./api.js";

export const LibraryContext = createContext<{
	document: VisualDocument;
	extensions: PuckExtensions;
	disabled: boolean;
} | null>(null);
type LibraryPage = { items: TemplateSummary[]; cursor?: string; hasMore: boolean };
type VersionedTemplate = SavedTemplate & { revision: string };

export function TemplateLibrary() {
	const { i18n } = useLingui();
	const context = useContext(LibraryContext);
	const [open, setOpen] = useState(false);
	if (!context || context.disabled) return null;
	return (
		<>
			<Button type="button" variant="secondary" onClick={() => setOpen(true)}>
				{i18n._({ id: "puck.templates.open", message: "Templates" })}
			</Button>
			{open && <LibraryDialog {...context} onClose={() => setOpen(false)} />}
		</>
	);
}

function LibraryDialog({
	document,
	extensions,
	onClose,
}: {
	document: VisualDocument;
	extensions: PuckExtensions;
	onClose: () => void;
}) {
	const { i18n } = useLingui();
	const getPuck = useGetPuck();
	const dialog = useRef<HTMLDialogElement>(null);
	const mounted = useRef(true);
	const titleId = useId();
	const nameId = useId();
	const [items, setItems] = useState<TemplateSummary[]>([]);
	const [cursor, setCursor] = useState<string>();
	const [name, setName] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [editing, setEditing] = useState<(TemplateSummary & { revision: string }) | null>(null);
	const selectedId = useRef(getPuck().selectedItem?.props.id);
	const currentDocument = () =>
		fromEditorData(document, getPuck().appState.data as EditorData, extensions);
	function close() {
		dialog.current?.close();
		onClose();
	}
	async function load(next?: string) {
		const page = await api<LibraryPage>(
			`templates${next ? `?cursor=${encodeURIComponent(next)}` : ""}`,
		);
		if (!mounted.current) return;
		setItems((previous) => (next ? [...previous, ...page.items] : page.items));
		setCursor(page.hasMore ? page.cursor : undefined);
	}
	async function run(action: () => Promise<void>) {
		if (busy) return;
		setBusy(true);
		setError("");
		setNotice("");
		try {
			await action();
		} catch (e) {
			if (mounted.current) setError(e instanceof Error ? e.message : String(e));
		} finally {
			if (mounted.current) setBusy(false);
		}
	}
	useEffect(() => {
		mounted.current = true;
		dialog.current?.showModal();
		void run(() => load());
		return () => {
			mounted.current = false;
		};
	}, []);
	function insert(content: TemplateContent) {
		if (!mounted.current) return;
		const next = insertTemplate(currentDocument(), content, extensions);
		getPuck().dispatch({
			type: "setData",
			data: { content: toEditorData(next, extensions).content },
			recordHistory: true,
		});
		close();
	}
	async function save(kind: TemplateKind) {
		const content = captureTemplate(currentDocument(), kind, selectedId.current, extensions);
		const definitions = componentDefinitions(extensions);
		function checkCopy(
			nodes: Array<{ type: string; props: Record<string, unknown> & { id: string } }>,
		) {
			for (const node of nodes) {
				if (getPuck().getPermissions({ item: node }).duplicate === false)
					throw new Error(
						i18n._({
							id: "puck.templates.copyDenied",
							message: "This selection contains blocks that cannot be copied.",
						}),
					);
				for (const slot of definitions[node.type as keyof typeof definitions].slots)
					checkCopy((node.props[slot] ?? []) as typeof nodes);
			}
		}
		checkCopy(content.document.data.content);
		await api("template-create", { id: crypto.randomUUID(), name: name.trim(), ...content });
		await load();
		setName("");
		setNotice(
			i18n._({
				id: "puck.templates.saved",
				message: "Saved to the shared template library. The page has not been saved or published.",
			}),
		);
	}
	const starters = [
		{ key: "landing", label: i18n._({ id: "puck.templates.landing", message: "Landing page" }) },
		{ key: "about", label: i18n._({ id: "puck.templates.about", message: "About page" }) },
		{
			key: "features",
			label: i18n._({ id: "puck.templates.features", message: "Feature section" }),
		},
		{ key: "cta", label: i18n._({ id: "puck.templates.cta", message: "Call to action section" }) },
	] as const;
	return (
		<dialog
			ref={dialog}
			className="puck-template-dialog"
			aria-labelledby={titleId}
			onCancel={(event) => {
				event.preventDefault();
				if (!busy) close();
			}}
		>
			<header>
				<h2 id={titleId}>
					{i18n._({ id: "puck.templates.title", message: "Templates and saved sections" })}
				</h2>
				<Button type="button" variant="secondary" disabled={busy} onClick={close}>
					{i18n._({ id: "puck.templates.close", message: "Close library" })}
				</Button>
			</header>
			<p>
				{i18n._({
					id: "puck.templates.explain",
					message:
						"Insert appends an independent copy to this draft. Your page theme, title and URL stay the same. Use Undo to remove the insertion.",
				})}
			</p>
			{error && <p role="alert">{error}</p>}
			{notice && <p role="status">{notice}</p>}
			<h3>{i18n._({ id: "puck.templates.starters", message: "Starter layouts" })}</h3>
			<div className="puck-template-grid">
				{starters
					.filter(
						(item) =>
							document.componentSet === "page" || STARTER_TEMPLATES[item.key].kind === "section",
					)
					.map((item) => (
						<Button
							type="button"
							variant="secondary"
							key={item.key}
							disabled={busy}
							onClick={() => void run(async () => insert(STARTER_TEMPLATES[item.key]))}
						>
							{item.label}
						</Button>
					))}
			</div>
			<h3>{i18n._({ id: "puck.templates.save", message: "Save a reusable copy" })}</h3>
			<label htmlFor={nameId}>
				{i18n._({ id: "puck.templates.name", message: "Template name" })}
			</label>
			<input
				id={nameId}
				value={name}
				maxLength={120}
				disabled={busy}
				onChange={(e) => setName(e.target.value)}
			/>
			<div className="puck-template-actions">
				{document.componentSet === "page" && (
					<Button
						type="button"
						variant="secondary"
						disabled={busy || !name.trim()}
						onClick={() => void run(() => save("page"))}
					>
						{i18n._({ id: "puck.templates.savePage", message: "Save page template" })}
					</Button>
				)}
				<Button
					type="button"
					variant="secondary"
					disabled={busy || !name.trim() || !selectedId.current}
					onClick={() => void run(() => save("section"))}
				>
					{i18n._({ id: "puck.templates.saveSection", message: "Save selected section" })}
				</Button>
			</div>
			<p>
				{i18n._({
					id: "puck.templates.selection",
					message:
						"To save a section, select its outer block before opening the library. Nested blocks are included. Templates are shared with this site's editors.",
				})}
			</p>
			<h3>
				{i18n._({ id: "puck.templates.savedTitle", message: "Saved templates and sections" })}
			</h3>
			<Button
				type="button"
				variant="secondary"
				disabled={busy}
				onClick={() => void run(() => load())}
			>
				{i18n._({ id: "puck.templates.refresh", message: "Refresh library" })}
			</Button>
			{!busy && !items.length && (
				<p>{i18n._({ id: "puck.templates.empty", message: "No saved templates yet." })}</p>
			)}
			<ul>
				{items.map((item) => (
					<li key={item.id}>
						<div>
							<strong>{item.name}</strong>
							<small>
								{item.kind === "page"
									? i18n._({ id: "puck.templates.page", message: "Page template" })
									: i18n._({ id: "puck.templates.section", message: "Saved section" })}
							</small>
						</div>
						<div className="puck-template-actions">
							<Button
								type="button"
								variant="secondary"
								disabled={busy || (item.kind === "page" && document.componentSet === "fragment")}
								onClick={() =>
									void run(async () =>
										insert(await api<VersionedTemplate>(`template?id=${item.id}`)),
									)
								}
							>
								{i18n._({ id: "puck.templates.insert", message: "Insert copy" })}
							</Button>
							<Button
								type="button"
								variant="secondary"
								disabled={busy}
								onClick={() =>
									void run(async () => {
										const value = await api<TemplateSummary & { revision: string }>(
											`template-info?id=${item.id}`,
										);
										if (mounted.current) setEditing(value);
									})
								}
							>
								{i18n._({ id: "puck.templates.manage", message: "Manage" })}
							</Button>
						</div>
					</li>
				))}
			</ul>
			{cursor && (
				<Button
					type="button"
					variant="secondary"
					disabled={busy}
					onClick={() => void run(() => load(cursor))}
				>
					{i18n._({ id: "puck.templates.more", message: "More templates" })}
				</Button>
			)}
			{editing && (
				<section className="puck-template-manage">
					<label>
						{i18n._({ id: "puck.templates.rename", message: "Rename template" })}
						<input
							value={editing.name}
							maxLength={120}
							disabled={busy}
							onChange={(event) => setEditing({ ...editing, name: event.target.value })}
						/>
					</label>
					<div className="puck-template-actions">
						<Button
							type="button"
							variant="secondary"
							disabled={busy || !editing.name.trim()}
							onClick={() =>
								void run(async () => {
									await api("template-rename", {
										id: editing.id,
										revision: editing.revision,
										name: editing.name.trim(),
									});
									setEditing(null);
									await load();
								})
							}
						>
							{i18n._({ id: "puck.templates.renameSave", message: "Save name" })}
						</Button>
						<Button
							type="button"
							variant="secondary"
							disabled={busy}
							onClick={() =>
								void run(async () => {
									await api("template-archive", { id: editing.id, revision: editing.revision });
									setEditing(null);
									await load();
								})
							}
						>
							{i18n._({ id: "puck.templates.archive", message: "Archive template" })}
						</Button>
						<Button
							type="button"
							variant="secondary"
							disabled={busy}
							onClick={() => setEditing(null)}
						>
							{i18n._({ id: "puck.templates.cancel", message: "Cancel" })}
						</Button>
					</div>
					<p>
						{i18n._({
							id: "puck.templates.archiveHelp",
							message:
								"Archiving removes this library entry. Copies already inserted into pages are unaffected.",
						})}
					</p>
				</section>
			)}
		</dialog>
	);
}
