import type { Fields } from "@puckeditor/core";
import type { CSSProperties } from "react";

import { DocumentValidationError } from "./errors.js";
import { record, safeUrl, string } from "./validation.js";

export type MediaKind = "image" | "video" | "audio" | "file";
export interface MediaReference {
	id: string;
	url: string;
}
export const emptyMedia = (): MediaReference => ({ id: "", url: "" });
export function mediaReference(value: unknown): MediaReference {
	const p = record(value);
	if (Object.keys(p).some((key) => key !== "id" && key !== "url"))
		throw new DocumentValidationError("Unknown media reference property");
	return { id: string(p.id, 200), url: safeUrl(p.url) };
}
export function mediaChoice<T extends string>(value: unknown, options: readonly T[]): T {
	if (typeof value !== "string" || !options.includes(value as T))
		throw new DocumentValidationError("Invalid media option");
	return value as T;
}
export function mediaNumber(value: unknown, min: number, max: number): number {
	if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
		throw new DocumentValidationError(`Media value must be ${min}–${max}`);
	return value;
}
export function matchesMedia(kind: MediaKind, mimeType: string): boolean {
	return kind === "file" || mimeType.startsWith(`${kind}/`);
}
export const referenceField: Fields<{ media: MediaReference }>["media"] = {
	type: "object",
	objectFields: { id: { type: "text" }, url: { type: "text" } },
};
export interface ImageDisplay {
	fit: "cover" | "contain";
	aspectRatio: "auto" | "1/1" | "4/3" | "3/2" | "16/9" | "9/16";
	focalX: number;
	focalY: number;
}
export const defaultImageDisplay: ImageDisplay = {
	fit: "cover",
	aspectRatio: "auto",
	focalX: 50,
	focalY: 50,
};
export function imageDisplay(value: unknown): ImageDisplay {
	const p = record(value);
	if (Object.keys(p).some((key) => !Object.hasOwn(defaultImageDisplay, key)))
		throw new DocumentValidationError("Unknown image display property");
	return {
		fit: mediaChoice(p.fit, ["cover", "contain"]),
		aspectRatio: mediaChoice(p.aspectRatio, ["auto", "1/1", "4/3", "3/2", "16/9", "9/16"]),
		focalX: mediaNumber(p.focalX, 0, 100),
		focalY: mediaNumber(p.focalY, 0, 100),
	};
}
export function imageStyle(display?: ImageDisplay): CSSProperties {
	return display
		? {
				objectFit: display.fit,
				objectPosition: `${display.focalX}% ${display.focalY}%`,
				...(display.aspectRatio === "auto"
					? {}
					: { aspectRatio: display.aspectRatio, width: "100%", height: "auto" }),
			}
		: {};
}
export const imageDisplayField: Fields<{ display?: ImageDisplay }>["display"] = {
	type: "object",
	objectFields: {
		fit: {
			type: "select",
			options: [
				{ label: "Cover", value: "cover" },
				{ label: "Contain", value: "contain" },
			],
		},
		aspectRatio: {
			type: "select",
			options: ["auto", "1/1", "4/3", "3/2", "16/9", "9/16"].map((value) => ({
				label: value,
				value,
			})),
		},
		focalX: { type: "number", min: 0, max: 100 },
		focalY: { type: "number", min: 0, max: 100 },
	},
};
export function imageProps(p: Record<string, unknown>) {
	return {
		image: mediaReference(p.image),
		alt: string(p.alt, 1000),
		...(p.caption === undefined ? {} : { caption: string(p.caption, 2000) }),
		...(p.display === undefined ? {} : { display: imageDisplay(p.display) }),
	};
}
