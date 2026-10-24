import { fileURLToPath } from "node:url";

import demo from "../../../../demos/simple/astro.config.mjs";
import { puckIntegration } from "../src/astro/integration.ts";

if (
	!process.env.PUCK_STAGE2_SOURCE ||
	!process.env.PUCK_TEST_DATABASE ||
	process.env.PUCK_NATIVE_TESTS !== "1"
) {
	throw new Error("Whole-site acceptance requires an isolated source directory and database.");
}

export default {
	...demo,
	srcDir: process.env.PUCK_STAGE2_SOURCE,
	integrations: demo.integrations.map((integration) =>
		integration.name === "@emdash-cms/plugin-puck/routes"
			? puckIntegration({
					routing: { basePath: "", allowHomepage: true, delegatedRoutes: ["/visual/[slug]"] },
					pageEntrypoint: fileURLToPath(
						new URL("../../../../demos/simple/src/puck/VisualRoute.astro", import.meta.url),
					),
					previewEntrypoint: fileURLToPath(
						new URL("../../../../demos/simple/src/puck/PreviewRoute.astro", import.meta.url),
					),
				})
			: integration,
	),
};
