import { useLingui } from "@lingui/react";
import { useContext } from "react";

import { queryKey, type ContentQuery } from "../core/content-query.js";
import { SiteRuntime } from "./SiteRuntime.js";

function EditorNotice({ unavailable }: { unavailable: boolean }) {
	const { i18n } = useLingui();
	return (
		<p role="status">
			{unavailable
				? i18n._({
						id: "puck.query.unavailable",
						message: "This source is unavailable. Choose a configured published-content source.",
					})
				: i18n._({
						id: "puck.query.choose",
						message: "Choose a published-content source. Results always use published entries.",
					})}
		</p>
	);
}
export function ContentList(
	props: ContentQuery & { title: string; emptyText: string; layout: string; editing?: boolean },
) {
	const result = useContext(SiteRuntime).queries?.[queryKey(props)];
	return (
		<section className={`puck-content-list puck-content-list-${props.layout}`}>
			{props.title && <h2>{props.title}</h2>}
			{props.editing && (!props.source || !result || result.unavailable) ? (
				<EditorNotice unavailable={!!props.source} />
			) : null}
			{result?.items.length ? (
				<ul>
					{result.items.map((item) => (
						<li key={item.id}>
							<h3>
								<a href={item.url}>{item.title}</a>
							</h3>
							{item.summary && <p>{item.summary}</p>}
						</li>
					))}
				</ul>
			) : props.emptyText ? (
				<p>{props.emptyText}</p>
			) : null}
		</section>
	);
}
