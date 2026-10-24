import { Button, LinkButton } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";
import { apiFetch, isRecord, parseApiResponse } from "emdash/plugin-utils";
import { useState } from "react";

export interface FieldEntryContext {
	collection: string;
	id: string;
}

export function EntryPreview({ entry }: { entry: FieldEntryContext }) {
	const { i18n } = useLingui();
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");
	const [link, setLink] = useState("");
	async function preview() {
		setPending(true);
		setError("");
		setLink("");
		try {
			const response = await apiFetch(
				`/_emdash/api/content/${encodeURIComponent(entry.collection)}/${encodeURIComponent(entry.id)}/preview-url`,
				{ method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
			);
			if (!response.ok) {
				const body: unknown = await response.json().catch(() => null);
				if (isRecord(body) && isRecord(body.error) && typeof body.error.message === "string")
					throw new Error(body.error.message);
				throw new Error(
					i18n._({
						id: "puck.field.previewFailed",
						message: "Could not prepare the entry preview. Check your access and try again.",
					}),
				);
			}
			const result = await parseApiResponse<{ url: string }>(response);
			const url = new URL(result.url, window.location.origin);
			if (url.origin !== window.location.origin || !url.searchParams.has("_preview"))
				throw new Error(
					i18n._({
						id: "puck.field.previewInvalid",
						message: "The server returned an invalid entry preview URL.",
					}),
				);
			setLink(url.href);
			window.open(url.href, "_blank", "noopener,noreferrer");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : String(cause));
		} finally {
			setPending(false);
		}
	}
	return (
		<div className="puck-entry-preview">
			<Button type="button" disabled={pending} onClick={() => void preview()}>
				{i18n._({ id: "puck.field.previewSaved", message: "Preview saved entry" })}
			</Button>
			<p>
				{i18n._({
					id: "puck.field.previewHelp",
					message:
						"Apply changes and wait for EmDash to save before previewing. Opens the saved entry in its site template in a new tab.",
				})}
			</p>
			{link && (
				<LinkButton href={link} external>
					{i18n._({ id: "puck.field.previewOpen", message: "Open saved preview" })}
				</LinkButton>
			)}
			{error && <p role="alert">{error}</p>}
		</div>
	);
}
