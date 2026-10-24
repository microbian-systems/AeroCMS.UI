import { Render } from "@puckeditor/core";
import { useContext } from "react";

import { parseDocument } from "../core/document.js";
import { NO_EXTENSIONS, type PuckExtensions } from "../core/extensions.js";
import { componentConfig } from "./config.js";
import { SiteRuntime, type SiteRuntimeData } from "./SiteRuntime.js";

export function Renderer({
	document,
	runtime,
	extensions = NO_EXTENSIONS,
}: {
	document: unknown;
	runtime?: SiteRuntimeData;
	extensions?: PuckExtensions;
}) {
	const parsed = parseDocument(document, undefined, extensions);
	const inheritedRuntime = useContext(SiteRuntime);
	return (
		<SiteRuntime.Provider value={runtime ?? inheritedRuntime}>
			<Render
				config={componentConfig(parsed.componentSet, parsed.theme, extensions)}
				data={parsed.data}
				metadata={extensions.metadata}
			/>
		</SiteRuntime.Provider>
	);
}
