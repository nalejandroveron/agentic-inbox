import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";
import * as miniflare from "miniflare";
const { Miniflare } = miniflare;
const convertV4MiniflareOptions = miniflare.convertV4MiniflareOptions || (options => options);

test("webmail delivery and partial-success responses", { timeout: 30000 }, async t => {
	const bundle = await build({ entryPoints: ["tests/fixtures/email-delivery-cases.ts"], bundle: true, write: false, format: "esm", target: "es2022", external: ["cloudflare:*", "node:*", "path"] });
	const runtime = new Miniflare(convertV4MiniflareOptions({ modules: true, script: bundle.outputFiles[0].text, compatibilityDate: "2026-03-12", compatibilityFlags: ["nodejs_compat"], port: 0 }));
	t.after(() => runtime.dispose());
	const names = await (await runtime.dispatchFetch("http://localhost/")).json();
	for (const [index, name] of names.entries()) {
		await t.test(name, async () => {
			const response = await runtime.dispatchFetch(`http://localhost/?case=${index}`);
			const result = await response.json();
			assert.equal(response.status, 200, result.stack || result.error);
		});
	}
});
