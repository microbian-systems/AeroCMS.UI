import { PluginRouteError } from "emdash";

export function isHostRouteError(error: unknown): error is PluginRouteError {
	if (error instanceof PluginRouteError) return true;
	// Vite can load the host error class in a separate module instance.
	if (!(error instanceof Error) || error.name !== "PluginRouteError") return false;
	const candidate = error as Partial<PluginRouteError>;
	return (
		typeof candidate.code === "string" &&
		typeof candidate.status === "number" &&
		Number.isInteger(candidate.status) &&
		candidate.status >= 400 &&
		candidate.status <= 599
	);
}
