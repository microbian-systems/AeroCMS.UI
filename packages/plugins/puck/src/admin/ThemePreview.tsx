import { useLingui } from "@lingui/react";
import { useContext } from "react";

import { Renderer } from "../components/Renderer.js";
import { SiteRuntime } from "../components/SiteRuntime.js";
import { emptyDocument, type VisualDocument } from "../core/document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import { parseTheme, type PageTheme } from "../core/theme.js";
import { SitePreview } from "./SitePreview.js";
export function ThemePreview({
	theme,
	document,
	extensions = NO_EXTENSIONS,
}: {
	theme: PageTheme | null;
	document?: VisualDocument;
	extensions?: PuckExtensions;
}) {
	const { i18n } = useLingui();
	try {
		if (theme) parseTheme(theme);
	} catch {
		return (
			<p role="status">
				{i18n._({
					id: "puck.theme.invalidPreview",
					message: "Enter complete six-digit colors to update the preview.",
				})}
			</p>
		);
	}
	const sample = emptyDocument();
	if (theme) sample.theme = theme;
	sample.data.content = [
		{
			type: "Hero",
			props: {
				id: "theme-sample-hero",
				title: i18n._({ id: "puck.theme.sampleTitle", message: "Your site theme" }),
				text: i18n._({
					id: "puck.theme.sampleText",
					message: "Preview your typography, background and text colors.",
				}),
			},
		},
		{
			type: "Button",
			props: {
				id: "theme-sample-button",
				label: i18n._({ id: "puck.theme.sampleAction", message: "Example action" }),
				href: "#",
			},
		},
	];
	const value = document ?? sample;
	return (
		<SitePreview document={value} extensions={extensions}>
			<Preview document={value} theme={theme} extensions={extensions} />
		</SitePreview>
	);
}
function Preview({
	document,
	theme,
	extensions,
}: {
	document: VisualDocument;
	theme: PageTheme | null;
	extensions: PuckExtensions;
}) {
	const runtime = useContext(SiteRuntime);
	return <Renderer document={document} runtime={{ ...runtime, theme }} extensions={extensions} />;
}
