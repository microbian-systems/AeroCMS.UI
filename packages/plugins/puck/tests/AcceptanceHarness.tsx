import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { Puck, usePuck } from "@puckeditor/core";
import { useMemo, useState, type ReactNode } from "react";

import { Editor } from "../src/admin/Editor.js";
import { VisualField } from "../src/admin/VisualField.js";
import { componentConfig } from "../src/components/config.js";
import { Renderer } from "../src/components/Renderer.js";
import { parseDocument, type VisualDocument } from "../src/core/document.js";
import { createPuckExtensions } from "../src/core/extensions.js";
import { acceptanceDocument } from "./acceptance-fixture.js";

function HistoryProbe({ children }: { children: ReactNode }) {
	const { history } = usePuck();
	return (
		<>
			{children}
			<output data-testid="recorded-data">
				{JSON.stringify(history.histories[history.index]?.state.data)}
			</output>
		</>
	);
}
const acceptanceExtensions = createPuckExtensions([], {
	plugins: [{ overrides: { puck: HistoryProbe } }],
});

export default function AcceptanceHarness() {
	const [i18n] = useState(() => setupI18n({ locale: "en", messages: { en: {} } }));
	const [document, setDocument] = useState(acceptanceDocument);
	const [saved, setSaved] = useState(acceptanceDocument);
	const [mode, setMode] = useState("integrated");
	const [generation, setGeneration] = useState(0);
	const [locale, setLocale] = useState("en");
	const [error, setError] = useState("");
	const [failSave, setFailSave] = useState(false);
	const config = useMemo(() => componentConfig("page"), []);
	const save = (value: VisualDocument) => {
		if (failSave) {
			setError("Parent save failed; edits are retained.");
			return;
		}
		const next = parseDocument(value, "page");
		setSaved(next);
		setError("");
	};
	return (
		<I18nProvider i18n={i18n}>
			<section className="puck-admin" dir={locale === "ar" ? "rtl" : "ltr"}>
				<h1>Native acceptance verification</h1>
				<div className="puck-toolbar">
					<label>
						Editor mode
						<select aria-label="Editor mode" value={mode} onChange={(e) => setMode(e.target.value)}>
							<option value="integrated">EmDash editor</option>
							<option value="native">Native Puck control</option>
							<option value="field">Parent field</option>
						</select>
					</label>
					<button
						onClick={() => {
							setDocument(saved);
							setGeneration((n) => n + 1);
						}}
					>
						Reload saved fixture
					</button>
					<button
						onClick={() => {
							setDocument(acceptanceDocument());
							setSaved(acceptanceDocument());
							setGeneration((n) => n + 1);
						}}
					>
						Reset fixture
					</button>
					<button
						onClick={() => {
							i18n.loadAndActivate({
								locale: "ar",
								messages: {
									"puck.header-undo": "تراجع",
									"puck.header-redo": "إعادة",
									"puck.label-page": "الصفحة",
									"puck.mobile": "جوال",
									"puck.viewport-switch": "عرض {label}",
									"puck.theme.title": "سمة الصفحة",
									"puck.heading": "عنوان",
								},
							});
							setLocale("ar");
						}}
					>
						Activate Arabic labels
					</button>
				</div>
				{mode === "integrated" ? (
					<Editor
						extensions={acceptanceExtensions}
						key={generation}
						document={document}
						onChange={setDocument}
						actions={{
							title: "Acceptance fixture",
							busy: false,
							canPublish: false,
							save: async (value) => save(value),
							publish: async () => {},
						}}
					/>
				) : mode === "native" ? (
					<Puck
						key={generation}
						config={config}
						data={document.data}
						onChange={(data) => setDocument({ ...document, data })}
						onPublish={() => save(document)}
						height="65vh"
					/>
				) : (
					<div>
						<VisualField
							extensions={acceptanceExtensions}
							key={generation}
							label="Acceptance field"
							id="acceptance-field"
							componentSet="page"
							value={document}
							onChange={(value) => setDocument(value as VisualDocument)}
						/>
						<label>
							<input
								type="checkbox"
								checked={failSave}
								onChange={(e) => setFailSave(e.target.checked)}
							/>
							Fail parent save
						</label>
						<button onClick={() => save(document)}>Save parent entry</button>
						{error && <p role="alert">{error}</p>}
					</div>
				)}
				<output data-testid="current-document">{JSON.stringify(document)}</output>
				<output data-testid="saved-document">{JSON.stringify(saved)}</output>
				<section aria-label="Validated public rendering">
					<Renderer document={saved} />
				</section>
			</section>
		</I18nProvider>
	);
}
