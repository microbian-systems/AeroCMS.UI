import { useEffect, useId, useRef, type ReactNode } from "react";

import { enhanceTabs } from "./tabs.js";

export function TabSections({
	label,
	items,
}: {
	label: string;
	items: { title: string; body: ReactNode }[];
}) {
	const id = useId();
	const root = useRef<HTMLDivElement>(null);
	useEffect(() => (root.current ? enhanceTabs(root.current) : undefined), [items]);
	return (
		<div ref={root} className="puck-tabs">
			<div className="puck-tab-list" aria-label={label}>
				{items.map((item, index) => (
					<a key={index} id={`${id}-tab-${index}`} href={`#${id}-panel-${index}`}>
						{item.title || String(index + 1)}
					</a>
				))}
			</div>
			{items.map((item, index) => (
				<section
					className="puck-tab-panel puck-rich-text"
					key={index}
					id={`${id}-panel-${index}`}
					aria-label={item.title || String(index + 1)}
				>
					{item.body}
				</section>
			))}
		</div>
	);
}
