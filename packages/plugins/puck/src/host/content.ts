import type { ContentSeoInput } from "emdash";
import type { EmDashHandlers } from "emdash/astro";

type PublicationOptions = NonNullable<Parameters<EmDashHandlers["handleContentPublish"]>[2]> & {
	seo?: ContentSeoInput;
};
type RevisionOptions = { _rev?: string };
type MutationResult = ReturnType<EmDashHandlers["handleContentDelete"]>;

/** Required host behavior is documented in HOST-COMPATIBILITY.md; structural types do not prove it. */
export type ContentHost = Pick<
	EmDashHandlers,
	| "db"
	| "getPublicMediaUrl"
	| "handleContentGet"
	| "handleContentCreate"
	| "handleContentUpdate"
	| "handleContentUnpublish"
> & {
	handleContentPublish: (
		collection: string,
		id: string,
		options?: PublicationOptions,
	) => ReturnType<EmDashHandlers["handleContentPublish"]>;
	handleContentDelete: (
		collection: string,
		id: string,
		options?: RevisionOptions,
	) => MutationResult;
	handleContentRestore: (
		collection: string,
		id: string,
		options?: RevisionOptions,
	) => ReturnType<EmDashHandlers["handleContentRestore"]>;
	handleContentPermanentDelete: (
		collection: string,
		id: string,
		options?: RevisionOptions,
	) => MutationResult;
};

export class EmDashContentAdapter {
	constructor(private readonly host: ContentHost) {}

	publish(
		collection: string,
		id: string,
		options: PublicationOptions,
	): ReturnType<ContentHost["handleContentPublish"]> {
		return this.host.handleContentPublish(collection, id, options);
	}
	trash(collection: string, id: string, revision: string): MutationResult {
		return this.host.handleContentDelete(collection, id, { _rev: revision });
	}
	restore(
		collection: string,
		id: string,
		revision: string,
	): ReturnType<ContentHost["handleContentRestore"]> {
		return this.host.handleContentRestore(collection, id, { _rev: revision });
	}
	purge(collection: string, id: string, revision: string): MutationResult {
		return this.host.handleContentPermanentDelete(collection, id, { _rev: revision });
	}
}

/** EmDash 1.3.1's revision wire format; keep the host interoperability tests when upgrading. */
export function encodeContentRevision(item: { version: number; updatedAt: string }): string {
	return btoa(`${item.version}:${item.updatedAt}`);
}
