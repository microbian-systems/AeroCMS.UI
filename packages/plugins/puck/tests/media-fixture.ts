import { emptyDocument } from "../src/core/document.js";
import { defaultImageDisplay, type MediaReference } from "../src/core/media.js";

export function mediaDocument(
	refs?: Record<"image" | "video" | "audio" | "download", MediaReference>,
) {
	const ref = (kind: "image" | "video" | "audio" | "download") => ({
		...(refs?.[kind] ?? { id: kind, url: `https://untrusted.example/${kind}` }),
	});
	const doc = emptyDocument();
	doc.data.content = [
		{
			type: "Image",
			props: {
				id: "photo",
				image: ref("image"),
				alt: "Landscape",
				caption: "Image caption",
				display: { ...defaultImageDisplay, aspectRatio: "16/9", focalX: 75, focalY: 25 },
			},
		},
		{
			type: "Gallery",
			props: {
				id: "gallery",
				images: [
					{
						image: ref("image"),
						alt: "Gallery first",
						caption: "First caption",
						display: { ...defaultImageDisplay, aspectRatio: "4/3" },
					},
					{
						image: ref("image"),
						alt: "Gallery second",
						caption: "Second caption",
						display: { ...defaultImageDisplay, aspectRatio: "4/3" },
					},
				],
				columns: "3",
				gap: 16,
			},
		},
		{
			type: "Video",
			props: {
				id: "video-block",
				media: ref("video"),
				poster: ref("image"),
				caption: "Video caption",
				loop: "off",
				muted: "off",
			},
		},
		{
			type: "Audio",
			props: { id: "audio-block", media: ref("audio"), caption: "Audio caption", loop: "off" },
		},
		{
			type: "Download",
			props: { id: "download-block", media: ref("download"), label: "Download sample" },
		},
	];
	return doc;
}
