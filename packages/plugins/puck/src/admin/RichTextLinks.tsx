import { Button, Input } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";
import { RichTextMenu, type RichtextField } from "@puckeditor/core";
import { useRef, useState } from "react";

import { safeUrl } from "../core/validation.js";

type MenuProps = Parameters<NonNullable<RichtextField["renderMenu"]>>[0];
export function RichTextLinks({
	editor,
	readOnly,
	children,
	inline = false,
}: MenuProps & { inline?: boolean }) {
	const { i18n } = useLingui();
	const [editing, setEditing] = useState(false);
	const [url, setUrl] = useState("");
	const [error, setError] = useState(false);
	const selection = useRef<{ from: number; to: number } | null>(null);
	function apply() {
		try {
			const href = safeUrl(url.trim(), true);
			if (!href) throw new Error("Empty link");
			if (!editor || !selection.current) return;
			// Puck records edits only while this rich-text field owns focus.
			// Tiptap's chained focus is deferred, so focus before changing the link.
			editor.view.focus();
			editor
				.chain()
				.setTextSelection(selection.current)
				.extendMarkRange("link")
				.setLink({ href, target: null, rel: null })
				.run();
			setEditing(false);
			setError(false);
		} catch {
			setError(true);
		}
	}
	return (
		<div
			className={`puck-richtext-menu${inline ? " puck-richtext-menu-inline" : ""}`}
			onClickCapture={(event) => {
				// Native commands defer focus until after their transaction. Re-enter
				// the field first so Puck records toolbar edits after Save/other controls.
				if (
					!readOnly &&
					event.currentTarget.contains(event.target as Node) &&
					(event.target as Element).closest("button")
				)
					editor?.view.focus();
			}}
			onClick={(event) => event.stopPropagation()}
		>
			<RichTextMenu>
				{children}
				{inline && (
					<RichTextMenu.Group>
						<RichTextMenu.HeadingSelect />
						<RichTextMenu.ListSelect />
						<RichTextMenu.AlignSelect />
					</RichTextMenu.Group>
				)}
				<RichTextMenu.Group>
					<RichTextMenu.Strikethrough />
					<RichTextMenu.InlineCode />
					<RichTextMenu.CodeBlock />
					<RichTextMenu.Blockquote />
					<RichTextMenu.HorizontalRule />
				</RichTextMenu.Group>
				<div className="puck-richtext-links">
					<Button
						type="button"
						disabled={readOnly || !editor}
						onClick={() => {
							if (editor) {
								const { from, to } = editor.state.selection;
								selection.current = { from, to };
							}
							setUrl(String(editor?.getAttributes("link").href ?? ""));
							setError(false);
							setEditing(true);
						}}
					>
						{i18n._({ id: "puck.richtext.editLink", message: "Add or edit link" })}
					</Button>
					<Button
						type="button"
						disabled={readOnly || !editor}
						onClick={() => {
							editor?.view.focus();
							editor?.chain().extendMarkRange("link").unsetLink().run();
							setEditing(false);
						}}
					>
						{i18n._({ id: "puck.richtext.removeLink", message: "Remove link" })}
					</Button>
				</div>
				{editing && (
					<div className="puck-richtext-links-form">
						<p>
							{i18n._({
								id: "puck.richtext.linkHelp",
								message: "Select text or place the cursor in a link, then enter its destination.",
							})}
						</p>
						<Input
							label={i18n._({ id: "puck.richtext.url", message: "Link destination" })}
							value={url}
							disabled={readOnly}
							onChange={(event) => setUrl(event.target.value)}
						/>
						{error && (
							<p role="alert">
								{i18n._({
									id: "puck.richtext.invalidLink",
									message: "Enter an http, https or mailto link, a local path, or an anchor.",
								})}
							</p>
						)}
						<Button type="button" disabled={readOnly || !editor} onClick={apply}>
							{i18n._({ id: "puck.richtext.applyLink", message: "Apply link" })}
						</Button>
						<Button type="button" onClick={() => setEditing(false)}>
							{i18n._({ id: "puck.cancel", message: "Cancel" })}
						</Button>
					</div>
				)}
			</RichTextMenu>
		</div>
	);
}
