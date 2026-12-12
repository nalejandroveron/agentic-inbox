// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

/**
 * Hono middleware to handle repetitive Mailbox Durable Object instantiation.
 * Checks if the mailbox exists in R2, then instantiates the DO stub
 * and attaches it to the Hono context (`c.var.mailboxStub`).
 */
import { createMiddleware } from "hono/factory";
import type { MailboxDO } from "../durableObject";
import type { Env } from "../types";

export type MailboxContext = {
	Bindings: Env;
	Variables: {
		mailboxStub: DurableObjectStub<MailboxDO>;
	};
};

export const requireMailbox = createMiddleware<MailboxContext>(async (c, next) => {
	const rawId = c.req.param("mailboxId");
	if (!rawId) return c.json({ error: "Mailbox ID required" }, 400);
	const mailboxId = decodeURIComponent(rawId);

	// Verify mailbox exists
	const key = `mailboxes/${mailboxId}.json`;
	const obj = await c.env.BUCKET.head(key);
	if (!obj) {
		return c.json({ error: "Not found" }, 404);
	}

	// Instantiate DO stub
	const ns = c.env.MAILBOX;
	const id = ns.idFromName(mailboxId);
	const stub = ns.get(id);

	c.set("mailboxStub", stub);
	
	await next();
});

/** Shared creation policy for the HTTP API and MCP tools. */
export function mailboxCreationError(env: Env, email: string): { error: string; status: 400 | 403 } | null {
	const allowed = ((env.EMAIL_ADDRESSES ?? []) as string[]).map(address => address.toLowerCase());
	const explicit = allowed.includes(email.toLowerCase());
	if (allowed.length && !explicit) {
		return { error: "Mailbox creation is restricted to configured EMAIL_ADDRESSES", status: 403 };
	}
	const domains = (env.DOMAINS || "").split(",").map(domain => domain.trim().toLowerCase()).filter(Boolean);
	if (!explicit && domains.length && !domains.includes(email.split("@")[1]?.toLowerCase())) {
		return { error: "Mailbox domain must be one of the configured DOMAINS", status: 400 };
	}
	return null;
}
