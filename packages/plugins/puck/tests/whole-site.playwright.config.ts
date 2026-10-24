import base from "../playwright.config.js";

if (!process.env.PUCK_STAGE2_SOURCE)
	throw new Error("Whole-site acceptance requires its opted-in host.");
export default { ...base, testDir: ".", testMatch: ["whole-site.spec.ts"] };
