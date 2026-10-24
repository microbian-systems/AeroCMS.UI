const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Public routing contract of the bundled Astro demo; root routing is a separate integration. */
export function publicPagePath(slug: string): string | null {
	return SLUG.test(slug) && slug.length <= 100 ? `/visual/${slug}` : null;
}
