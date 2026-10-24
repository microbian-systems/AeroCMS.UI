import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { useState } from "react";

import { Editor } from "../src/admin/Editor.js";
import { Renderer } from "../src/components/Renderer.js";
import { parseDocument } from "../src/core/document.js";
import { nativeDocument, nativeExtensions } from "./native-extension-fixture.js";

const i18n = setupI18n({ locale: "en", messages: { en: {} } });
export default function NativeHarness() {
	const [document, setDocument] = useState(nativeDocument);
	const [saved, setSaved] = useState(nativeDocument);
	const [readOnly, setReadOnly] = useState(false);
	const [rtl, setRtl] = useState(false);
	const [generation, setGeneration] = useState(0);
	return (
		<I18nProvider i18n={i18n}>
			<section className="puck-admin" dir={rtl ? "rtl" : "ltr"}>
				<h1>Native extension verification</h1>
				<div className="puck-toolbar">
					<button onClick={() => setRtl(!rtl)}>{rtl ? "Switch to LTR" : "Switch to RTL"}</button>
					<button onClick={() => setReadOnly(!readOnly)}>
						{readOnly ? "Enable editing" : "Lock editor"}
					</button>
					<button
						onClick={() => {
							setDocument(saved);
							setGeneration((n) => n + 1);
						}}
					>
						Reload fixture
					</button>
				</div>
				<Editor
					key={generation}
					document={document}
					extensions={nativeExtensions}
					readOnly={readOnly}
					onChange={setDocument}
					actions={{
						title: "Extension fixture",
						busy: false,
						canPublish: false,
						save: async (value) => {
							const next = parseDocument(value, "page", nativeExtensions);
							setSaved(next);
							setDocument(next);
						},
						publish: async () => {},
					}}
				/>
				<output data-testid="saved-document">{JSON.stringify(saved)}</output>
				<section aria-label="Validated public rendering">
					<Renderer document={saved} extensions={nativeExtensions} />
				</section>
			</section>
		</I18nProvider>
	);
}
