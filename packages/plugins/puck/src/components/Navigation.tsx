import type { MenuItem } from "emdash";
import { useContext, useEffect, useRef, useId } from "react";

import type { Blocks } from "../core/registry.js";
import { safeUrl } from "../core/validation.js";
import { enhanceNavigation } from "./navigation-behavior.js";
import { SiteRuntime } from "./SiteRuntime.js";
const PHONE_LINK = /^tel:[+0-9().;-]+$/i;
function Items({ items, depth = 0 }: { items: MenuItem[]; depth?: number }) {
	if (depth > 8) return null;
	return (
		<ul>
			{items.slice(0, 200).map((item) => {
				let url = "";
				try {
					url = PHONE_LINK.test(item.url) ? item.url : safeUrl(item.url, true);
				} catch {
					/* Invalid provider URLs render as text. */
				}
				return (
					<li key={item.id}>
						{url ? (
							<a
								href={url}
								target={item.target === "_blank" ? "_blank" : undefined}
								rel={item.target === "_blank" ? "noopener noreferrer" : undefined}
								title={item.titleAttr}
							>
								{item.label}
							</a>
						) : (
							<span>{item.label}</span>
						)}
						{item.children.length > 0 && <Items items={item.children} depth={depth + 1} />}
					</li>
				);
			})}
		</ul>
	);
}
export function Navigation({
	menu,
	label,
	mobileLabel,
	layout,
	editing,
}: Blocks["Navigation"] & { editing?: boolean }) {
	const data = useContext(SiteRuntime).menus?.[menu];
	const ref = useRef<HTMLElement>(null);
	const id = useId();
	useEffect(() => (ref.current ? enhanceNavigation(ref.current) : undefined), [data, layout]);
	if (!data?.items.length) return editing ? <span>{menu || label}</span> : null;
	return (
		<nav
			ref={ref}
			className="puck-navigation"
			data-layout={layout}
			aria-label={label || data?.label || menu}
		>
			<button type="button" className="puck-navigation-toggle" aria-controls={id} hidden>
				{mobileLabel}
			</button>
			<div id={id} className="puck-navigation-links">
				{data && <Items items={data.items} />}
			</div>
		</nav>
	);
}
