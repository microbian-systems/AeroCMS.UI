import { Button } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";
import { useEffect, useId, useRef, useState } from "react";

import type { ContentPages } from "../core/content-pages.js";
import { api } from "./api.js";
import { exportDraft } from "./recovery.js";

type History = Awaited<ReturnType<ContentPages["history"]>>;
type Snapshot = Awaited<ReturnType<ContentPages["historicalDraft"]>>;

export function RevisionHistory({
	id,
	slug,
	restore,
	close,
}: {
	id?: string;
	slug: string;
	restore: (id: string) => Promise<void>;
	close: () => void;
}) {
	const { i18n } = useLingui();
	const identity = new URLSearchParams(id ? { id } : { slug }).toString();
	const dialog = useRef<HTMLDialogElement>(null);
	const titleId = useId();
	const mounted = useRef(true);
	const [history, setHistory] = useState<History>();
	const [selected, setSelected] = useState<Snapshot>();
	const [confirming, setConfirming] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	async function run(work: () => Promise<void>) {
		setBusy(true);
		setError("");
		try {
			await work();
		} catch (e) {
			if (mounted.current) setError(e instanceof Error ? e.message : String(e));
		} finally {
			if (mounted.current) setBusy(false);
		}
	}
	async function load(cursor?: string) {
		const value = await api<History>(`history?${identity}${cursor ? `&cursor=${cursor}` : ""}`);
		if (mounted.current)
			setHistory((old) => ({
				...value,
				items: cursor && old ? [...old.items, ...value.items] : value.items,
			}));
	}
	useEffect(() => {
		mounted.current = true;
		dialog.current?.showModal();
		void run(() => load());
		return () => {
			mounted.current = false;
		};
	}, []);
	return (
		<dialog
			ref={dialog}
			className="puck-template-dialog puck-history-dialog"
			aria-labelledby={titleId}
			onCancel={(e) => {
				e.preventDefault();
				if (!busy) close();
			}}
		>
			<header>
				<h2 id={titleId}>{i18n._({ id: "puck.history.title", message: "Revision history" })}</h2>
				<Button disabled={busy} onClick={close}>
					{i18n._({ id: "puck.history.close", message: "Close history" })}
				</Button>
			</header>
			<p>
				{i18n._({
					id: "puck.history.explain",
					message:
						"Restore creates a new saved draft. Your published page and URL stay unchanged. EmDash retains the latest 50 revisions plus any older current draft or published revision.",
				})}
			</p>
			{error && <p role="alert">{error}</p>}
			{busy && (
				<p role="status">{i18n._({ id: "puck.history.loading", message: "Loading revision…" })}</p>
			)}
			<ol className="puck-history-list">
				{history?.items.map((item) => (
					<li key={item.id}>
						<Button
							disabled={busy}
							aria-pressed={selected?.id === item.id}
							onClick={() =>
								void run(async () => {
									setSelected(undefined);
									setConfirming(false);
									const value = await api<Snapshot>(`revision?${identity}&revisionId=${item.id}`);
									if (mounted.current) setSelected(value);
								})
							}
						>
							<time dateTime={item.createdAt}>
								{new Date(item.createdAt).toLocaleString(i18n.locale)}
							</time>
							{" · "}
							{item.author?.trim() ||
								i18n._({ id: "puck.history.unknown", message: "Unknown author" })}
							{" · "}
							<code>{item.id.slice(-6)}</code>
						</Button>
						{item.id === history.draftId && (
							<span>{i18n._({ id: "puck.history.current", message: "Current draft" })}</span>
						)}
						{item.id === history.publishedId && (
							<span>{i18n._({ id: "puck.history.published", message: "Published revision" })}</span>
						)}
					</li>
				))}
			</ol>
			{history?.nextCursor && (
				<Button disabled={busy} onClick={() => void run(() => load(history.nextCursor))}>
					{i18n._({ id: "puck.history.more", message: "Older revisions" })}
				</Button>
			)}
			{history && !history.items.length && (
				<p>{i18n._({ id: "puck.history.empty", message: "No retained revisions." })}</p>
			)}
			{selected && (
				<section aria-label={i18n._({ id: "puck.history.snapshot", message: "Selected revision" })}>
					<h3>{selected.draft.title}</h3>
					<p>
						{i18n._({ id: "puck.routing.path", message: "Draft URL path" })}:{" "}
						<code>{selected.draft.path ?? `/visual/${slug}`}</code>
					</p>
					<p>{selected.draft.description}</p>
					<details>
						<summary>
							{i18n._({ id: "puck.history.data", message: "Inspect saved content" })}
						</summary>
						<pre>{JSON.stringify(selected.draft.document, null, 2)}</pre>
					</details>
					<div className="puck-toolbar">
						<Button
							onClick={() =>
								exportDraft({ slug, revisionId: selected.id, draft: selected.draft }, slug)
							}
						>
							{i18n._({ id: "puck.history.export", message: "Export revision" })}
						</Button>
						<Button
							disabled={busy || confirming || selected.id === history?.draftId}
							onClick={() => setConfirming(true)}
						>
							{i18n._({ id: "puck.history.restore", message: "Restore to draft" })}
						</Button>
					</div>
					{confirming && (
						<div>
							<p role="alert">
								{i18n._({
									id: "puck.history.confirm",
									message:
										"Replace the saved draft with this revision? A new revision will be saved. Publishing remains a separate action.",
								})}
							</p>
							<div className="puck-toolbar">
								<Button disabled={busy} onClick={() => setConfirming(false)}>
									{i18n._({ id: "puck.history.cancel", message: "Cancel restore" })}
								</Button>
								<Button
									disabled={busy}
									onClick={() => {
										setConfirming(false);
										void run(() => restore(selected.id));
									}}
								>
									{i18n._({ id: "puck.history.confirmRestore", message: "Confirm restore" })}
								</Button>
							</div>
						</div>
					)}
				</section>
			)}
		</dialog>
	);
}
