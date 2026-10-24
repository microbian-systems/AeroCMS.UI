import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Renderer } from "../src/components/Renderer.js";
import { emptyDocument, parseDocument, resolveImages } from "../src/core/document.js";
import { defaultImageDisplay } from "../src/core/media.js";
import { mediaDocument } from "./media-fixture.js";

describe("media document boundaries", () => {
	it("preserves legacy image data and markup without adding display properties", () => {
		const doc = emptyDocument();
		doc.data.content = [
			{
				type: "Image",
				props: { id: "old", image: { id: "photo", url: "/photo.png" }, alt: "Original" },
			},
		];
		expect(parseDocument(doc)).toEqual(doc);
		expect(renderToStaticMarkup(<Renderer document={doc} />)).toContain(
			'<img class="puck-image" src="/photo.png" alt="Original" loading="lazy"/>',
		);
	});
	it("resolves every nested media reference by ID, caching duplicate reads", async () => {
		const doc = mediaDocument();
		const get = vi.fn(async (id: string) => ({
			url: `/assets/${id}`,
			mimeType:
				id === "video"
					? "video/mp4"
					: id === "audio"
						? "audio/wav"
						: id === "download"
							? "application/pdf"
							: "image/png",
		}));
		const resolved = await resolveImages(doc, get);
		expect(get).toHaveBeenCalledTimes(4);
		expect(JSON.stringify(resolved)).not.toContain("untrusted.example");
		expect(JSON.stringify(doc)).toContain("untrusted.example");
		const html = renderToStaticMarkup(<Renderer document={resolved} />);
		expect(html).toContain("object-position:75% 25%");
		expect(html).toContain("aspect-ratio:16/9");
		expect(html).toContain("<figcaption>Image caption</figcaption>");
		expect(html).toContain('poster="/assets/image"');
		expect(html).toContain('<audio src="/assets/audio" controls="" preload="metadata"');
		expect(html).toContain('href="/assets/download" download=""');
		expect(html).not.toContain("autoplay");
	});
	it.each(["image", "video", "audio"])("rejects an incompatible %s asset", async (kind) => {
		await expect(
			resolveImages(mediaDocument(), async (id) => ({
				url: "/asset",
				mimeType:
					id === kind
						? "text/plain"
						: id === "video"
							? "video/mp4"
							: id === "audio"
								? "audio/wav"
								: "image/png",
			})),
		).rejects.toThrow(/media type|not an image/);
	});
	it("rejects missing gallery items and unsafe resolved URLs", async () => {
		await expect(resolveImages(mediaDocument(), async () => null)).rejects.toThrow(/missing/);
		await expect(
			resolveImages(mediaDocument(), async () => ({
				url: "javascript:alert(1)",
				mimeType: "image/png",
			})),
		).rejects.toThrow(/protocol/);
	});
	it("bounds gallery length, crop values and extra properties", () => {
		const doc = mediaDocument();
		const image = doc.data.content[0];
		if (image.type !== "Image") throw new Error("fixture");
		image.props.display = { ...defaultImageDisplay, focalX: 101 };
		expect(() => parseDocument(doc)).toThrow(/0–100/);
		image.props.display = { ...defaultImageDisplay };
		const gallery = doc.data.content[1];
		if (gallery.type !== "Gallery") throw new Error("fixture");
		gallery.props.images = Array.from({ length: 51 }, () => ({
			image: { id: "image", url: "/file" },
			alt: "",
		}));
		expect(() => parseDocument(doc)).toThrow(/50 images/);
		Object.assign(gallery.props, {
			images: [{ image: { id: "image", url: "/file" }, alt: "", onclick: "evil" }],
		});
		expect(() => parseDocument(doc)).toThrow(/Unknown gallery/);
	});
	it("clears forged URLs on empty optional media and keeps captions escaped", async () => {
		const doc = mediaDocument();
		const video = doc.data.content[2];
		if (video.type !== "Video") throw new Error("fixture");
		video.props.poster = { id: "", url: "https://untrusted.example/poster" };
		video.props.caption = "<script>evil</script>";
		const resolved = await resolveImages(doc, async (id) => ({
			url: `/assets/${id}`,
			mimeType: id === "video" ? "video/mp4" : id === "audio" ? "audio/wav" : "image/png",
		}));
		const html = renderToStaticMarkup(<Renderer document={resolved} />);
		expect(html).not.toContain("poster=");
		expect(html).toContain("&lt;script&gt;evil&lt;/script&gt;");
	});
});
