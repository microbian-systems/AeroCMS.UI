import { Button, Input } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";
import { useEffect, useId, useRef, useState } from "react";

import { matchesMedia, type MediaKind, type MediaReference } from "../core/media.js";
import { searchMedia, uploadMedia, type MediaItem } from "./media-api.js";

export function MediaPicker({
	value,
	onChange,
	kind = "image",
	readOnly = false,
	buttonLabel,
}: {
	value: MediaReference;
	onChange: (value: MediaReference) => void;
	kind?: MediaKind;
	readOnly?: boolean;
	buttonLabel?: string;
}) {
	const { i18n } = useLingui();
	const id = useId();
	const [open, setOpen] = useState(false);
	const [items, setItems] = useState<MediaItem[]>([]);
	const [search, setSearch] = useState("");
	const [cursor, setCursor] = useState<string>();
	const [busy, setBusy] = useState(false);
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const request = useRef<AbortController | null>(null);
	const upload = useRef<AbortController | null>(null);
	const current = useRef({ onChange, readOnly });
	current.current = { onChange, readOnly };
	useEffect(
		() => () => {
			request.current?.abort();
			upload.current?.abort();
		},
		[],
	);
	async function load(query: string, next?: string) {
		request.current?.abort();
		const controller = new AbortController();
		request.current = controller;
		setBusy(true);
		setError("");
		try {
			const result = await searchMedia(kind, query, next, controller.signal);
			if (controller.signal.aborted) return;
			setItems((previous) => (next ? [...previous, ...result.items] : result.items));
			setCursor(result.nextCursor);
		} catch (e) {
			if (!controller.signal.aborted) setError(e instanceof Error ? e.message : String(e));
		} finally {
			if (!controller.signal.aborted) setBusy(false);
		}
	}
	useEffect(() => {
		if (!open || readOnly) return;
		request.current?.abort();
		setItems([]);
		setCursor(undefined);
		setBusy(true);
		const timer = setTimeout(() => void load(search), 250);
		return () => {
			clearTimeout(timer);
			request.current?.abort();
		};
	}, [open, search, kind, readOnly]);
	function select(item: MediaReference) {
		if (current.current.readOnly) return;
		current.current.onChange({ id: item.id, url: item.url });
		setOpen(false);
		setBusy(false);
	}
	async function send(file: File) {
		if (readOnly || uploading) return;
		setError("");
		setNotice("");
		if (file.type && !matchesMedia(kind, file.type)) {
			setError(
				i18n._({
					id: "puck.media.wrongType",
					message: "Choose a file of the required media type.",
				}),
			);
			return;
		}
		const controller = new AbortController();
		upload.current = controller;
		setUploading(true);
		try {
			const item = await uploadMedia(file, controller.signal);
			if (controller.signal.aborted) return;
			if (!matchesMedia(kind, item.mimeType))
				throw new Error(
					i18n._({
						id: "puck.media.wrongType",
						message: "Choose a file of the required media type.",
					}),
				);
			select(item);
			setNotice(
				i18n._({
					id: "puck.media.uploaded",
					message: "Uploaded to EmDash. Save the page to keep this selection.",
				}),
			);
		} catch (e) {
			if (!controller.signal.aborted) setError(e instanceof Error ? e.message : String(e));
		} finally {
			if (!controller.signal.aborted) setUploading(false);
		}
	}
	return (
		<div className="puck-media" aria-busy={busy || uploading}>
			{value.url && kind === "image" && <img src={value.url} alt="" />}
			{value.id && <p className="puck-media-selected">{value.url.split("/").pop() || value.id}</p>}
			<Button type="button" disabled={readOnly || uploading} onClick={() => setOpen(!open)}>
				{buttonLabel ?? i18n._({ id: "puck.chooseImage", message: "Choose from media library" })}
			</Button>
			{value.id && (
				<Button
					type="button"
					disabled={readOnly || uploading}
					onClick={() => select({ id: "", url: "" })}
				>
					{i18n._({ id: "puck.media.remove", message: "Remove selection" })}
				</Button>
			)}
			{open && (
				<section aria-label={i18n._({ id: "puck.media.library", message: "Media library" })}>
					<label htmlFor={`${id}-search`}>
						{i18n._({ id: "puck.media.search", message: "Search media" })}
					</label>
					<Input
						id={`${id}-search`}
						value={search}
						maxLength={200}
						disabled={readOnly || uploading}
						onChange={(event) => setSearch(event.target.value)}
					/>
					<label htmlFor={`${id}-upload`}>
						{i18n._({ id: "puck.media.upload", message: "Upload media" })}
					</label>
					<input
						id={`${id}-upload`}
						type="file"
						accept={kind === "file" ? undefined : `${kind}/*`}
						disabled={readOnly || uploading}
						onChange={(event) => {
							const file = event.target.files?.[0];
							event.target.value = "";
							if (file) void send(file);
						}}
					/>
					{uploading && (
						<p role="status">{i18n._({ id: "puck.media.uploading", message: "Uploading…" })}</p>
					)}
					{busy && (
						<p role="status">{i18n._({ id: "puck.media.loading", message: "Loading media…" })}</p>
					)}
					<div className="puck-media-grid">
						{items.map((item) => (
							<Button
								type="button"
								key={item.id}
								title={item.filename}
								disabled={readOnly || busy || uploading}
								onClick={() => select(item)}
							>
								{item.mimeType.startsWith("image/") && <img src={item.url} alt="" loading="lazy" />}
								<span>{item.filename}</span>
							</Button>
						))}
					</div>
					{!busy && !items.length && !error && (
						<p>
							{i18n._({
								id: "puck.media.empty",
								message: "No matching media. Try another search or upload a file.",
							})}
						</p>
					)}
					{cursor && (
						<Button
							type="button"
							disabled={readOnly || busy || uploading}
							onClick={() => void load(search, cursor)}
						>
							{i18n._({ id: "puck.media.more", message: "More media" })}
						</Button>
					)}
					{error && (
						<Button
							type="button"
							disabled={busy || uploading || readOnly}
							onClick={() => void load(search)}
						>
							{i18n._({ id: "puck.media.retry", message: "Retry search" })}
						</Button>
					)}
				</section>
			)}
			{error && <p role="alert">{error}</p>}
			{notice && <p role="status">{notice}</p>}
		</div>
	);
}
