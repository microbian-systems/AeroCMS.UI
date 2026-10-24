import sanitizeHtml from "sanitize-html";

import { safeUrl, string } from "./validation.js";

const LIST_START = /^\d{1,5}$/;
const TEXT_ALIGNMENT = /^(left|center|right|justify)$/;
const ALIGNED_TAGS = ["p", "h1", "h2", "h3", "h4", "h5", "h6"];

/** Shared by save validation and rendering, including documents read from older storage. */
export function sanitizeRichText(value: unknown): string {
	return sanitizeHtml(string(value, 50_000), {
		allowedTags: [
			"p",
			"h1",
			"h2",
			"h3",
			"h4",
			"h5",
			"h6",
			"strong",
			"em",
			"u",
			"s",
			"code",
			"pre",
			"blockquote",
			"ul",
			"ol",
			"li",
			"br",
			"hr",
			"a",
		],
		allowedAttributes: {
			a: ["href", "target", "rel"],
			ol: ["start"],
			...Object.fromEntries(ALIGNED_TAGS.map((tag) => [tag, ["style"]])),
		},
		allowedStyles: Object.fromEntries(
			ALIGNED_TAGS.map((tag) => [tag, { "text-align": [TEXT_ALIGNMENT] }]),
		),
		allowedSchemes: ["https", "http", "mailto"],
		allowProtocolRelative: false,
		nonTextTags: ["script", "style", "textarea", "option", "iframe", "svg", "math"],
		nestingLimit: 20,
		transformTags: {
			a: (_tag, attrs) => {
				let href = "";
				try {
					href = safeUrl(attrs.href ?? "", true);
				} catch {
					/* Preserve link text when its URL is unsafe. */
				}
				return {
					tagName: "a",
					attribs: href
						? {
								href,
								...(attrs.target === "_blank"
									? { target: "_blank", rel: "noopener noreferrer" }
									: {}),
							}
						: {},
				};
			},
			ol: (_tag, attrs): sanitizeHtml.Tag => ({
				tagName: "ol",
				attribs:
					LIST_START.test(attrs.start ?? "") && Number(attrs.start) > 0
						? { start: attrs.start! }
						: {},
			}),
		},
	});
}
