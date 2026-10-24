import { safeDiscoveryUrl } from "../seo/media-url.js";

export interface LiveSearchRoutableResult {
	url?: string;
	collection: string;
	id: string;
	slug?: string | null;
}

export type LiveSearchRouteMap = Record<string, string>;

function replaceRouteToken(template: string, token: string, value: string): string {
	return template.split(token).join(value);
}

export function buildLiveSearchResultUrl(
	result: LiveSearchRoutableResult,
	routeMap: LiveSearchRouteMap = {},
): string {
	const canonical = safeDiscoveryUrl(result.url);
	if (canonical) return canonical;
	const path = result.slug ?? result.id;
	const template = routeMap[result.collection];

	if (!template) {
		return `/${result.collection}/${path}`;
	}

	return [
		[":collection", result.collection],
		[":id", result.id],
		[":slug", result.slug ?? result.id],
		[":path", path],
	].reduce((url, [token, value]) => replaceRouteToken(url, token, value), template);
}
