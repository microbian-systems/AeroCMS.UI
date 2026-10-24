export const PAGE_COLLECTION = "puck_pages";
export const PAGE_WIDGET = "plugin-puck:page";
export const MIGRATION_KEY = "content-v1";
export interface MigrationState {
	ready: boolean;
	owner: string;
}
export interface PageMapping {
	id: string;
	complete: boolean;
	sourceRevision?: string;
}
