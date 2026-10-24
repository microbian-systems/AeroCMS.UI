import { useLingui } from "@lingui/react";

import { emptyPageSeo, type PageSeo } from "../core/seo.js";
import { MediaPicker } from "./MediaPicker.js";

export function PageSeoFields({
	value,
	onChange,
	disabled,
}: {
	value?: PageSeo;
	onChange: (value: PageSeo) => void;
	disabled: boolean;
}) {
	const { i18n } = useLingui();
	const seo = value ?? emptyPageSeo();
	return (
		<fieldset disabled={disabled} className="puck-public-info puck-routing">
			<legend>{i18n._({ id: "puck.seo.heading", message: "Search and sharing" })}</legend>
			<label>
				{i18n._({ id: "puck.seo.title", message: "SEO title" })}
				<input
					value={seo.title}
					maxLength={200}
					onChange={(e) => onChange({ ...seo, title: e.target.value })}
				/>
			</label>
			<p>
				{i18n._({
					id: "puck.seo.titleHelp",
					message:
						"Leave empty to use the page title. The SEO description above is also used when sharing.",
				})}
			</p>
			<label>
				{i18n._({ id: "puck.seo.canonical", message: "Canonical URL" })}
				<input
					value={seo.canonical}
					maxLength={2000}
					onChange={(e) => onChange({ ...seo, canonical: e.target.value })}
				/>
			</label>
			<p>
				{i18n._({
					id: "puck.seo.canonicalHelp",
					message:
						"Leave empty to follow the published page URL. An override identifies the preferred version; it does not change this page's route.",
				})}
			</p>
			<label>
				<input
					type="checkbox"
					checked={seo.noIndex}
					onChange={(e) => onChange({ ...seo, noIndex: e.target.checked })}
				/>{" "}
				{i18n._({
					id: "puck.seo.noIndex",
					message: "Exclude from search engines, sitemap and site search",
				})}
			</label>
			<p>
				{i18n._({
					id: "puck.seo.privacy",
					message:
						"This is a discovery preference, not access control. Published pages remain accessible by URL. Changes take effect only when published.",
				})}
			</p>
			<strong>{i18n._({ id: "puck.seo.image", message: "Social sharing image" })}</strong>
			<MediaPicker
				buttonLabel={i18n._({ id: "puck.seo.chooseImage", message: "Choose social sharing image" })}
				value={seo.image}
				readOnly={disabled}
				onChange={(image) => onChange({ ...seo, image })}
			/>
		</fieldset>
	);
}
