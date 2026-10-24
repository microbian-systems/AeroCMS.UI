import { Button, InputArea } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";
import { useState } from "react";

import { Renderer } from "../components/Renderer.js";
import type { VisualDocument } from "../core/document.js";
import type { PuckExtensions } from "../core/extensions.js";
import type { FieldProfile } from "../core/field-profile.js";
import { exportField, importField } from "../core/field-transfer.js";
import { SitePreview } from "./SitePreview.js";

export function FieldTransfer({
	document,
	profile,
	extensions,
	disabled,
	replace,
}: {
	document: VisualDocument;
	profile?: FieldProfile;
	extensions: PuckExtensions;
	disabled: boolean;
	replace: (document: VisualDocument) => void;
}) {
	const { i18n } = useLingui();
	const [open, setOpen] = useState(false);
	const [text, setText] = useState("");
	const [candidate, setCandidate] = useState<VisualDocument>();
	const [error, setError] = useState(false);
	function exportJson() {
		try {
			const json = exportField(document, profile, extensions);
			const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
			const link = window.document.createElement("a");
			link.href = url;
			link.download = "puck-field.json";
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			setError(false);
		} catch {
			setError(true);
		}
	}
	return (
		<section className="puck-field-transfer">
			<div className="puck-toolbar">
				<Button type="button" onClick={exportJson}>
					{i18n._({ id: "puck.transfer.export", message: "Export field JSON" })}
				</Button>
				<Button
					type="button"
					disabled={disabled}
					onClick={() => {
						setOpen(!open);
						setCandidate(undefined);
						setError(false);
					}}
				>
					{i18n._({ id: "puck.transfer.import", message: "Import field JSON" })}
				</Button>
			</div>
			{error && (
				<p role="alert">
					{i18n._({
						id: "puck.transfer.invalid",
						message:
							"Invalid field document. Check the JSON, document type, size, blocks and editing profile.",
					})}
				</p>
			)}
			{open && !disabled && (
				<div>
					<p>
						{i18n._({
							id: "puck.transfer.help",
							message:
								"Import replaces only this dialog's working copy. Preview it, choose Use imported document, then Apply changes to save it. Cancel leaves the entry unchanged. Media IDs and bindings must exist on the destination site.",
						})}
					</p>
					<InputArea
						aria-label={i18n._({ id: "puck.transfer.json", message: "Field JSON" })}
						value={text}
						rows={6}
						maxLength={1_001_000}
						onChange={(event) => {
							setText(event.target.value);
							setCandidate(undefined);
							setError(false);
						}}
					/>
					<Button
						type="button"
						onClick={() => {
							try {
								setCandidate(importField(text, document.componentSet, profile, extensions));
								setError(false);
							} catch {
								setCandidate(undefined);
								setError(true);
							}
						}}
					>
						{i18n._({ id: "puck.transfer.preview", message: "Preview import" })}
					</Button>
					{candidate && (
						<div>
							<div
								aria-label={i18n._({
									id: "puck.transfer.previewRegion",
									message: "Imported field preview",
								})}
								className="puck-transfer-preview"
							>
								<SitePreview document={candidate} extensions={extensions}>
									<Renderer document={candidate} extensions={extensions} />
								</SitePreview>
							</div>
							<Button
								type="button"
								onClick={() => {
									if (!disabled) {
										replace(candidate);
										setOpen(false);
										setCandidate(undefined);
										setText("");
									}
								}}
							>
								{i18n._({ id: "puck.transfer.use", message: "Use imported document" })}
							</Button>
						</div>
					)}
				</div>
			)}
		</section>
	);
}
