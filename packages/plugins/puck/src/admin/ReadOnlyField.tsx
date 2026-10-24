import type { ReactNode } from "react";

/** Keep locked values readable while disabling controls; callbacks also guard changes. */
export function ReadOnlyField({ readOnly, children }: { readOnly?: boolean; children: ReactNode }) {
	return (
		<fieldset className="puck-custom-field" disabled={readOnly}>
			{children}
		</fieldset>
	);
}
