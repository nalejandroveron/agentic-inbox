import assert from "node:assert/strict";
const cases: { name: string; run: () => Promise<void> }[] = [];
function test(name: string, run: () => Promise<void>) { cases.push({ name, run }); }
import { app, receiveEmail } from "../../workers/index";
import { toolCreateMailbox, toolSendEmail } from "../../workers/lib/tools";
import { isAgentEnabled, isMcpEnabled } from "../../workers/lib/features";

const mailbox = "inbox@example.com";
const external = "sender@example.net";
const originalId = "original-provider@example.com";
const nextId = "next-provider@example.com";

for (const route of ["", "/original/reply", "/original/forward"]) {
	for (const accepted of [true, false]) {
		test(`${route || "compose"} handles provider ${accepted ? "submission" : "rejection"}`, async () => {
			const events: string[] = [];
			const filed: Record<string, unknown>[] = [];
			const env = {
				BUCKET: { head: async () => true },
				MAILBOX: { idFromName: (id: string) => id, get: () => ({
					checkSendRateLimit: async () => null,
					getEmail: async () => ({ id: "original", folder_id: "sent", message_id: originalId, thread_id: "existing-thread" }),
					markThreadRead: async () => undefined,
					createEmail: async (_folder: string, row: Record<string, unknown>) => { events.push("filed"); filed.push(row); },
				}) },
				EMAIL: { send: async (message: { headers?: Record<string, string> }) => {
					events.push("provider");
					if (route.endsWith("reply")) {
						assert.equal(message.headers?.["In-Reply-To"], `<${originalId}>`);
						assert.equal(message.headers?.References, `<${originalId}>`);
					}
					if (!accepted) throw Object.assign(new Error("rejected"), { code: "E_RECIPIENT_NOT_ALLOWED" });
					return { messageId: `<${nextId}>` };
				} },
			};
			const response = await Reflect.apply(app.request, app, [
				`/api/v1/mailboxes/${mailbox}/emails${route}`,
				{ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: mailbox, to: external, subject: "Fixture", text: "Fixture" }) },
				env,
			]);
			if (accepted) {
				assert.equal(response.status, 202);
				assert.equal((await response.json()).delivery_status, "submitted");
				assert.equal(filed[0].message_id, nextId);
				assert.deepEqual(events, ["provider", "filed"]);
			} else {
				assert.equal(response.status, 502);
				assert.match((await response.json()).error, /E_RECIPIENT_NOT_ALLOWED/);
				assert.deepEqual(events, ["provider"]);
			}
		});
	}
}

test("an incoming reply joins the conversation associated with its referenced Message-ID", async () => {
	const raw = new TextEncoder().encode(`From: ${external}\r\nTo: ${mailbox}\r\nSubject: Re: Fixture\r\nIn-Reply-To: <${originalId}>\r\nReferences: <${originalId}>\r\n\r\nReply`);
	const env = {
		EMAIL_ADDRESSES: [mailbox],
		BUCKET: { head: async () => true },
		MAILBOX: { idFromName: (id: string) => id, get: () => ({
			findThreadByMessageIds: async (ids: string[]) => { assert.deepEqual(ids, [originalId]); return "existing-thread"; },
			createEmail: async (_folder: string, row: Record<string, unknown>) => { assert.equal(row.thread_id, "existing-thread"); },
		}) },
		EMAIL_AGENT: { idFromName: (id: string) => id, get: () => ({ fetch: async () => new Response() }) },
	};
	const pending: Promise<unknown>[] = [];
	await Reflect.apply(receiveEmail, undefined, [
		{ raw: new Blob([raw]).stream(), rawSize: raw.length }, env,
		{ waitUntil: (promise: Promise<unknown>) => pending.push(promise) },
	]);
	await Promise.all(pending);
});

for (const route of ["", "/original/reply", "/original/forward"]) {
	for (const failure of ["attachment", "email", ...(route.endsWith("reply") ? ["read"] : [])]) {
		test(`${route || "compose"} retains acceptance after ${failure} storage failure`, async () => {
			let sends = 0;
			const env = {
				BUCKET: { head: async () => true, put: async () => { if (failure === "attachment") throw new Error("R2 unavailable"); } },
				MAILBOX: { idFromName: (id: string) => id, get: () => ({
					checkSendRateLimit: async () => null,
					getEmail: async () => ({ id: "original", folder_id: "sent", message_id: originalId, thread_id: "existing-thread" }),
					markThreadRead: async () => { if (failure === "read") throw new Error("read update failed"); },
					createEmail: async () => { if (failure === "email") throw new Error("SQL unavailable"); },
				}) },
				EMAIL: { send: async () => { sends++; return { messageId: `<${nextId}>` }; } },
			};
			const response = await Reflect.apply(app.request, app, [
				`/api/v1/mailboxes/${mailbox}/emails${route}`,
				{ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: mailbox, to: external, subject: "Fixture", text: "Fixture", attachments: [{ filename: "a.txt", type: "text/plain", disposition: "attachment", content: "YQ==" }] }) }, env,
			]);
			const result = await response.json() as { delivery_status: string; recorded: boolean; warning: string };
			assert.equal(response.status, 202);
			assert.equal(result.delivery_status, "submitted");
			assert.equal(result.recorded, false);
			assert.match(result.warning, /before sending again/);
			assert.equal(sends, 1);
		});
	}
}

test("HTTP and MCP enforce the same mailbox domain and address restrictions", async () => {
	for (const [allowed, email, expected] of [
		[[], "new@other.net", 400],
		[["allowed@example.com"], "new@example.com", 403],
		[["allowed@other.net"], "allowed@other.net", 201],
		[[], "new@EXAMPLE.com", 201],
	] as [string[], string, number][]) {
		const env = {
			DOMAINS: "example.com, second.net", EMAIL_ADDRESSES: allowed,
			BUCKET: { head: async () => false, put: async () => {} },
			MAILBOX: { idFromName: (id: string) => id, get: () => ({ getFolders: async () => [] }) },
		};
		const response = await Reflect.apply(app.request, app, ["/api/v1/mailboxes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, name: "Test" }) }, env]);
		const toolResult = await toolCreateMailbox(env as never, { email });
		assert.equal(response.status, expected);
		assert.equal("error" in toolResult, expected !== 201);
		if (expected !== 201) assert.equal((await response.json()).error, (toolResult as { error: string }).error);
	}
});

test("MCP sending combines configured verifier, sender name, and CC", async () => {
	let sent: any;
	let row: any;
	let model: string | undefined;
	const env = {
		DRAFT_VERIFIER_MODEL: "configured-verifier",
		AI: { run: async (name: string) => { model = name; return { response: "Hello, this is the verified response." }; } },
		BUCKET: { get: async () => ({ json: async () => ({ fromName: "Test Sender" }) }) },
		MAILBOX: { idFromName: (id: string) => id, get: () => ({ checkSendRateLimit: async () => null, createEmail: async (_folder: string, value: unknown) => { row = value; } }) },
		EMAIL: { send: async (value: unknown) => { sent = value; return { messageId: nextId }; } },
	};
	const result = await toolSendEmail(env as never, mailbox, { to: external, cc: ["copy@example.net"], subject: "Test", bodyHtml: "Hello, this is a sufficiently long response." });
	assert.equal(result.status, "sent");
	assert.equal(model, "configured-verifier");
	assert.deepEqual(sent.from, { email: mailbox, name: "Test Sender" });
	assert.deepEqual(sent.cc, ["copy@example.net"]);
	assert.equal(row.cc, "copy@example.net");
});

test("feature flags disable agent and MCP independently", async () => {
	const env = { AI: {}, EMAIL_AGENT: {}, EMAIL_MCP: {} };
	assert.equal(isAgentEnabled(env as never), true);
	assert.equal(isMcpEnabled(env as never), true);
	assert.equal(isAgentEnabled({ ...env, ENABLE_AI_AGENT: "false" } as never), false);
	assert.equal(isMcpEnabled({ ...env, ENABLE_MCP: false } as never), false);
	assert.equal(isAgentEnabled({ EMAIL_AGENT: {} } as never), false);
});

test("mailbox deletion batches blobs and removes the marker after history cleanup", async () => {
	const events: unknown[] = [];
	const env = {
		BUCKET: { head: async () => true, delete: async (keys: unknown) => { events.push(Array.isArray(keys) ? keys.length : keys); } },
		MAILBOX: { idFromName: (id: string) => id, get: () => ({
			listAllAttachments: async () => Array.from({ length: 1001 }, (_, i) => ({ email_id: "email", id: String(i), filename: "a" })),
			destroy: async () => { events.push("mailbox"); },
		}) },
		EMAIL_AGENT: { idFromName: (id: string) => id, get: () => ({ clearMailboxHistory: async () => { events.push("history"); } }) },
	};
	const response = await Reflect.apply(app.request, app, [`/api/v1/mailboxes/${mailbox}`, { method: "DELETE" }, env]);
	assert.equal(response.status, 204);
	assert.deepEqual(events, [1000, 1, "mailbox", "history", `mailboxes/${mailbox}.json`]);
});

export default {
	async fetch(request: Request) {
		const index = new URL(request.url).searchParams.get("case");
		if (index === null) return Response.json(cases.map(entry => entry.name));
		try { await cases[Number(index)].run(); return Response.json({ passed: true }); }
		catch (error) { return Response.json({ error: String(error), stack: (error as Error).stack }, { status: 500 }); }
	},
};
