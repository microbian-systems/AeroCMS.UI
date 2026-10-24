/** Progressive enhancement: all links remain reachable when JavaScript is unavailable. */
export function enhanceNavigation(root: HTMLElement) {
	const button = root.querySelector<HTMLButtonElement>(".puck-navigation-toggle");
	const links = root.querySelector<HTMLElement>(".puck-navigation-links");
	const view = root.ownerDocument.defaultView;
	if (!button || !links || !view || root.dataset.enhanced) return;
	root.dataset.enhanced = "true";
	const media = view.matchMedia("(max-width: 767px)");
	let open = false;
	function update() {
		button!.hidden = !media.matches;
		links!.hidden = media.matches && !open;
		button!.setAttribute("aria-expanded", String(!media.matches || open));
	}
	function toggle() {
		open = !open;
		update();
	}
	function escape(event: KeyboardEvent) {
		if (event.key === "Escape" && media.matches && open) {
			open = false;
			update();
			button!.focus();
			event.preventDefault();
		}
	}
	function resize() {
		if (links!.contains(root.ownerDocument.activeElement) && media.matches && !open)
			button!.focus();
		update();
	}
	button.addEventListener("click", toggle);
	root.addEventListener("keydown", escape);
	media.addEventListener("change", resize);
	update();
	return () => {
		button.removeEventListener("click", toggle);
		root.removeEventListener("keydown", escape);
		media.removeEventListener("change", resize);
		delete root.dataset.enhanced;
		button.hidden = true;
		links.hidden = false;
	};
}
