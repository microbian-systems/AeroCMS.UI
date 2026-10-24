import { Button } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";
import { useEffect, useRef, useState } from "react";

import type { PageFilter, PageSummary } from "../core/administration.js";
import { emptyDocument, parseDocument, type VisualDocument } from "../core/document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import type { VisualPage } from "../core/pages.js";
import { pageAddress, newPagePath, validPagePath, LEGACY_ROUTING } from "../core/routing.js";
import { api, PageApiError } from "./api.js";
import { Editor } from "./Editor.js";
import { PageList } from "./PageList.js";
import { PageSeoFields } from "./PageSeoFields.js";
import { exportDraft, type RecoveryEntry } from "./recovery.js";
import { RecoveryPanel } from "./RecoveryPanel.js";
import { RevisionHistory } from "./RevisionHistory.js";
import { useDraftRecovery } from "./useDraftRecovery.js";

type Editable = Omit<VisualPage, "createdAt" | "updatedAt"> & { revision: string | null };
type Summary = PageSummary;
const identity = (page: { id?: string; slug: string }): Record<string, string> =>
	page.id ? { id: page.id } : { slug: page.slug };
const identityQuery = (page: { id?: string; slug: string }) =>
	new URLSearchParams(identity(page)).toString();
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function editablePage(value: Editable, extensions: PuckExtensions): Editable {
	return {
		...value,
		draft: { ...value.draft, document: parseDocument(value.draft.document, "page", extensions) },
		published: value.published
			? {
					...value.published,
					document: parseDocument(value.published.document, "page", extensions),
				}
			: null,
	};
}

export function VisualPages({ extensions = NO_EXTENSIONS }: { extensions?: PuckExtensions } = {}) {
	const { i18n } = useLingui();
	const [items, setItems] = useState<Summary[]>([]);
	const [cursor, setCursor] = useState<string>();
	const [page, setPageState] = useState<Editable | null>(null);
	const pageRef = useRef<Editable | null>(null);
	function setPage(value: Editable | null | ((old: Editable | null) => Editable | null)) {
		pageRef.current = typeof value === "function" ? value(pageRef.current) : value;
		setPageState(pageRef.current);
	}
	const [generation, setGeneration] = useState(0);
	const [historyOpen, setHistoryOpen] = useState(false);
	const [dirty, setDirty] = useState(false);
	const [previewSharedDrafts, setPreviewSharedDrafts] = useState(false);
	const [busy, setBusy] = useState(false);
	const [capabilities, setCapabilities] = useState({
		publish: false,
		edit: false,
		create: false,
		delete: false,
		purge: false,
		migrate: false,
		ready: false,
		discoveryReady: false,
		sharedPagesReady: false,
		userId: "",
		routing: LEGACY_ROUTING,
	});
	const inFlight = useRef(false);
	const pending = useRef<Promise<void> | null>(null);
	const manualPending = useRef(false);
	const [saving, setSaving] = useState(false);
	const [paused, setPaused] = useState(false);
	const [conflict, setConflict] = useState(false);
	const failed = useRef(false);
	const recovery = useDraftRecovery(capabilities.userId);
	function checkpoint() {
		const current = pageRef.current;
		if (current)
			recovery.checkpoint({
				id: current.id,
				slug: current.slug,
				revision: current.revision,
				draft: current.draft,
			});
	}
	function resetRecovery() {
		recovery.clear();
		setPaused(false);
		setConflict(false);
		failed.current = false;
	}
	const [expanded, setExpanded] = useState(false);
	const [message, setMessage] = useState("");
	const [error, setError] = useState("");
	const editVersion = useRef(0);
	const titleInput = useRef<HTMLInputElement>(null);
	const slugInput = useRef<HTMLInputElement>(null);
	const publicPath = page
		? page.id
			? pageAddress(page.slug, page.published ?? page.draft)
			: newPagePath(page.slug, capabilities.routing)
		: null;
	const draftPath = page
		? page.id
			? pageAddress(page.slug, page.draft)
			: newPagePath(page.slug, capabilities.routing)
		: null;
	const unpublishedChanges =
		page?.published && JSON.stringify(page.draft) !== JSON.stringify(page.published);
	function markDirty() {
		editVersion.current++;
		setDirty(true);
		checkpoint();
	}
	const listQuery = useRef<{ search: string; status: PageFilter }>({ search: "", status: "all" });
	const listRequest = useRef(0);
	async function list(
		next?: string,
		search = listQuery.current.search,
		status = listQuery.current.status,
	) {
		listQuery.current = { search, status };
		const request = ++listRequest.current;
		const query = new URLSearchParams({ search, status, ...(next ? { cursor: next } : {}) });
		const result = await api<{ items: Summary[]; cursor?: string }>(`pages?${query}`);
		if (request !== listRequest.current) return;
		setItems((old) => (next ? [...old, ...result.items] : result.items));
		setCursor(result.cursor);
	}
	function report(e: unknown) {
		setError(e instanceof Error ? e.message : String(e));
	}
	useEffect(() => {
		void api<typeof capabilities>("capabilities")
			.then((value) => {
				setCapabilities(value);
				return value.ready ? list() : undefined;
			})
			.catch(report);
	}, []);
	useEffect(() => {
		const beforeUnload = (e: BeforeUnloadEvent) => {
			if (dirty) {
				e.preventDefault();
				e.returnValue = "";
			}
		};
		window.addEventListener("beforeunload", beforeUnload);
		return () => window.removeEventListener("beforeunload", beforeUnload);
	}, [dirty]);
	function discard() {
		const accepted =
			!dirty ||
			window.confirm(
				i18n._({ id: "puck.discard", message: "Discard unsaved visual page changes?" }),
			);
		return accepted;
	}
	async function open(slug: string, id?: string) {
		if (!discard()) return;
		setBusy(true);
		setError("");
		setMessage("");
		try {
			setPage(editablePage(await api<Editable>(`page?${identityQuery({ id, slug })}`), extensions));
			resetRecovery();
			setGeneration((n) => n + 1);
			setDirty(false);
		} catch (e) {
			report(e);
		} finally {
			setBusy(false);
		}
	}
	useEffect(() => {
		if (
			!dirty ||
			!page ||
			busy ||
			saving ||
			paused ||
			!capabilities.edit ||
			!page.draft.title.trim() ||
			!SLUG_PATTERN.test(page.slug) ||
			(page.draft.path !== undefined && !validPagePath(page.draft.path, capabilities.routing))
		)
			return;
		const timer = window.setTimeout(() => void mutate("save", undefined, true), 2500);
		return () => window.clearTimeout(timer);
	}, [page, dirty, busy, saving, paused, capabilities.edit]);

	async function restore(entry: RecoveryEntry) {
		if (busy || saving || !discard()) return;
		setBusy(true);
		try {
			const draft = {
				...entry.value.draft,
				document: parseDocument(entry.value.draft.document, "page", extensions),
			};
			let latest: Editable | null = null;
			if (entry.value.slug) {
				try {
					latest = editablePage(
						await api<Editable>(`page?${identityQuery(entry.value)}`),
						extensions,
					);
				} catch (e) {
					if (!(e instanceof PageApiError) || e.status !== 404) throw e;
				}
			}
			// A missing existing page may be trashed. Never recreate it automatically.
			const stale = (latest?.revision ?? null) !== entry.value.revision;
			resetRecovery();
			setPage({
				id: entry.value.id ?? latest?.id,
				slug: entry.value.slug,
				revision: entry.value.revision,
				draft,
				published: latest?.published ?? null,
			});
			setGeneration((n) => n + 1);
			markDirty();
			setPaused(true);
			setConflict(stale);
			setError("");
			setMessage(
				i18n._({
					id: "puck.recovery.restored",
					message: "Recovered edits loaded. Review them, then save to resume autosave.",
				}),
			);
			if (
				recovery.checkpoint({
					id: entry.value.id ?? latest?.id,
					slug: entry.value.slug,
					revision: entry.value.revision,
					draft,
				})
			)
				recovery.clear(entry.key);
		} catch (e) {
			report(e);
		} finally {
			setBusy(false);
		}
	}
	async function resolveConflict(compare: boolean) {
		if (!page || busy || saving) return;
		setBusy(true);
		try {
			const latest = editablePage(await api<Editable>(`page?${identityQuery(page)}`), extensions);
			if (compare) {
				exportDraft(latest, latest.slug);
				return;
			}
			if (
				!window.confirm(
					i18n._({
						id: "puck.recovery.rebaseConfirm",
						message:
							"Use your local draft instead of the latest saved draft on the next save? Export the latest draft first if you need to compare. The published page will not change until you publish.",
					}),
				)
			)
				return;
			setPage((current) =>
				current ? { ...current, revision: latest.revision, published: latest.published } : current,
			);
			checkpoint();
			setConflict(false);
			setPaused(true);
			setError("");
			setMessage(
				i18n._({
					id: "puck.recovery.reviewSave",
					message: "Review your draft, then save to resume autosave.",
				}),
			);
		} catch (e) {
			report(e);
		} finally {
			setBusy(false);
		}
	}
	async function restoreRevision(revisionId: string) {
		const current = pageRef.current;
		if (!current?.revision || pending.current || manualPending.current || dirty) return;
		setBusy(true);
		try {
			const result = await api<Editable>("restore-revision", {
				...identity(current),
				revision: current.revision,
				revisionId,
			});
			setPage(editablePage(result, extensions));
			resetRecovery();
			setDirty(false);
			setGeneration((n) => n + 1);
			setHistoryOpen(false);
			setError("");
			setMessage(
				i18n._({
					id: "puck.history.restored",
					message: "Revision restored to draft. Review it before publishing.",
				}),
			);
			void list().catch(report);
		} catch (e) {
			if (e instanceof PageApiError && (e.status === 409 || e.status === 404))
				throw new Error(
					i18n._({
						id: "puck.history.stale",
						message:
							"The page or revision changed or is unavailable. Close history and reload the saved page before trying again.",
					}),
					{ cause: e },
				);
			throw e;
		} finally {
			setBusy(false);
		}
	}
	async function mutate(
		action: "save" | "publish" | "unpublish" | "delete",
		document?: VisualDocument,
		automatic = false,
	) {
		const submitted = pageRef.current;
		if (
			!submitted ||
			manualPending.current ||
			!capabilities.edit ||
			(automatic && (inFlight.current || paused))
		)
			return;
		if (conflict && action !== "delete") return;
		const submittedDraft = {
			...submitted.draft,
			...(document ? { document } : {}),
			...(submitted.revision === null
				? { path: newPagePath(submitted.slug, capabilities.routing) ?? undefined }
				: {}),
		};
		if (JSON.stringify(submittedDraft) !== JSON.stringify(submitted.draft)) {
			setPage({ ...submitted, draft: submittedDraft });
			markDirty();
		}
		const submittedVersion = editVersion.current;
		if (action === "save" || action === "publish") {
			if (
				submittedDraft.path !== undefined &&
				!validPagePath(submittedDraft.path, capabilities.routing)
			) {
				setError(
					i18n._({
						id: "puck.routing.invalid",
						message:
							"This path is reserved or unsupported by the site. Use lowercase path segments separated by slashes, without a trailing slash, query or fragment.",
					}),
				);
				return;
			}
			if (!submittedDraft.title.trim()) {
				setError(
					i18n._({ id: "puck.titleRequired", message: "Enter a page title before saving." }),
				);
				titleInput.current?.focus();
				return;
			}
			if (!SLUG_PATTERN.test(submitted.slug)) {
				setError(
					i18n._({
						id: "puck.slugInvalid",
						message:
							"Enter a slug using lowercase letters, numbers, and single hyphens, such as about-us.",
					}),
				);
				slugInput.current?.focus();
				return;
			}
			try {
				parseDocument(submittedDraft.document, "page", extensions);
			} catch (e) {
				setPaused(true);
				report(e);
				return;
			}
		}
		if (
			action === "delete" &&
			!window.confirm(
				i18n._({
					id: "puck.confirmDelete",
					message: "Move this visual page to EmDash trash? Its public URL will stop serving it.",
				}),
			)
		)
			return;
		if (!automatic) {
			manualPending.current = true;
			setBusy(true);
		} else setSaving(true);
		const previous = pending.current;
		const run = async () => {
			if (previous) {
				await previous;
				// An uncertain or failed save must stop a queued publication.
				if (failed.current) return;
			}
			const current = pageRef.current;
			if (!current || current.slug !== submitted.slug) return;
			inFlight.current = true;
			failed.current = false;
			setError("");
			setMessage("");
			try {
				const result = await api<Editable & { publicationError?: string }>(
					action,
					action === "save" || action === "publish"
						? { ...identity(current), revision: current.revision, draft: submittedDraft }
						: { ...identity(current), revision: current.revision },
				);
				if (action === "delete") {
					setPage(null);
					setDirty(false);
					resetRecovery();
				} else if (action === "unpublish") {
					setPage((value) =>
						value ? { ...value, revision: result.revision, published: null } : value,
					);
					if (dirty || editVersion.current !== submittedVersion) checkpoint();
				} else {
					const normalized = editablePage(result, extensions);
					const newer = editVersion.current !== submittedVersion;
					setPage((value) => (value && newer ? { ...normalized, draft: value.draft } : normalized));
					setDirty(newer);
					if (newer) checkpoint();
					else recovery.clear();
					setPaused(false);
					setConflict(false);
				}
				if (result.publicationError)
					setError(
						`${i18n._({ id: "puck.publishRejected", message: "Draft saved; publication rejected." })} ${result.publicationError}`,
					);
				setMessage(
					result.publicationError
						? ""
						: action === "publish"
							? i18n._({ id: "puck.published", message: "Published." })
							: action === "unpublish"
								? i18n._({ id: "puck.unpublished", message: "Unpublished. Your draft is kept." })
								: action === "delete"
									? i18n._({ id: "puck.deleted", message: "Moved to trash." })
									: automatic
										? i18n._({ id: "puck.autosaved", message: "Draft autosaved." })
										: i18n._({ id: "puck.saved", message: "Draft saved." }),
				);
				// Listing is independent of the successful write and its revision acknowledgement.
				void list().catch(report);
			} catch (e) {
				failed.current = true;
				setPaused(true);
				setConflict(
					e instanceof PageApiError &&
						e.code !== "PATH_CONFLICT" &&
						(e.status === 409 || e.status === 404),
				);
				checkpoint();
				report(e);
			} finally {
				inFlight.current = false;
			}
		};
		const task = run();
		pending.current = task;
		try {
			await task;
		} finally {
			if (pending.current === task) pending.current = null;
			if (!automatic) {
				manualPending.current = false;
				setBusy(false);
			} else setSaving(false);
		}
	}

	return (
		<section className={`puck-admin ${expanded && page ? "puck-expanded" : ""}`} aria-busy={busy}>
			<div className="puck-toolbar">
				<h1>{i18n._({ id: "puck.pages", message: "Visual Pages" })}</h1>
				{!page && (
					<button
						type="button"
						disabled={busy || saving || !capabilities.ready || !capabilities.create}
						onClick={() => {
							resetRecovery();
							setPage({
								slug: "",
								revision: null,
								draft: { title: "", description: "", document: emptyDocument() },
								published: null,
							});
							setGeneration((n) => n + 1);
							setDirty(false);
							setError("");
							setMessage("");
						}}
					>
						{i18n._({ id: "puck.new", message: "New visual page" })}
					</button>
				)}
				{page && (
					<button
						type="button"
						disabled={busy || saving}
						onClick={() => {
							if (discard()) {
								resetRecovery();
								setPage(null);
								setDirty(false);
							}
						}}
					>
						{i18n._({ id: "puck.back", message: "Back to pages" })}
					</button>
				)}
				{page && (
					<button type="button" onClick={() => setExpanded(!expanded)}>
						{expanded
							? i18n._({ id: "puck.collapse", message: "Close expanded editor" })
							: i18n._({ id: "puck.expand", message: "Expand editor" })}
					</button>
				)}
			</div>
			{!capabilities.ready && (
				<p>
					{i18n._({
						id: "puck.setupRequired",
						message:
							"An administrator must set up EmDash publishing before editing visual pages. Existing published URLs stay available during setup.",
					})}
				</p>
			)}
			{!capabilities.ready && capabilities.migrate && (
				<button
					type="button"
					disabled={busy || saving}
					onClick={async () => {
						if (inFlight.current) return;
						inFlight.current = true;
						setBusy(true);
						setError("");
						try {
							await api("migrate", {});
							setCapabilities(await api("capabilities"));
							await list();
						} catch (e) {
							report(e);
						} finally {
							inFlight.current = false;
							setBusy(false);
						}
					}}
				>
					{i18n._({ id: "puck.migrate", message: "Set up EmDash publishing" })}
				</button>
			)}
			<RecoveryPanel
				entries={recovery.entries}
				disabled={busy || saving || !capabilities.edit}
				restore={restore}
				discard={recovery.clear}
			/>
			{recovery.unavailable && (
				<p role="alert">
					{i18n._({
						id: "puck.recovery.unavailable",
						message:
							"Browser recovery storage is unavailable. Keep this tab open and export your draft before leaving.",
					})}
				</p>
			)}
			{page && (
				<div className="puck-recovery">
					<p role="status">
						{saving
							? i18n._({ id: "puck.recovery.saving", message: "Autosaving draft…" })
							: paused
								? i18n._({
										id: "puck.recovery.paused",
										message:
											"Autosave paused. Your edits are kept in this tab. Resolve any conflict, then use Save draft to retry.",
									})
								: i18n._({
										id: "puck.recovery.enabled",
										message: "Draft autosave is on. Publishing is always manual.",
									})}
					</p>
					{conflict && (
						<p role="alert">
							{i18n._({
								id: "puck.recovery.conflict",
								message:
									"The saved page changed or is unavailable. Your local edits have not replaced it. Export both drafts to compare, reload the saved page, or explicitly use your draft with the latest revision.",
							})}
						</p>
					)}
					<div className="puck-toolbar">
						<Button
							onClick={() =>
								exportDraft(
									{ id: page.id, slug: page.slug, revision: page.revision, draft: page.draft },
									page.slug,
								)
							}
						>
							{i18n._({ id: "puck.recovery.export", message: "Export draft" })}
						</Button>
						{conflict && (
							<>
								<Button disabled={busy || saving} onClick={() => void resolveConflict(true)}>
									{i18n._({ id: "puck.recovery.compare", message: "Export latest saved draft" })}
								</Button>
								<Button
									disabled={busy || saving || !capabilities.edit}
									onClick={() => void resolveConflict(false)}
								>
									{i18n._({
										id: "puck.recovery.useMine",
										message: "Use my draft on latest revision",
									})}
								</Button>
							</>
						)}
					</div>
				</div>
			)}
			{error && (
				<p role="alert" className="puck-error">
					{error}
				</p>
			)}
			{message && <p role="status">{message}</p>}
			{!page ? (
				<>
					<p>
						{i18n._({
							id: "puck.intro",
							message:
								"Build standalone pages visually. Save drafts privately, then publish when ready.",
						})}
					</p>
					{capabilities.ready &&
						capabilities.migrate &&
						capabilities.routing.sharedPages &&
						!capabilities.sharedPagesReady && (
							<button
								type="button"
								disabled={busy || saving}
								onClick={async () => {
									setBusy(true);
									setError("");
									try {
										await api("setup-shared-pages", {});
										setCapabilities(await api("capabilities"));
										await list();
										setMessage(
											i18n._({
												id: "puck.sharedPages.ready",
												message:
													"Visual pages now share /pages/ addresses with standard pages. Existing root addresses are unchanged.",
											}),
										);
									} catch (e) {
										report(e);
									} finally {
										setBusy(false);
									}
								}}
							>
								{i18n._({
									id: "puck.sharedPages.setup",
									message: "Set up shared /pages/ addresses",
								})}
							</button>
						)}
					<PageList
						query={listQuery.current}
						items={items}
						cursor={cursor}
						busy={busy || saving}
						capabilities={capabilities}
						load={list}
						open={open}
					/>
					{capabilities.ready && capabilities.migrate && !capabilities.discoveryReady && (
						<button
							type="button"
							disabled={busy}
							onClick={() => {
								setBusy(true);
								void api("setup-discovery", {})
									.then(() => {
										setCapabilities((old) => ({ ...old, discoveryReady: true }));
										setMessage(
											i18n._({
												id: "puck.discovery.ready",
												message: "Visual pages are ready for site search.",
											}),
										);
										return undefined;
									})
									.catch(report)
									.finally(() => setBusy(false));
							}}
						>
							{i18n._({ id: "puck.discovery.setup", message: "Enable visual page search" })}
						</button>
					)}
				</>
			) : (
				<>
					<fieldset disabled={busy || !capabilities.edit} className="puck-meta">
						<label>
							{i18n._({ id: "puck.title", message: "Title" })}
							<input
								ref={titleInput}
								required
								value={page.draft.title}
								maxLength={200}
								onChange={(e) => {
									setPage((current) =>
										current
											? { ...current, draft: { ...current.draft, title: e.target.value } }
											: current,
									);
									markDirty();
								}}
							/>
						</label>
						<label>
							{i18n._({ id: "puck.slug", message: "Slug" })}
							<input
								ref={slugInput}
								required
								pattern="[a-z0-9]+(-[a-z0-9]+)*"
								aria-label={i18n._({ id: "puck.slug", message: "Slug" })}
								aria-describedby="puck-slug-help"
								value={page.slug}
								disabled={page.revision !== null || saving}
								placeholder="about-us"
								maxLength={100}
								onChange={(e) => {
									setPage((current) =>
										current ? { ...current, slug: e.target.value.toLowerCase() } : current,
									);
									setConflict(false);
									setError("");
									markDirty();
								}}
							/>
							<small id="puck-slug-help">
								{i18n._({
									id: "puck.slugHelp",
									message:
										"Required. Use lowercase letters, numbers, and single hyphens, such as about-us.",
								})}
							</small>
						</label>
						<label>
							{i18n._({ id: "puck.description", message: "SEO description" })}
							<textarea
								value={page.draft.description}
								maxLength={500}
								onChange={(e) => {
									setPage((current) =>
										current
											? { ...current, draft: { ...current.draft, description: e.target.value } }
											: current,
									);
									markDirty();
								}}
							/>
						</label>
					</fieldset>
					<PageSeoFields
						value={page.draft.seo}
						disabled={busy || !capabilities.edit}
						onChange={(seo) => {
							setPage((current) =>
								current ? { ...current, draft: { ...current.draft, seo } } : current,
							);
							markDirty();
						}}
					/>
					{page.id && (
						<fieldset
							disabled={busy || !capabilities.edit}
							className="puck-public-info puck-routing"
						>
							<label>
								{i18n._({ id: "puck.shell.label", message: "Page layout" })}
								<select
									value={page.draft.shell ?? "host"}
									onChange={(event) => {
										const shell = event.target.value as "host" | "shared" | "blank";
										setPage((current) =>
											current ? { ...current, draft: { ...current.draft, shell } } : current,
										);
										markDirty();
									}}
								>
									<option value="host">
										{i18n._({ id: "puck.shell.host", message: "Current host layout" })}
									</option>
									<option value="shared">
										{i18n._({ id: "puck.shell.shared", message: "Shared header and footer" })}
									</option>
									<option value="blank">
										{i18n._({ id: "puck.shell.blank", message: "Blank canvas" })}
									</option>
								</select>
							</label>
							<p>
								{i18n._({
									id: "puck.shell.help",
									message:
										"Publish this page to apply its layout. Shared sections have their own drafts and publication. An unpublished shared section leaves that region empty.",
								})}{" "}
								<a href="/_emdash/admin/plugins/plugin-puck/site">
									{i18n._({ id: "puck.site.edit", message: "Edit shared sections" })}
								</a>
							</p>
						</fieldset>
					)}
					{page.id && (
						<fieldset
							disabled={busy || !capabilities.edit}
							className="puck-public-info puck-routing"
						>
							<p>
								{i18n._({ id: "puck.routing.id", message: "Page ID" })}: <code>{page.id}</code>
							</p>
							<label>
								{i18n._({ id: "puck.routing.path", message: "Draft URL path" })}
								<input
									value={draftPath ?? ""}
									maxLength={500}
									onChange={(event) => {
										setPage((current) =>
											current
												? { ...current, draft: { ...current.draft, path: event.target.value } }
												: current,
										);
										setConflict(false);
										setError("");
										markDirty();
									}}
								/>
							</label>
							<p>
								{i18n._({
									id: "puck.routing.help",
									message:
										"Save reserves this path for this page. Publish makes it public and redirects previous published addresses. Reserved paths remain assigned to this page, including after deletion. Site routes and system addresses are protected.",
								})}
							</p>
						</fieldset>
					)}
					<div className="puck-public-info">
						<p>
							{page.published
								? unpublishedChanges
									? i18n._({
											id: "puck.draftDiffers",
											message:
												"Published page has an earlier version. Your draft changes are not public.",
										})
									: i18n._({ id: "puck.upToDate", message: "Published page matches this draft." })
								: i18n._({
										id: "puck.privateDraft",
										message: "Private draft. The public URL becomes available after publishing.",
									})}
						</p>
						{publicPath && (
							<div className="puck-toolbar">
								<span>
									{i18n._({ id: "puck.publicUrl", message: "Public URL" })}:{" "}
									<code>{publicPath}</code>
								</span>
								{page.published && (
									<a href={publicPath} target="_blank" rel="noopener noreferrer">
										{i18n._({ id: "puck.viewPublished", message: "View published page (new tab)" })}
									</a>
								)}
								<button
									type="button"
									onClick={() => {
										void navigator.clipboard
											.writeText(new URL(publicPath, window.location.origin).href)
											.then(() =>
												setMessage(i18n._({ id: "puck.urlCopied", message: "Public URL copied." })),
											)
											.catch(report);
									}}
								>
									{i18n._({ id: "puck.copyUrl", message: "Copy URL" })}
								</button>
							</div>
						)}
					</div>
					<div className="puck-toolbar">
						{page.published && (
							<button
								type="button"
								disabled={busy || !capabilities.publish}
								onClick={() => void mutate("unpublish")}
							>
								{i18n._({ id: "puck.unpublish", message: "Unpublish" })}
							</button>
						)}
						{page.revision && (
							<>
								<Button
									disabled={busy || saving || dirty || conflict}
									onClick={() => setHistoryOpen(true)}
								>
									{i18n._({ id: "puck.history.title", message: "Revision history" })}
								</Button>
								{dirty && (
									<small>
										{i18n._({
											id: "puck.history.saveFirst",
											message: "Save draft before browsing revision history.",
										})}
									</small>
								)}
								<button
									type="button"
									disabled={busy || saving}
									onClick={() => void open(page.slug, page.id)}
								>
									{i18n._({ id: "puck.reload", message: "Reload saved page" })}
								</button>
								<button
									type="button"
									disabled={busy || !capabilities.delete}
									onClick={() => void mutate("delete")}
								>
									{i18n._({ id: "puck.delete", message: "Delete page" })}
								</button>
							</>
						)}
						<span role="status">
							{dirty ? i18n._({ id: "puck.unsaved", message: "Unsaved changes" }) : ""}
						</span>
					</div>
					<fieldset className="puck-recovery">
						<legend>
							{i18n._({ id: "puck.fullPreview.title", message: "Full-page preview" })}
						</legend>
						<label>
							<input
								type="checkbox"
								checked={previewSharedDrafts}
								onChange={(event) => setPreviewSharedDrafts(event.target.checked)}
							/>
							{i18n._({
								id: "puck.fullPreview.shared",
								message: "Include saved header, footer and theme drafts",
							})}
						</label>
						<p>
							{i18n._({
								id: "puck.fullPreview.help",
								message:
									"Preview the saved page draft in its real layout. By default, shared sections and theme use published versions. Menus use current EmDash items. Preview never publishes changes.",
							})}
						</p>
						{page.id && !dirty && !busy && !saving && !conflict && capabilities.edit ? (
							<a
								href={`/_emdash/puck-preview/${page.id}?shared=${previewSharedDrafts ? "draft" : "published"}`}
								target="_blank"
								rel="noopener noreferrer"
							>
								{i18n._({ id: "puck.fullPreview.open", message: "Open full-page draft preview" })}
							</a>
						) : (
							<p>
								{i18n._({
									id: "puck.fullPreview.saveFirst",
									message:
										"Save your draft and resolve any conflicts before opening full-page preview.",
								})}
							</p>
						)}
					</fieldset>
					{historyOpen && (
						<RevisionHistory
							id={page.id}
							slug={page.slug}
							restore={restoreRevision}
							close={() => setHistoryOpen(false)}
						/>
					)}
					<div className={busy ? "puck-canvas-busy" : ""}>
						<Editor
							extensions={extensions}
							readOnly={!capabilities.edit}
							key={generation}
							document={page.draft.document}
							actions={{
								title: page.draft.title || i18n._({ id: "puck.new", message: "New visual page" }),
								path: publicPath ?? undefined,
								busy,
								canPublish: capabilities.publish && !conflict,
								canSave: capabilities.edit && !conflict,
								save: (data) => mutate("save", data),
								publish: (data) => mutate("publish", data),
							}}
							onChange={(document) => {
								if (JSON.stringify(pageRef.current?.draft.document) === JSON.stringify(document))
									return;
								setPage((old) => (old ? { ...old, draft: { ...old.draft, document } } : old));
								markDirty();
							}}
						/>
					</div>
				</>
			)}
		</section>
	);
}
