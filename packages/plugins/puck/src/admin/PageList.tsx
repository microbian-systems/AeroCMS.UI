import { useLingui } from "@lingui/react";
import { useEffect, useId, useRef, useState } from "react";

import type { PageFilter, PageSummary } from "../core/administration.js";
import { api } from "./api.js";

type Action = "duplicate" | "delete" | "restore-page" | "purge";
export function PageList({
	items,
	cursor,
	busy,
	capabilities,
	load,
	open,
	query,
}: {
	items: PageSummary[];
	cursor?: string;
	busy: boolean;
	query: { search: string; status: PageFilter };
	capabilities: { create: boolean; delete: boolean; purge?: boolean };
	load: (cursor?: string, search?: string, status?: PageFilter) => Promise<void>;
	open: (slug: string, id?: string) => Promise<void>;
}) {
	const { i18n } = useLingui();
	const [search, setSearch] = useState(query.search);
	const [status, setStatus] = useState<PageFilter>(query.status);
	const [applied, setApplied] = useState(query);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [action, setAction] = useState<{ kind: Action; page: PageSummary }>();
	async function refresh(next?: string) {
		setPending(true);
		setError("");
		try {
			await load(next, search, status);
			setApplied({ search, status });
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setPending(false);
		}
	}
	const disabled = busy || pending;
	return (
		<>
			<form
				className="puck-list-filters"
				onSubmit={(e) => {
					e.preventDefault();
					void refresh();
				}}
			>
				<label>
					{i18n._({ id: "puck.admin.search", message: "Search pages" })}
					<input value={search} maxLength={200} onChange={(e) => setSearch(e.target.value)} />
				</label>
				<label>
					{i18n._({ id: "puck.admin.filter", message: "Page status" })}
					<select value={status} onChange={(e) => setStatus(e.target.value as PageFilter)}>
						<option value="all">
							{i18n._({ id: "puck.admin.active", message: "All active pages" })}
						</option>
						<option value="published">{i18n._({ id: "puck.live", message: "Published" })}</option>
						<option value="draft">{i18n._({ id: "puck.draft", message: "Draft" })}</option>
						<option value="trash">{i18n._({ id: "puck.admin.trash", message: "Trash" })}</option>
					</select>
				</label>
				<button type="submit" disabled={disabled}>
					{i18n._({ id: "puck.admin.apply", message: "Apply filters" })}
				</button>
			</form>
			{error && <p role="alert">{error}</p>}
			{notice && <p role="status">{notice}</p>}
			<p>
				{i18n._({
					id: "puck.admin.retention",
					message:
						"Trash is kept until an administrator permanently deletes it. Restore returns a private draft. EmDash retains the latest 50 revisions plus the current draft and published revisions. Shared sections and media are retained; links in menus and other pages are not rewritten.",
				})}
			</p>
			<table className="puck-page-list">
				<thead>
					<tr>
						<th>{i18n._({ id: "puck.title", message: "Title" })}</th>
						<th>{i18n._({ id: "puck.publicUrl", message: "Public URL" })}</th>
						<th>{i18n._({ id: "puck.status", message: "Status" })}</th>
						<th>{i18n._({ id: "puck.admin.dependencies", message: "Shared dependencies" })}</th>
						<th>{i18n._({ id: "puck.admin.actions", message: "Actions" })}</th>
					</tr>
				</thead>
				<tbody>
					{items.map((item) => (
						<tr key={item.id}>
							<td>
								{item.deletedAt ? (
									item.title
								) : (
									<button
										type="button"
										disabled={disabled}
										onClick={() => void open(item.slug, item.id)}
									>
										{item.title}
									</button>
								)}
								<small>{item.slug}</small>
							</td>
							<td>
								{item.published ? (
									<a href={item.path} target="_blank" rel="noopener noreferrer">
										{item.path}
									</a>
								) : (
									item.path
								)}
							</td>
							<td>
								{item.deletedAt
									? i18n._({ id: "puck.admin.trash", message: "Trash" })
									: item.published
										? i18n._({ id: "puck.live", message: "Published" })
										: i18n._({ id: "puck.draft", message: "Draft" })}
							</td>
							<td>
								<div>
									{i18n._({ id: "puck.admin.draftDependencies", message: "Draft:" })}{" "}
									<Dependencies shared={item.draftShared} theme={item.draftTheme} />
								</div>
								{item.published && (
									<div>
										{i18n._({ id: "puck.admin.liveDependencies", message: "Published:" })}{" "}
										<Dependencies shared={item.liveShared} theme={item.liveTheme} />
									</div>
								)}
							</td>
							<td>
								<div className="puck-list-actions">
									{item.deletedAt ? (
										<>
											<button
												type="button"
												disabled={disabled}
												onClick={() => setAction({ kind: "restore-page", page: item })}
											>
												{i18n._({ id: "puck.admin.restore", message: "Restore draft" })}
											</button>
											{capabilities.purge && (
												<button
													type="button"
													disabled={disabled}
													onClick={() => setAction({ kind: "purge", page: item })}
												>
													{i18n._({ id: "puck.admin.purge", message: "Delete permanently" })}
												</button>
											)}
										</>
									) : (
										<>
											{capabilities.create && (
												<button
													type="button"
													disabled={disabled}
													onClick={() => setAction({ kind: "duplicate", page: item })}
												>
													{i18n._({ id: "puck.admin.duplicate", message: "Duplicate" })}
												</button>
											)}
											{capabilities.delete && (
												<button
													type="button"
													disabled={disabled}
													onClick={() => setAction({ kind: "delete", page: item })}
												>
													{i18n._({ id: "puck.admin.moveTrash", message: "Move to trash" })}
												</button>
											)}
										</>
									)}
								</div>
							</td>
						</tr>
					))}
				</tbody>
			</table>
			{!items.length && (
				<p>{i18n._({ id: "puck.admin.noMatches", message: "No pages match these filters." })}</p>
			)}
			{cursor && applied.search === search && applied.status === status && (
				<button type="button" disabled={disabled} onClick={() => void refresh(cursor)}>
					{i18n._({ id: "puck.morePages", message: "More pages" })}
				</button>
			)}
			{action && (
				<PageAction
					key={`${action.kind}:${action.page.id}`}
					action={action.kind}
					page={action.page}
					close={() => setAction(undefined)}
					complete={async () => {
						await refresh();
						setNotice(
							i18n._({
								id: "puck.admin.done",
								message:
									"Page action completed. Refresh the filters to find restored or duplicated drafts.",
							}),
						);
					}}
				/>
			)}
		</>
	);
}
function Dependencies({ shared, theme }: { shared: boolean; theme: boolean }) {
	const { i18n } = useLingui();
	return (
		<>
			{shared && (
				<a href="/_emdash/admin/plugins/plugin-puck/site">
					{i18n._({ id: "puck.admin.shared", message: "Header and footer" })}
				</a>
			)}
			{shared && theme && " · "}
			{theme && (
				<a href="/_emdash/admin/plugins/plugin-puck/theme">
					{i18n._({ id: "puck.admin.theme", message: "Global theme" })}
				</a>
			)}
			{!shared &&
				!theme &&
				i18n._({ id: "puck.admin.noShared", message: "No direct shared references" })}
		</>
	);
}
function PageAction({
	action,
	page,
	close,
	complete,
}: {
	action: Action;
	page: PageSummary;
	close: () => void;
	complete: () => Promise<void>;
}) {
	const { i18n } = useLingui();
	const ref = useRef<HTMLDialogElement>(null);
	const heading = useId();
	const [title, setTitle] = useState(
		i18n._({
			id: "puck.admin.copyName",
			message: "{title} (copy)",
			values: { title: page.title.slice(0, 180) },
		}),
	);
	const [slug, setSlug] = useState(
		page.slug.slice(0, 90).split("-").filter(Boolean).join("-") + "-copy",
	);
	const [confirmation, setConfirmation] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const label =
		action === "duplicate"
			? i18n._({ id: "puck.admin.duplicate", message: "Duplicate" })
			: action === "delete"
				? i18n._({ id: "puck.admin.moveTrash", message: "Move to trash" })
				: action === "restore-page"
					? i18n._({ id: "puck.admin.restore", message: "Restore draft" })
					: i18n._({ id: "puck.admin.purge", message: "Delete permanently" });
	useEffect(() => {
		ref.current?.showModal();
	}, []);
	async function submit() {
		setBusy(true);
		setError("");
		try {
			await api(action, {
				id: page.id,
				revision: page.revision,
				...(action === "duplicate" ? { newSlug: slug, title } : {}),
				...(action === "purge" ? { confirmation } : {}),
			});
			await complete();
			close();
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setBusy(false);
		}
	}
	return (
		<dialog
			ref={ref}
			className="puck-template-dialog"
			aria-labelledby={heading}
			onCancel={(e) => {
				e.preventDefault();
				if (!busy) close();
			}}
		>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					void submit();
				}}
			>
				<h2 id={heading}>
					{label}: {page.title}
				</h2>
				{action === "duplicate" ? (
					<>
						<p>
							{i18n._({
								id: "puck.admin.copyHelp",
								message:
									"Copies the saved draft with fresh block IDs. Shared sections and media stay linked. The new page is private and its canonical override is cleared.",
							})}
						</p>
						<label>
							{i18n._({ id: "puck.admin.copyTitle", message: "Copy title" })}
							<input
								required
								maxLength={200}
								value={title}
								onChange={(e) => setTitle(e.target.value)}
								disabled={busy}
							/>
						</label>
						<label>
							{i18n._({ id: "puck.admin.copySlug", message: "Copy slug" })}
							<input
								required
								maxLength={100}
								pattern="[a-z0-9]+(-[a-z0-9]+)*"
								value={slug}
								onChange={(e) => setSlug(e.target.value)}
								disabled={busy}
							/>
						</label>
					</>
				) : (
					<p>
						{action === "purge"
							? i18n._({
									id: "puck.admin.purgeHelp",
									message:
										"Permanently removes this page, its revisions and SEO records. This cannot be undone. Media, shared sections and URL reservations remain. Review links in menus and other pages; they will not be rewritten.",
								})
							: action === "delete"
								? i18n._({
										id: "puck.admin.trashHelp",
										message:
											"Removes the page and its redirects from public access. Saved drafts, revisions, SEO and reserved URLs stay in trash. Shared sections and media are not deleted.",
									})
								: i18n._({
										id: "puck.admin.restoreHelp",
										message:
											"Restores the saved draft with its SEO and reserved URL. It stays private until you explicitly publish it.",
									})}
					</p>
				)}
				{action === "purge" && (
					<label>
						{i18n._({ id: "puck.admin.confirmSlug", message: "Type the page slug to confirm" })}{" "}
						<code>{page.slug}</code>
						<input
							value={confirmation}
							onChange={(e) => setConfirmation(e.target.value)}
							disabled={busy}
							autoComplete="off"
						/>
					</label>
				)}
				{error && <p role="alert">{error}</p>}
				<footer>
					<button type="button" disabled={busy} onClick={close}>
						{i18n._({ id: "puck.admin.cancel", message: "Cancel" })}
					</button>
					<button
						type="submit"
						disabled={busy || (action === "purge" && confirmation !== page.slug)}
					>
						{label}
					</button>
				</footer>
			</form>
		</dialog>
	);
}
