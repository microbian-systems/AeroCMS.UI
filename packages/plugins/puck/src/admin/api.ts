import { apiFetch, isRecord, parseApiResponse } from "emdash/plugin-utils";

export class PageApiError extends Error {
	constructor(
		public readonly status: number,
		message: string,
		public readonly code?: string,
	) {
		super(message);
	}
}

export async function api<T>(route: string, input?: unknown): Promise<T> {
	const response = await apiFetch(
		`/_emdash/api/plugins/plugin-puck/${route}`,
		input === undefined
			? {}
			: {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(input),
				},
	);
	if (!response.ok) {
		const body: unknown = await response.json().catch(() => null);
		const error = isRecord(body) && isRecord(body.error) ? body.error : {};
		throw new PageApiError(
			response.status,
			typeof error.message === "string" ? error.message : "Request failed",
			typeof error.code === "string" ? error.code : undefined,
		);
	}
	return parseApiResponse<T>(response);
}
