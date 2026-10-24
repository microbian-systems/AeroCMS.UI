import { createPlugin as createPuckPlugin } from "@emdash-cms/plugin-puck";

export function createPlugin() {
	return createPuckPlugin({
		querySources: [
			{
				id: "posts",
				label: "Blog posts",
				collection: "posts",
				locale: "en",
				pathPrefix: "/posts/",
				titleField: "title",
				summaryField: "excerpt",
			},
		],
	});
}
