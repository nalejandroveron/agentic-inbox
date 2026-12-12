// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { createContext, useContext, useEffect, useRef, useState } from "react";

type ThemePreference = "system" | "light" | "dark";
type Theme = "light" | "dark";
const STORAGE_KEY = "agentic-inbox-theme";

function preference(value: string | null): ThemePreference {
	return value === "light" || value === "dark" ? value : "system";
}

// Run in <head> before styles paint, independently of React hydration.
export const themeScript = `(() => {
 let theme = "system";
 try { theme = localStorage.getItem("${STORAGE_KEY}") || "system"; } catch {}
 const dark = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
 document.documentElement.dataset.mode = dark ? "dark" : "light";
})();`;

const ThemeContext = createContext<{
	preference: ThemePreference;
	theme: Theme;
	setPreference: (value: ThemePreference) => void;
} | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const [currentPreference, setCurrentPreference] = useState<ThemePreference>("system");
	const [theme, setTheme] = useState<Theme>(() =>
		typeof document !== "undefined" && document.documentElement.dataset.mode === "dark" ? "dark" : "light",
	);
	const preferenceRef = useRef<ThemePreference>("system");

	function apply(value: ThemePreference) {
		preferenceRef.current = value;
		const resolved = value === "system"
			? window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
			: value;
		document.documentElement.dataset.mode = resolved;
		setCurrentPreference(value);
		setTheme(resolved);
	}

	useEffect(() => {
		let saved: ThemePreference = "system";
		try { saved = preference(localStorage.getItem(STORAGE_KEY)); } catch {}
		apply(saved);
		const media = window.matchMedia("(prefers-color-scheme: dark)");
		const onSystemChange = () => apply(preferenceRef.current);
		const onStorageChange = (event: StorageEvent) => {
			if (event.key === STORAGE_KEY || event.key === null) apply(preference(event.newValue));
		};
		media.addEventListener("change", onSystemChange);
		window.addEventListener("storage", onStorageChange);
		return () => {
			media.removeEventListener("change", onSystemChange);
			window.removeEventListener("storage", onStorageChange);
		};
	}, []);

	function setPreference(value: ThemePreference) {
		try { localStorage.setItem(STORAGE_KEY, value); } catch {}
		apply(value);
	}

	return <ThemeContext.Provider value={{ preference: currentPreference, theme, setPreference }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
	const context = useContext(ThemeContext);
	if (!context) throw new Error("useTheme must be used within ThemeProvider");
	return context;
}
