/** Enhance server-rendered sections without loading React or Puck on the public page. */
export function enhanceTabs(root: HTMLElement): () => void {
	const list = root.querySelector<HTMLElement>(":scope > .puck-tab-list");
	const tabs = [...(list?.querySelectorAll<HTMLAnchorElement>(":scope > a") ?? [])];
	const panels = [...root.querySelectorAll<HTMLElement>(":scope > .puck-tab-panel")];
	if (!list || !tabs.length || tabs.length !== panels.length) return () => {};
	list.setAttribute("role", "tablist");
	function select(index: number, focus = false) {
		tabs.forEach((tab, i) => {
			const panel = panels[i];
			if (!panel) return;
			tab.setAttribute("role", "tab");
			tab.setAttribute("aria-controls", panel.id);
			tab.setAttribute("aria-selected", String(i === index));
			tab.tabIndex = i === index ? 0 : -1;
			panel.setAttribute("role", "tabpanel");
			panel.setAttribute("aria-labelledby", tab.id);
			panel.tabIndex = 0;
			panel.hidden = i !== index;
		});
		if (focus) tabs[index]?.focus();
	}
	function click(event: MouseEvent) {
		const index = tabs.findIndex((tab) => tab.contains(event.target as Node));
		if (index < 0) return;
		event.preventDefault();
		select(index);
	}
	function keydown(event: KeyboardEvent) {
		const index = tabs.findIndex((tab) => tab === event.target);
		if (index < 0) return;
		const rtl = root.ownerDocument.defaultView?.getComputedStyle(root).direction === "rtl";
		const next =
			event.key === "Home"
				? 0
				: event.key === "End"
					? tabs.length - 1
					: event.key === "ArrowRight"
						? (index + (rtl ? -1 : 1) + tabs.length) % tabs.length
						: event.key === "ArrowLeft"
							? (index + (rtl ? 1 : -1) + tabs.length) % tabs.length
							: event.key === " " || event.key === "Enter"
								? index
								: -1;
		if (next < 0) return;
		event.preventDefault();
		select(next, true);
	}
	select(0);
	list.addEventListener("click", click);
	list.addEventListener("keydown", keydown);
	return () => {
		list.removeEventListener("click", click);
		list.removeEventListener("keydown", keydown);
	};
}
