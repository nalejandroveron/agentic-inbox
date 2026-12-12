// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

export interface Env extends Omit<
	Cloudflare.Env,
	"AI" | "EMAIL_AGENT" | "EMAIL_MCP" | "ENABLE_AI_AGENT" | "ENABLE_MCP"
> {
	POLICY_AUD: string;
	TEAM_DOMAIN: string;
	ENABLE_AI_AGENT?: string | boolean;
	ENABLE_MCP?: string | boolean;
	AI?: Ai;
	EMAIL_AGENT?: DurableObjectNamespace<import("./app").EmailAgent>;
	EMAIL_MCP?: DurableObjectNamespace<import("./app").EmailMCP>;
}

/**
 * The subset of Cloudflare's `ForwardableEmailMessage` that inbound handling needs.
 *
 * `to` / `from` are the SMTP envelope addresses. `to` is what Email Routing actually
 * delivered to, which is the authoritative mailbox for the message when more than one
 * domain is served. Both are optional so replayed or hand-built events (local dev,
 * tests) that carry only the raw stream still type-check.
 */
export interface IncomingEmailEvent {
	raw: ReadableStream;
	rawSize: number;
	to?: string;
	from?: string;
}
