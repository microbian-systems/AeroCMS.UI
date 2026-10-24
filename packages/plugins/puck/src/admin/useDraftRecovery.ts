import { useEffect, useRef, useState } from "react";

import { readRecovery, recoveryPrefix, type Recovery, type RecoveryEntry } from "./recovery.js";

export function useDraftRecovery(userId: string) {
	const [entries, setEntries] = useState<RecoveryEntry[]>([]);
	const [unavailable, setUnavailable] = useState(false);
	const session = useRef(crypto.randomUUID());
	const ownKey = userId ? `${recoveryPrefix(userId)}${session.current}` : "";
	function refresh() {
		if (!userId) return;
		try {
			setEntries(readRecovery(localStorage, userId).filter((entry) => entry.key !== ownKey));
		} catch {
			setUnavailable(true);
		}
	}
	useEffect(() => {
		refresh();
		window.addEventListener("storage", refresh);
		return () => window.removeEventListener("storage", refresh);
	}, [userId, ownKey]);
	function clear(key = ownKey) {
		try {
			if (key) localStorage.removeItem(key);
			refresh();
		} catch {
			setUnavailable(true);
		}
	}
	function checkpoint(value: Omit<Recovery, "version" | "savedAt">) {
		if (!ownKey) return false;
		try {
			localStorage.setItem(
				ownKey,
				JSON.stringify({ ...value, version: 1, savedAt: new Date().toISOString() }),
			);
			setUnavailable(false);
			return true;
		} catch {
			setUnavailable(true);
			return false;
		}
	}
	return { entries, unavailable, checkpoint, clear };
}
