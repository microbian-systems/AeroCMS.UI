import type { Menu } from "emdash";
import { createContext } from "react";

import type { QueryResult } from "../core/content-query.js";
import type { PageTheme } from "../core/theme.js";
export interface SiteRuntimeData {
	queries?: Record<string, QueryResult>;
	theme?: PageTheme | null;
	menus?: Record<string, Menu | null>;
}
export const SiteRuntime = createContext<SiteRuntimeData>({});
