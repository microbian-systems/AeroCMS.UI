import { Button } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";

import { exportDraft, type RecoveryEntry } from "./recovery.js";

export function RecoveryPanel({
	entries,
	disabled,
	restore,
	discard,
}: {
	entries: RecoveryEntry[];
	disabled: boolean;
	restore: (entry: RecoveryEntry) => Promise<void>;
	discard: (key: string) => void;
}) {
	const { i18n } = useLingui();
	if (!entries.length) return null;
	return (
		<aside
			className="puck-recovery"
			aria-label={i18n._({ id: "puck.recovery.title", message: "Recoverable drafts" })}
		>
			<h2>{i18n._({ id: "puck.recovery.title", message: "Recoverable drafts" })}</h2>
			<p>
				{i18n._({
					id: "puck.recovery.explanation",
					message:
						"These edits are stored in this browser for your account. Restore to review them, or export a copy. They have not been published.",
				})}
			</p>
			<ul>
				{entries.map((entry) => (
					<li key={entry.key}>
						<strong>
							{entry.value.draft.title ||
								i18n._({ id: "puck.recovery.untitled", message: "Untitled page" })}
						</strong>{" "}
						<time dateTime={entry.value.savedAt}>
							{new Date(entry.value.savedAt).toLocaleString(i18n.locale)}
						</time>
						<div className="puck-toolbar">
							<Button disabled={disabled} onClick={() => void restore(entry)}>
								{i18n._({ id: "puck.recovery.restore", message: "Restore draft" })}
							</Button>
							<Button onClick={() => exportDraft(entry.value, entry.value.slug)}>
								{i18n._({ id: "puck.recovery.export", message: "Export draft" })}
							</Button>
							<Button
								disabled={disabled}
								onClick={() => {
									if (
										window.confirm(
											i18n._({
												id: "puck.recovery.discardConfirm",
												message: "Discard this browser recovery copy? This cannot be undone.",
											}),
										)
									)
										discard(entry.key);
								}}
							>
								{i18n._({ id: "puck.recovery.discard", message: "Discard recovery copy" })}
							</Button>
						</div>
					</li>
				))}
			</ul>
		</aside>
	);
}
