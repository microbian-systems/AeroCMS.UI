import { defineConfig, mergeConfig } from "vitest/config";

import coreConfig from "../../core/vitest.config.js";

export default mergeConfig(
	coreConfig,
	defineConfig({ test: { include: ["tests/**/*.test.{ts,tsx}"] } }),
);
