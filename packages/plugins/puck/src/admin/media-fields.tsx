import type { I18n } from "@lingui/core";
import { AutoField, type Config, type Field } from "@puckeditor/core";

import {
	defaultImageDisplay,
	emptyMedia,
	type MediaKind,
	type MediaReference,
} from "../core/media.js";
import type { Blocks } from "../core/registry.js";
import { MediaPicker } from "./MediaPicker.js";
import { ReadOnlyField } from "./ReadOnlyField.js";

const picker = (kind: MediaKind, label: string): Field<MediaReference> => ({
	type: "custom",
	label,
	render: ({ value, onChange, readOnly }) => (
		<ReadOnlyField readOnly={readOnly}>
			<MediaPicker
				value={value ?? emptyMedia()}
				kind={kind}
				readOnly={readOnly}
				onChange={(next) => {
					if (!readOnly) onChange(next);
				}}
			/>
		</ReadOnlyField>
	),
});
export function configureMediaFields(config: Config<Blocks>, i18n: I18n) {
	const display: Field<Blocks["Image"]["display"]> = {
		type: "custom",
		label: i18n._({ id: "puck.media.display", message: "Image display" }),
		render: ({ value, onChange, readOnly, id }) => (
			<AutoField
				id={id}
				readOnly={readOnly}
				value={value ?? defaultImageDisplay}
				onChange={(next) => {
					if (!readOnly) onChange(next);
				}}
				field={{
					type: "object",
					objectFields: {
						fit: {
							type: "select",
							label: i18n._({ id: "puck.media.fit", message: "Image fit" }),
							options: [
								{
									label: i18n._({ id: "puck.media.cover", message: "Cover (crop)" }),
									value: "cover",
								},
								{
									label: i18n._({ id: "puck.media.contain", message: "Contain (whole image)" }),
									value: "contain",
								},
							],
						},
						aspectRatio: {
							type: "select",
							label: i18n._({ id: "puck.media.ratio", message: "Aspect ratio" }),
							options: [
								{ label: i18n._({ id: "puck.media.natural", message: "Natural" }), value: "auto" },
								...["1/1", "4/3", "3/2", "16/9", "9/16"].map((ratio) => ({
									label: ratio.replace("/", ":"),
									value: ratio,
								})),
							],
						},
						focalX: {
							type: "number",
							label: i18n._({ id: "puck.media.focalX", message: "Focal point horizontal (%)" }),
							min: 0,
							max: 100,
						},
						focalY: {
							type: "number",
							label: i18n._({ id: "puck.media.focalY", message: "Focal point vertical (%)" }),
							min: 0,
							max: 100,
						},
					},
				}}
			/>
		),
	};
	config.components.Image.fields!.image = picker(
		"image",
		i18n._({ id: "puck.image", message: "Image" }),
	);
	config.components.Image.fields!.display = display;
	config.components.Card.fields!.image = picker(
		"image",
		i18n._({ id: "puck.image", message: "Image" }),
	);
	config.components.Card.fields!.display = display;
	config.components.Hero.fields!.image = {
		type: "custom",
		label: i18n._({ id: "puck.image", message: "Image" }),
		render: ({ value, onChange, readOnly }) => (
			<ReadOnlyField readOnly={readOnly}>
				<MediaPicker
					value={value ?? emptyMedia()}
					onChange={(next) => {
						if (!readOnly) onChange(next);
					}}
					readOnly={readOnly}
				/>
			</ReadOnlyField>
		),
	};
	config.components.Hero.fields!.display = display;
	config.components.Gallery.fields!.images = {
		type: "array",
		label: i18n._({ id: "puck.media.images", message: "Gallery images" }),
		max: 50,
		getItemSummary: (item) =>
			item.alt || item.caption || i18n._({ id: "puck.image", message: "Image" }),
		defaultItemProps: {
			image: emptyMedia(),
			alt: "",
			caption: "",
			display: { ...defaultImageDisplay, aspectRatio: "4/3" },
		},
		arrayFields: {
			image: picker("image", i18n._({ id: "puck.image", message: "Image" })),
			alt: { type: "text", label: i18n._({ id: "puck.alt", message: "Alternative text" }) },
			caption: { type: "textarea", label: i18n._({ id: "puck.code.caption", message: "Caption" }) },
			display,
		},
	};
	config.components.Video.fields!.media = picker(
		"video",
		i18n._({ id: "puck.media.videoFile", message: "Video file" }),
	);
	config.components.Video.fields!.poster = picker(
		"image",
		i18n._({ id: "puck.media.poster", message: "Poster image" }),
	);
	config.components.Audio.fields!.media = picker(
		"audio",
		i18n._({ id: "puck.media.audioFile", message: "Audio file" }),
	);
	config.components.Download.fields!.media = picker(
		"file",
		i18n._({ id: "puck.media.downloadFile", message: "Download file" }),
	);
	config.components.Download.defaultProps!.label = i18n._({
		id: "puck.media.downloadFile",
		message: "Download file",
	});
	const toggle = (label: string): Field<"off" | "on"> => ({
		type: "select",
		label,
		options: [
			{ label: i18n._({ id: "puck.media.off", message: "Off" }), value: "off" },
			{ label: i18n._({ id: "puck.media.on", message: "On" }), value: "on" },
		],
	});
	config.components.Video.fields!.loop = toggle(
		i18n._({ id: "puck.media.loop", message: "Loop playback" }),
	);
	config.components.Audio.fields!.loop = toggle(
		i18n._({ id: "puck.media.loop", message: "Loop playback" }),
	);
	config.components.Video.fields!.muted = toggle(
		i18n._({ id: "puck.media.muted", message: "Start muted" }),
	);
	config.components.Gallery.fields!.gap.label = i18n._({
		id: "puck.media.gap",
		message: "Image gap (px)",
	});
}
