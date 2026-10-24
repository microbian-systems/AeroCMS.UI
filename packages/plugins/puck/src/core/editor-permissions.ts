import type { Permissions } from "@puckeditor/core";

/** Page deletion and component deletion have separate authorization. */
export function editorPermissions(canEdit: boolean): Permissions {
	return { edit: canEdit, insert: canEdit, drag: canEdit, duplicate: canEdit, delete: canEdit };
}
