// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { DesktopIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import { useTheme } from "~/hooks/useTheme";

export default function ThemeToggle() {
	const { preference, setPreference } = useTheme();
	const Icon = preference === "system" ? DesktopIcon : preference === "dark" ? MoonIcon : SunIcon;
	return (
		<label className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-kumo-line bg-kumo-base pl-2 text-xs text-kumo-default focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-kumo-ring">
			<Icon size={16} aria-hidden="true" />
			<select
				aria-label="Theme"
				value={preference}
				onChange={event => setPreference(event.target.value as "system" | "light" | "dark")}
				className="h-full cursor-pointer rounded-r-lg bg-kumo-base pr-1 text-kumo-default outline-none"
			>
				<option value="system">System</option>
				<option value="light">Light</option>
				<option value="dark">Dark</option>
			</select>
		</label>
	);
}
