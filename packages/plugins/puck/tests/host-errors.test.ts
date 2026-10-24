import { PluginRouteError } from "emdash";
import { describe, expect, it } from "vitest";

import { isHostRouteError } from "../src/host/errors.js";

describe("host route errors", () => {
	it("preserves native and separately loaded structured conflicts", () => {
		expect(isHostRouteError(PluginRouteError.conflict("Reload the page"))).toBe(true);
		const duplicate = Object.assign(new Error("Reload the page"), {
			name: "PluginRouteError",
			code: "CONFLICT",
			status: 409,
		});
		expect(duplicate).not.toBeInstanceOf(PluginRouteError);
		expect(isHostRouteError(duplicate)).toBe(true);
	});
	it("does not expose ordinary exceptions or malformed error lookalikes", () => {
		for (const error of [
			new Error("Database details"),
			null,
			{ name: "PluginRouteError", code: "BAD", status: 400 },
		])
			expect(isHostRouteError(error)).toBe(false);
		for (const status of [200, 600, NaN, 400.5, "409"])
			expect(
				isHostRouteError(
					Object.assign(new Error("Internal details"), {
						name: "PluginRouteError",
						code: "BAD",
						status,
					}),
				),
			).toBe(false);
	});
});
