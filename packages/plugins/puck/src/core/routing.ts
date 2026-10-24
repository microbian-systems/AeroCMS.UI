import { publicPagePath } from "./public-url.js";

export interface PageRouting {
	path: string;
	aliases: string[];
}
export interface PathClaim {
	slug: string;
	collection?: "pages";
	id?: string;
}
export interface RoutingPolicy {
	sharedPages?: boolean;
	basePath: string;
	allowHomepage: boolean;
	reservedPaths: string[];
	reservedPatterns: string[];
}

export const LEGACY_ROUTING: RoutingPolicy = {
	basePath: "/visual",
	allowHomepage: false,
	reservedPaths: [],
	reservedPatterns: [],
};
const PATH = /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)?$/;
const SYSTEM_PATHS = [
	"/_emdash",
	"/_astro",
	"/api",
	"/assets",
	"/uploads",
	"/pages",
	"/posts",
	"/blog",
	"/search",
	"/category",
	"/tag",
	"/404",
	"/500",
];

export function validPathSyntax(path: string): boolean {
	return (
		path.length <= 500 && PATH.test(path) && path.split("/").every((part) => part.length <= 100)
	);
}

export function newPagePath(slug: string, policy: RoutingPolicy = LEGACY_ROUTING): string | null {
	return publicPagePath(slug) ? `${policy.sharedPages ? "/pages" : policy.basePath}/${slug}` : null;
}

export function validPagePath(path: string, policy: RoutingPolicy = LEGACY_ROUTING): boolean {
	if (!validPathSyntax(path)) return false;
	if (path === "/" && (!policy.allowHomepage || policy.basePath !== "")) return false;
	if (
		SYSTEM_PATHS.some(
			(reserved) =>
				!(reserved === "/pages" && policy.sharedPages && path.startsWith("/pages/")) &&
				(path === reserved || path.startsWith(`${reserved}/`)),
		)
	)
		return false;
	if (policy.reservedPaths.some((reserved) => path === reserved || path.startsWith(`${reserved}/`)))
		return false;
	if (policy.reservedPatterns.some((pattern) => new RegExp(pattern).test(path))) return false;
	return (
		policy.basePath === "" ||
		path.startsWith(`${policy.basePath}/`) ||
		path.startsWith("/visual/") ||
		(!!policy.sharedPages && path.startsWith("/pages/"))
	);
}

export function readRouting(value: unknown): PageRouting | null {
	if (value == null) return null;
	if (typeof value !== "object" || !("path" in value) || !("aliases" in value))
		throw new Error("Invalid saved page routing");
	const { path, aliases } = value;
	if (
		typeof path !== "string" ||
		!validPathSyntax(path) ||
		!Array.isArray(aliases) ||
		!aliases.every((alias): alias is string => typeof alias === "string" && validPathSyntax(alias))
	)
		throw new Error("Invalid saved page routing");
	return { path, aliases };
}

export function pageAddress(slug: string, draft?: { path?: string } | null): string | null {
	return draft?.path ?? publicPagePath(slug);
}
