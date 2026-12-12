import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";
import * as miniflare from "miniflare";

test("mailbox cleanup clears persisted SDK chat and leaves the live agent usable", { timeout: 30000 }, async t => {
	const fixture = `
import { EmailAgent } from "./workers/agent/index.ts";
import { getAgentByName } from "agents";
export class TestAgent extends EmailAgent {
  async seed(id) {
    await this.persistMessages([{ id, role: "user", parts: [{ type: "text", text: "Private mailbox history" }] }]);
  }
  snapshot() {
    return { messages: this.messages, count: this.sql\`SELECT COUNT(*) AS count FROM cf_ai_chat_agent_messages\`[0].count };
  }
}
export default {
  async fetch(request, env) {
    const agent = await getAgentByName(env.EMAIL_AGENT, "history@example.com");
    const action = new URL(request.url).pathname;
    if (action === "/seed") await agent.seed("private-message");
    if (action === "/clear") await agent.clearMailboxHistory();
    return Response.json(await agent.snapshot());
  }
};`;
	const bundle = await build({ stdin: { contents: fixture, resolveDir: process.cwd() }, bundle: true, write: false, format: "esm", target: "es2022", external: ["cloudflare:*", "node:*", "path"] });
	const options = { modules: true, script: bundle.outputFiles[0].text, compatibilityDate: "2026-03-12", compatibilityFlags: ["nodejs_compat"], port: 0, durableObjects: { EMAIL_AGENT: { className: "TestAgent", useSQLite: true } }, durableObjectsPersist: false };
	const runtime = new miniflare.Miniflare(miniflare.convertV4MiniflareOptions ? miniflare.convertV4MiniflareOptions(options) : options);
	t.after(() => runtime.dispose());
	const request = async path => {
		const response = await runtime.dispatchFetch(`http://localhost${path}`);
		assert.equal(response.status, 200, await response.clone().text());
		return response.json();
	};
	assert.equal((await request("/seed")).count, 1);
	assert.deepEqual(await request("/clear"), { messages: [], count: 0 });
	assert.deepEqual(await request("/snapshot"), { messages: [], count: 0 });
	assert.equal((await request("/seed")).count, 1);
});
