import { routing } from "virtual:emdash-puck-routing";

import { createPuckApi } from "./api.js";

export const prerender = false;
export const ALL = createPuckApi(undefined, routing);
