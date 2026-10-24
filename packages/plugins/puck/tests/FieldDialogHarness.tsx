import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { useEffect, useState } from "react";

import { VisualField } from "../src/admin/VisualField.js";
import { emptyDocument } from "../src/core/document.js";
import { defaultFieldProfile } from "../src/core/field-profile.js";

function fieldDocument(text = "Original field") {
	const value = emptyDocument("fragment");
	value.data.content = [{ type: "Heading", props: { id: "heading", text, level: "h2" } }];
	return value;
}

export default function FieldDialogHarness() {
	const [value, setValue] = useState(fieldDocument);
	const [readOnly, setReadOnly] = useState(false);
	const [restricted, setRestricted] = useState(false);
	const [emissions, setEmissions] = useState(0);
	const [i18n] = useState(() => {
		const arabic = new URLSearchParams(location.search).has("rtl");
		return setupI18n({
			locale: arabic ? "ar" : "en",
			messages: arabic
				? {
						ar: {
							"puck.transfer.import": "استيراد JSON",
							"puck.transfer.export": "تصدير JSON",
							"puck.transfer.preview": "معاينة الاستيراد",
							"puck.field.cancel": "إلغاء",
							"puck.field.apply": "تطبيق التغييرات",
							"puck.field.previewSaved": "معاينة الإدخال المحفوظ",
							"puck.field.previewHelp": "طبّق التغييرات وانتظر حفظها قبل المعاينة.",
							"puck.bindings.title": "ربط حقول الإدخال",
							"puck.bindings.authored": "استخدام القيمة المكتوبة",
							"puck.bindings.help": "اختر حقل الإدخال. تُستخدم القيمة المكتوبة عند غياب القيمة.",
						},
					}
				: { en: {} },
		});
	});
	useEffect(() => {
		window.document.documentElement.dir = i18n.locale === "ar" ? "rtl" : "ltr";
		window.document.documentElement.lang = i18n.locale;
		function update(event: Event) {
			const action = (event as CustomEvent<string>).detail;
			if (action === "value") setValue(fieldDocument("New external field"));
			if (action === "options") setRestricted(true);
			if (action === "lock") setReadOnly(true);
		}
		window.addEventListener("field-fixture-update", update);
		return () => window.removeEventListener("field-fixture-update", update);
	}, [i18n]);
	return (
		<I18nProvider i18n={i18n}>
			<h1>Field dialog verification</h1>
			<button onClick={() => setRestricted(true)}>Restrict blocks</button>
			<VisualField
				id="field"
				entryContext={{ collection: "posts", id: "fixture" }}
				entryFields={
					new URLSearchParams(location.search).has("bindings")
						? [{ name: "title", label: "Entry title", kind: "string", value: "Bound entry title" }]
						: undefined
				}
				label="Visual"
				value={value}
				readOnly={readOnly}
				options={
					restricted
						? { puckProfile: { ...defaultFieldProfile("fragment"), allowedBlocks: ["Text"] } }
						: undefined
				}
				onChange={(next) => {
					setValue(next as ReturnType<typeof fieldDocument>);
					setEmissions((count) => count + 1);
				}}
			/>
			<output data-testid="field-value">{JSON.stringify(value)}</output>
			<output data-testid="field-emissions">{emissions}</output>
		</I18nProvider>
	);
}
