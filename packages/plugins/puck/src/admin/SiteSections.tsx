import { useLingui } from "@lingui/react";
import { useEffect, useRef, useState } from "react";

import type { VisualDocument } from "../core/document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import type { VisualPage } from "../core/pages.js";
import { SITE_BLOCKS, parseSharedDocument, type SiteKind, type SiteSection } from "../core/site.js";
import { api } from "./api.js";
import { Editor } from "./Editor.js";
import { exportDraft } from "./recovery.js";
import { ThemeControls } from "./ThemeControls.js";
import { ThemePreview } from "./ThemePreview.js";
type Impact = {
	items: Array<{ id: string; title: string; path: string }>;
	total: number;
	cursor?: string;
};
type History = { items: Array<{ id: string; createdAt: string; authorId: string | null }> };
export function SiteSections({
	extensions = NO_EXTENSIONS,
	initialKind = "header",
}: { extensions?: PuckExtensions; initialKind?: SiteKind } = {}) {
	const { i18n } = useLingui();
	const [kind, setKind] = useState<SiteKind>(initialKind);
	const [section, setSection] = useState<SiteSection>();
	const [document, setDocument] = useState<VisualDocument>();
	const [generation, setGeneration] = useState(0);
	const [dirty, setDirty] = useState(false);
	const [busy, setBusy] = useState(false);
	const pending = useRef(false);
	const [capabilities, setCapabilities] = useState({ edit: false, create: false, publish: false });
	const [message, setMessage] = useState("");
	const [error, setError] = useState("");
	const [impact, setImpact] = useState<Impact>();
	const [reviewAction, setReviewAction] = useState<"publish" | "unpublish">();
	const [history, setHistory] = useState<History>({ items: [] });
	const [revisionId, setRevisionId] = useState("");
	const [preview, setPreview] = useState<VisualDocument[]>([]);
	const isTheme = kind === "theme";
	const title =
		kind === "theme"
			? i18n._({ id: "puck.theme.global", message: "Global theme" })
			: kind === "header"
				? i18n._({ id: "puck.site.header", message: "Header" })
				: i18n._({ id: "puck.site.footer", message: "Footer" });
	function report(e: unknown) {
		setError(e instanceof Error ? e.message : String(e));
	}
	function accept(value: SiteSection, resetEditor = true) {
		setPreview([]);
		setSection(value);
		setDocument(value.draft);
		setDirty(false);
		if (resetEditor) setGeneration((current) => current + 1);
		setImpact(undefined);
		setReviewAction(undefined);
		setRevisionId("");
	}
	async function run(work: () => Promise<void>) {
		if (pending.current) return;
		pending.current = true;
		setBusy(true);
		setError("");
		setMessage("");
		try {
			await work();
		} catch (e) {
			report(e);
		} finally {
			pending.current = false;
			setBusy(false);
		}
	}
	async function reload() {
		const [value, records] = await Promise.all([
			api<SiteSection>(`site-section?kind=${kind}`),
			api<History>(`site-history?kind=${kind}`),
		]);
		accept(value);
		setHistory(records);
	}
	useEffect(() => {
		let active = true;
		setBusy(true);
		setSection(undefined);
		setDocument(undefined);
		setError("");
		setMessage("");
		setImpact(undefined);
		setReviewAction(undefined);
		void Promise.all([
			api<SiteSection>(`site-section?kind=${kind}`),
			api<History>(`site-history?kind=${kind}`),
			api<typeof capabilities>("capabilities"),
		])
			.then(([value, records, access]) => {
				if (active) {
					accept(value);
					setHistory(records);
					setCapabilities(access);
				}
				return undefined;
			})
			.catch((e) => {
				if (active) report(e);
			})
			.finally(() => {
				if (active) setBusy(false);
			});
		return () => {
			active = false;
		};
	}, [kind]);
	useEffect(() => {
		function preventLoss(event: BeforeUnloadEvent) {
			if (dirty) {
				event.preventDefault();
				event.returnValue = "";
			}
		}
		window.addEventListener("beforeunload", preventLoss);
		return () => window.removeEventListener("beforeunload", preventLoss);
	}, [dirty]);
	async function save(value: VisualDocument) {
		const saved = await api<SiteSection>("site-save", {
			kind,
			revision: section?.revision ?? null,
			document: parseSharedDocument(kind, value, extensions),
		});
		accept(saved, false);
		setHistory(await api<History>(`site-history?kind=${kind}`));
		return saved;
	}
	async function review(value: VisualDocument, action: "publish" | "unpublish") {
		await run(async () => {
			if (action === "publish") await save(value);
			setImpact(await api<Impact>(`site-usage?kind=${kind}`));
			setReviewAction(action);
		});
	}
	return (
		<section className="puck-admin puck-site">
			<h1>
				{isTheme ? title : i18n._({ id: "puck.site.title", message: "Shared site sections" })}
			</h1>
			<p>
				{!isTheme &&
					i18n._({
						id: "puck.site.help",
						message:
							"Edit the header or footer, save a private draft, then review affected pages before publishing. Only pages published with the shared layout use these sections.",
					})}
			</p>
			{isTheme && (
				<p>
					{i18n._({
						id: "puck.theme.globalHelp",
						message:
							"Save a private theme draft, preview affected pages, then publish. Only pages and shared sections that choose Use published global theme inherit it. Restore a revision to draft and publish it to roll back. Unpublishing restores each document’s saved local theme.",
					})}
				</p>
			)}
			<div className="puck-toolbar">
				<label>
					{i18n._({ id: "puck.site.select", message: "Section" })}
					<select
						aria-label={i18n._({ id: "puck.site.select", message: "Section" })}
						value={kind}
						disabled={busy || dirty || !!impact}
						onChange={(e) => setKind(e.target.value as SiteKind)}
					>
						<option value="header">{i18n._({ id: "puck.site.header", message: "Header" })}</option>
						<option value="footer">{i18n._({ id: "puck.site.footer", message: "Footer" })}</option>
						<option value="theme">
							{i18n._({ id: "puck.theme.global", message: "Global theme" })}
						</option>
					</select>
				</label>
				<button type="button" disabled={busy} onClick={() => void run(reload)}>
					{dirty
						? i18n._({ id: "puck.site.discard", message: "Discard local changes and reload" })
						: isTheme
							? i18n._({ id: "puck.theme.reload", message: "Reload saved theme" })
							: i18n._({ id: "puck.site.reload", message: "Reload saved section" })}
				</button>
				<button
					type="button"
					disabled={!document}
					onClick={() =>
						exportDraft({ kind, revision: section?.revision, document }, `site-${kind}`)
					}
				>
					{isTheme
						? i18n._({ id: "puck.theme.export", message: "Export theme draft" })
						: i18n._({ id: "puck.site.export", message: "Export section draft" })}
				</button>
				{section?.published && (
					<button
						type="button"
						disabled={busy || dirty || !capabilities.publish || !!impact}
						onClick={() => document && void review(document, "unpublish")}
					>
						{i18n._({ id: "puck.site.unpublish", message: "Review unpublish" })}
					</button>
				)}
			</div>
			{dirty && (
				<p role="status">
					{i18n._({
						id: "puck.site.unsaved",
						message:
							"Unsaved changes. Save or export before switching sections. Publishing requires a separate review.",
					})}
				</p>
			)}
			{message && <p role="status">{message}</p>}
			{error && <p role="alert">{error}</p>}
			{section && isTheme && (
				<p>
					{section.published
						? i18n._({
								id: "puck.theme.live",
								message: "A global theme is published. Your draft changes remain private.",
							})
						: i18n._({
								id: "puck.theme.private",
								message:
									"The global theme is unpublished. Documents use their local fallback values.",
							})}
				</p>
			)}
			{section && !isTheme && (
				<p>
					{section.published
						? i18n._({
								id: "puck.site.live",
								message: "This section has a published version. Draft changes remain private.",
							})
						: i18n._({
								id: "puck.site.private",
								message:
									"This section is unpublished. Shared-layout pages leave this region empty.",
							})}
				</p>
			)}
			{impact && (
				<div
					className="puck-public-info"
					role="region"
					aria-label={i18n._({ id: "puck.site.affected", message: "Affected published pages" })}
				>
					<h2>
						{i18n._({
							id: "puck.site.affectedCount",
							message: "Affected published pages: {count}",
							values: { count: impact.total },
						})}
					</h2>
					<p>
						{!isTheme &&
							i18n._({
								id: "puck.site.impactHelp",
								message:
									"This updates every published page using the shared layout. Their page content, drafts and URLs stay unchanged. Pages may opt in or out before you confirm. Unpublishing leaves this section empty.",
							})}
					</p>
					<ul>
						{impact.items.map((item) => (
							<li key={item.id}>
								<a href={item.path} target="_blank" rel="noopener noreferrer">
									{item.title} — {item.path}
								</a>
								{isTheme && (
									<button
										type="button"
										disabled={busy}
										onClick={() =>
											void run(async () => {
												const page = await api<VisualPage>(`page?id=${item.id}`);
												const docs: VisualDocument[] = [];
												if (page.published?.shell === "shared") {
													const [header, footer] = await Promise.all([
														api<SiteSection>("site-section?kind=header"),
														api<SiteSection>("site-section?kind=footer"),
													]);
													if (header.published) docs.push(header.published);
													if (page.published) docs.push(page.published.document);
													if (footer.published) docs.push(footer.published);
												} else if (page.published) docs.push(page.published.document);
												setPreview(docs);
											})
										}
									>
										{i18n._({ id: "puck.theme.previewPage", message: "Preview with theme" })}
									</button>
								)}
							</li>
						))}
					</ul>
					{impact.cursor && (
						<button
							type="button"
							disabled={busy}
							onClick={() =>
								void run(async () => {
									const next = await api<Impact>(
										`site-usage?kind=${kind}&cursor=${encodeURIComponent(impact.cursor!)}`,
									);
									setImpact({ ...next, items: [...impact.items, ...next.items] });
								})
							}
						>
							{i18n._({ id: "puck.site.more", message: "More affected pages" })}
						</button>
					)}
					<button
						type="button"
						disabled={busy || !capabilities.publish}
						onClick={() =>
							void run(async () => {
								const value = await api<SiteSection>(`site-${reviewAction}`, {
									kind,
									revision: section!.revision,
								});
								accept(value);
								setHistory(await api<History>(`site-history?kind=${kind}`));
								setMessage(
									reviewAction === "publish"
										? isTheme
											? i18n._({ id: "puck.theme.published", message: "Global theme published." })
											: i18n._({ id: "puck.site.published", message: "Shared section published." })
										: isTheme
											? i18n._({
													id: "puck.theme.unpublished",
													message: "Global theme unpublished. Draft kept.",
												})
											: i18n._({
													id: "puck.site.unpublished",
													message: "Shared section unpublished. Draft kept.",
												}),
								);
							})
						}
					>
						{reviewAction === "publish"
							? isTheme
								? i18n._({ id: "puck.theme.confirmPublish", message: "Confirm theme publication" })
								: i18n._({ id: "puck.site.confirmPublish", message: "Confirm section publication" })
							: isTheme
								? i18n._({ id: "puck.theme.confirmUnpublish", message: "Confirm theme unpublish" })
								: i18n._({
										id: "puck.site.confirmUnpublish",
										message: "Confirm section unpublish",
									})}
					</button>
					<button
						type="button"
						disabled={busy}
						onClick={() => {
							setImpact(undefined);
							setReviewAction(undefined);
						}}
					>
						{i18n._({ id: "puck.cancel", message: "Cancel" })}
					</button>
				</div>
			)}
			{section?.revision && (
				<details>
					<summary>
						{isTheme
							? i18n._({ id: "puck.theme.history", message: "Theme revision history" })
							: i18n._({ id: "puck.site.history", message: "Section revision history" })}
					</summary>
					<label>
						{i18n._({ id: "puck.site.revision", message: "Saved revision" })}
						<select
							value={revisionId}
							disabled={busy || dirty || !!impact}
							onChange={(e) => setRevisionId(e.target.value)}
						>
							<option value="">
								{i18n._({ id: "puck.site.chooseRevision", message: "Choose a revision" })}
							</option>
							{history.items.map((item) => (
								<option key={item.id} value={item.id}>
									{item.createdAt} — {item.id}
								</option>
							))}
						</select>
					</label>
					<button
						type="button"
						disabled={busy || dirty || !!impact || !revisionId || !capabilities.edit}
						onClick={() =>
							void run(async () => {
								accept(
									await api<SiteSection>("site-restore", {
										kind,
										revision: section.revision,
										revisionId,
									}),
								);
								setHistory(await api<History>(`site-history?kind=${kind}`));
								setMessage(
									isTheme
										? i18n._({
												id: "puck.theme.restored",
												message: "Theme revision restored to draft. Review before publishing.",
											})
										: i18n._({
												id: "puck.site.restored",
												message: "Section revision restored to draft. Review before publishing.",
											}),
								);
							})
						}
					>
						{isTheme
							? i18n._({ id: "puck.theme.restore", message: "Restore theme to draft" })
							: i18n._({ id: "puck.site.restore", message: "Restore section to draft" })}
					</button>
				</details>
			)}
			{isTheme && document && (
				<div>
					<ThemeControls
						theme={document.theme}
						allowSite={false}
						disabled={busy || !!impact || !capabilities.edit}
						onChange={(theme) => {
							setDocument({ ...document, theme });
							setDirty(true);
						}}
					/>
					<div className="puck-toolbar">
						<button
							type="button"
							disabled={
								busy || !!impact || !capabilities.edit || (!section?.id && !capabilities.create)
							}
							onClick={() =>
								void run(async () => {
									await save(document);
									setMessage(i18n._({ id: "puck.theme.saved", message: "Theme draft saved." }));
								})
							}
						>
							{i18n._({ id: "puck.saveDraft", message: "Save draft" })}
						</button>
						<button
							type="button"
							disabled={busy || !!impact || !capabilities.publish}
							onClick={() => void review(document, "publish")}
						>
							{i18n._({ id: "puck.theme.review", message: "Review theme publication" })}
						</button>
					</div>
					<h2>{i18n._({ id: "puck.theme.preview", message: "Theme preview" })}</h2>
					<ThemePreview theme={document.theme} extensions={extensions} />
					{preview.map((value, index) => (
						<ThemePreview
							key={index}
							theme={reviewAction === "unpublish" ? null : document.theme}
							document={value}
							extensions={extensions}
						/>
					))}
				</div>
			)}
			{document && !isTheme && (
				<div inert={busy || !!impact}>
					<Editor
						key={`${kind}-${generation}`}
						document={document}
						extensions={extensions}
						allowedTypes={SITE_BLOCKS}
						readOnly={!capabilities.edit}
						onChange={(value) => {
							setDocument(value);
							setDirty(JSON.stringify(value) !== JSON.stringify(section?.draft));
						}}
						actions={{
							title,
							busy: busy || !!impact,
							canSave: capabilities.edit && (!!section?.id || capabilities.create),
							canPublish: capabilities.publish,
							save: (value) =>
								run(async () => {
									await save(value);
									setMessage(i18n._({ id: "puck.site.saved", message: "Section draft saved." }));
								}),
							publish: (value) => review(value, "publish"),
						}}
					/>
				</div>
			)}
		</section>
	);
}
