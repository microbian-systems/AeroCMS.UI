import { useGetPuck } from "@puckeditor/core";
import { useEffect, type RefObject } from "react";

// Puck 0.23 blocks deletion in every dialog, including our editor host, and
// allows it in interactive preview. Keep its permissions/history while adapting
// those two cases. All other shortcuts remain owned by Puck.
export function useEditorKeyboard(root: RefObject<HTMLDivElement | null>) {
	const getPuck = useGetPuck();
	useEffect(() => {
		const surface = root.current;
		if (!surface) return;
		const documents = new Set<Document>();
		const onKey = (event: KeyboardEvent) => {
			if (
				event.defaultPrevented ||
				event.isComposing ||
				event.ctrlKey ||
				event.metaKey ||
				event.altKey ||
				!["Delete", "Backspace"].includes(event.key)
			)
				return;
			const target = event.composedPath()[0] as Element | undefined;
			if (!target || target.nodeType !== 1) return;
			const frames = [...surface.querySelectorAll("iframe")];
			const inSurface =
				surface.contains(target) ||
				frames.some((frame) => frame.contentDocument === target.ownerDocument);
			if (!inSurface && target !== surface.ownerDocument.body) return;
			const puck = getPuck();
			if (puck.appState.ui.previewMode === "interactive") {
				// Preserve normal text/browser behavior, but do not let Puck remove a block.
				event.stopPropagation();
				return;
			}
			const host = surface.closest("dialog.puck-dialog");
			if (
				!inSurface ||
				!host ||
				target.closest(
					'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="searchbox"], [role="listbox"], [role="grid"]',
				)
			)
				return;
			const modalSelector =
				'dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"]';
			if (
				[surface.ownerDocument, target.ownerDocument].some((doc) =>
					[...doc.querySelectorAll(modalSelector)].some(
						(modal) => modal !== host && modal.getClientRects().length > 0,
					),
				)
			)
				return;
			const selection = puck.appState.ui.itemSelector;
			if (
				!selection?.zone ||
				!puck.selectedItem ||
				!puck.getPermissions({ item: puck.selectedItem }).delete
			)
				return;
			event.preventDefault();
			event.stopPropagation();
			puck.dispatch({ type: "remove", index: selection.index, zone: selection.zone });
		};
		const attach = () => {
			for (const doc of [
				surface.ownerDocument,
				...Array.from(surface.querySelectorAll("iframe"), (frame) => frame.contentDocument),
			]) {
				if (doc && !documents.has(doc)) {
					doc.addEventListener("keydown", onKey, true);
					documents.add(doc);
				}
			}
		};
		attach();
		surface.addEventListener("load", attach, true);
		const observer = new MutationObserver(attach);
		observer.observe(surface, { childList: true, subtree: true });
		return () => {
			observer.disconnect();
			surface.removeEventListener("load", attach, true);
			for (const doc of documents) doc.removeEventListener("keydown", onKey, true);
		};
	}, [root, getPuck]);
}
