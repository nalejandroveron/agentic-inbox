# Upstream PR integration review

Reviewed 2026-12-12 against https://github.com/cloudflare/agentic-inbox/pulls.

37 open PRs inspected: changes from 21 applied locally, 3 duplicates covered by selected implementations, and 13 deferred (including 2 drafts). No GitHub PR was merged, commented on, or changed. No push or deployment was performed. Changes remain in the local working tree.

Local starting commit: `8f05b9e7bdef7763be5f79bf0f2d3b5a6bbf882d`. Upstream main: `48039bb6785af34e592c2966f87cde2b255c4c80`. Imported source matched upstream except the local domain configuration; `gaius.com.ar` was preserved.

## Standards

Source reviews checked the README architecture/security contract and the code-review smell baseline. No dedicated AGENTS.md, CONTRIBUTING.md, or CODING_STANDARDS.md was present. Main blockers were authentication bypass in #78, unsafe live-agent storage deletion in #76, incorrect long-search matching, and post-submit failure ambiguity in #93. The selected integration repairs #93, preserves SDK destruction in #60, and retains one inbound-routing/thread-index implementation. Judgment-based smells alone were not used as hard rejection criteria.

## Spec

PR descriptions and review discussion were used as the requested behavior. #63/#78 include unrelated architectural/deployment changes; #66 breaks promised legacy Access compatibility; #45 can report a send that failed. Missing model propagation in #43, verification fallback scope in #68, and monthly scheduling in #15 were corrected during integration. Draft PRs were left out.

## Decisions at pinned source heads

| PR | Source head | Result | Reason / integration |
|---|---|---|---|
| [#93](https://github.com/cloudflare/agentic-inbox/pull/93) — Track delivery submission and use provider IDs for webmail threads | `4a2e900b2b82` | Applied with repairs | Await provider submission; retain provider Message-ID. Reuse #81 bounded lookup/index. Added accepted-but-unrecorded responses and UI warning for failures after provider acceptance; draft cleanup failures retain submitted status. |
| [#90](https://github.com/cloudflare/agentic-inbox/pull/90) — feat(mcp): add optional cc to send_reply and send_email | `5f5e04dde26f` | Applied | Optional MCP CC persists to Sent; reconciled with #69 sender names. |
| [#82](https://github.com/cloudflare/agentic-inbox/pull/82) — fix: route inbound email by the SMTP envelope recipient | `bb528eed4cc1` | Applied | Selected envelope-recipient implementation; eight routing regression cases. |
| [#81](https://github.com/cloudflare/agentic-inbox/pull/81) — fix: resolve incoming reply headers to existing local threads | `8d2006dc730e` | Applied | Bounded mailbox-local parent lookup and single message-ID index; retained root/recent-parent selection and original fallback behavior. |
| [#80](https://github.com/cloudflare/agentic-inbox/pull/80) — fix: roll back email creation when attachment inserts fail | `6249417999be` | Applied | SQLite transactionSync rolls back email and attachment inserts together. |
| [#79](https://github.com/cloudflare/agentic-inbox/pull/79) — fix: decode outbound attachments before calling the email binding | `0e112e23fe88` | Applied | Decode outbound base64 to bytes at shared sender boundary. |
| [#78](https://github.com/cloudflare/agentic-inbox/pull/78) — Fix/envelope recipient delivery | `8357c57a0276` | Deferred | Anonymous Access bypass when both API-key header and secret are absent; contributor-specific deployment settings and unrelated import/integration changes. |
| [#76](https://github.com/cloudflare/agentic-inbox/pull/76) — feat(mcp): add opt-in delete_mailbox tool behind YOLO_MODE | `c0a44d92a56b` | Deferred | Single R2 delete exceeds 1000-key cap; wipeHistory drops live SDK schema. #60 provides selected HTTP cleanup. |
| [#75](https://github.com/cloudflare/agentic-inbox/pull/75) — feat(mcp): add is_read filter to search_emails | `73617d332669` | Applied | Expose is_read filter and allow empty MCP search query. |
| [#74](https://github.com/cloudflare/agentic-inbox/pull/74) — feat(mcp): add create_mailbox tool | `a11eee389102` | Applied with integration | MCP mailbox provisioning; shares #49 creation-domain/address policy with HTTP. |
| [#69](https://github.com/cloudflare/agentic-inbox/pull/69) — fix: preserve mailbox sender name in agent tools | `730aed0a9945` | Applied | Preserve mailbox sender display name in shared send tools. |
| [#68](https://github.com/cloudflare/agentic-inbox/pull/68) — feat: make AI agent and MCP server optional via environment variables | `4d5ee2e3a026` | Applied with repairs | Independent AI/MCP guards and UI. Preserve #65 initialization and existing empty-result behavior for configured-AI verification exceptions. |
| [#66](https://github.com/cloudflare/agentic-inbox/pull/66) — feat: add scoped per-mailbox agent access and remote MCP | `3c7b22209e0c` | Deferred | New human-only JWT restriction rejects existing Access service clients on legacy /mcp and /api, contrary to compatibility promise; requires dedicated auth integration. |
| [#65](https://github.com/cloudflare/agentic-inbox/pull/65) — fix: initialize EmailAgent before the first auto-draft | `aad5776f7a8e` | Applied | Initialize agent identity through getAgentByName before first auto-draft. |
| [#63](https://github.com/cloudflare/agentic-inbox/pull/63) — Fix Reply All, CC display and HTML quoted replies | `d9170344eab0` | Deferred | Replaces Access and native email provider, adds administration/migration system despite reply-UI scope; unsuitable wholesale. |
| [#62](https://github.com/cloudflare/agentic-inbox/pull/62) — Refresh dependencies and add CI verification | `45aac6244406` | Deferred after verification | Pinned dependency refresh builds, but required npm audit --omit=dev --audit-level=high fails: 18 findings, including 12 high and 2 critical. Reverted dependency/lockfile/CI changes; retained original dependency versions. |
| [#60](https://github.com/cloudflare/agentic-inbox/pull/60) — fix: purge mailbox data on delete, not just the marker | `6ac8ed76fefd` | Applied with repairs | Batch attachment cleanup, reset/reseed mailbox SQL, clear persisted chat history. Rename agent helper clearMailboxHistory to preserve inherited SDK destroy. Guard optional agent binding. Explicit SDK stale-row deletion is covered by a real-agent regression. |
| [#59](https://github.com/cloudflare/agentic-inbox/pull/59) — fix: rate limit counted a full day, and Access errors were unreadable | `a821e1cd01fd` | Applied | ISO date cutoffs fix rolling send windows; Access failures log diagnostics without JWT. |
| [#56](https://github.com/cloudflare/agentic-inbox/pull/56) — fix(search): truncate search parameters for SQLite LIKE compatibility (#36) | `a0145affb1e1` | Deferred | Truncates query suffix and does not handle UTF-8 byte limits; incorrect search semantics. |
| [#55](https://github.com/cloudflare/agentic-inbox/pull/55) — Feat/ai compose rewrite | `f764b8d81e4e` | Deferred draft | Broad unrelated feature expansion; unauthenticated Microsoft OAuth mailbox association. |
| [#50](https://github.com/cloudflare/agentic-inbox/pull/50) — Add inbound spam classification | `a8f7f486fb91` | Deferred draft | Untrusted authentication-header spam scoring, DNS uncertainty and global-pagination defects; broad extra changes. |
| [#49](https://github.com/cloudflare/agentic-inbox/pull/49) — Support multiple domains per inbox | `04969a8c904c` | Applied selectively | Domain configuration/docs and shared creation policy. Retain #82 receive routing; omit competing resolver. |
| [#48](https://github.com/cloudflare/agentic-inbox/pull/48) — fix: route inbound email by envelope recipient | `5151cf4eb490` | Duplicate | Envelope routing covered by #82. |
| [#46](https://github.com/cloudflare/agentic-inbox/pull/46) — Add HTML signature settings | `996e448b0343` | Applied | HTML signature settings and sanitized preview. |
| [#45](https://github.com/cloudflare/agentic-inbox/pull/45) — feat: add opt-in automated reply sending | `4517cb2bd8f2` | Deferred | Automatic reply tool can send repeatedly and reports sent even when tool returns an error. |
| [#44](https://github.com/cloudflare/agentic-inbox/pull/44) — Support local production Wrangler config | `b0e8f14cfc7b` | Applied | Ignored local production config, Vite config path and build/typegen/deploy scripts. |
| [#43](https://github.com/cloudflare/agentic-inbox/pull/43) — feat: configurable ai models | `74904769ddb7` | Applied with repairs | Configurable models. Pass verifier override through every shared draft/send path and preserve #34 scanner default. |
| [#40](https://github.com/cloudflare/agentic-inbox/pull/40) — Fix long search values causing SQLite LIKE failures | `49b989ec8740` | Deferred | Chunked LIKE loses substring order/adjacency and ignores multibyte byte limit. |
| [#39](https://github.com/cloudflare/agentic-inbox/pull/39) — fix(observability): log send rate limit hits | `da8741e56d7c` | Applied | Structured rate-limit logging in HTTP and shared send tools. |
| [#38](https://github.com/cloudflare/agentic-inbox/pull/38) — fix(api): return 400 for invalid write bodies | `480310a34b1a` | Applied | Malformed JSON/schema-invalid write requests return 400. |
| [#37](https://github.com/cloudflare/agentic-inbox/pull/37) — fix(search): chunk long sqlite like terms | `cc396e4414eb` | Deferred | Chunks can match unrelated fields/positions; UTF-8 limit and query complexity remain unbounded. |
| [#34](https://github.com/cloudflare/agentic-inbox/pull/34) — fix: replace deprecated prompt injection model | `14492e6a3f98` | Applied | Replace deprecated scanner with GLM-4.7-Flash; retain model configurability from #43. |
| [#33](https://github.com/cloudflare/agentic-inbox/pull/33) — fix: route inbound email by envelope recipient | `e70c8d8ed1ce` | Duplicate | Envelope routing covered by #82. |
| [#15](https://github.com/cloudflare/agentic-inbox/pull/15) — ci: add Semgrep OSS scanning workflow | `fa5213cf0b25` | Applied with repair | Informational Semgrep workflow; change schedule to day 1 monthly to avoid cron day-of-month/day-of-week OR semantics. |
| [#13](https://github.com/cloudflare/agentic-inbox/pull/13) — ci: add Semgrep OSS scanning workflow | `07a2c0d54479` | Duplicate | Alternative Semgrep workflow; #15 selected once. |
| [#10](https://github.com/cloudflare/agentic-inbox/pull/10) — Onboarding | `cc03254f4887` | Deferred | Supported catch-all configuration falsely marked incomplete; status path repeats bucket listing after a caught failure. Existing changes-requested review. |
| [#1](https://github.com/cloudflare/agentic-inbox/pull/1) — Clean up mailbox state, attachment blobs, and agent history on mailbox delete | `f80eb4a092d4` | Deferred alternative | Swallows agent teardown failure and removes marker, preventing retry. #60 selected with explicit history-only helper and live-schema preservation. |

## Verification

- `npm ci --no-audit --no-fund`: passed with retained lockfile.
- `WRANGLER_SEND_METRICS=false npm test`: 41 tests passed, zero failed. Real local Workerd/SQLite covers rollback, reset/recreate, inbound parent lookup and migration/index behavior. Local Worker request tests cover delivery success/rejection, post-submit R2/SQLite/read failures, shared creation policy, model/sender/CC interaction, flags and 1001-blob deletion batching. A real pinned-SDK test verifies chat database rows and in-memory messages clear and new history can be saved.
- `WRANGLER_SEND_METRICS=false npm run typecheck`: passed.
- `WRANGLER_SEND_METRICS=false npm run build`: passed.
- `git diff --check`: passed.
- Upstream PR workflows: #13/#15 have successful Semgrep runs; #62 has a failed CI run; the other selected heads had no pull_request workflow runs returned. No CI success was assumed for those.
- PR #62 audit was evaluated against its exact lockfile and failed. A broad major-version dependency migration was left out; this integration does not claim to resolve existing dependency advisories.

## Limits

No live email was sent, production state deleted, or Cloudflare deployment changed. Provider model inference and final external delivery were not tested against a live account. The scanner replacement is supported by the [Cloudflare model-deprecation notice](https://developers.cloudflare.com/changelog/post/2026-05-08-planned-model-deprecations/).

Mailbox deletion clears mail rows, attachment blobs and persisted chat history; it preserves SDK runtime lifecycle methods. Concurrent inbound delivery/deletion remains uncoordinated, as in the reviewed proposals. Provider submission cannot make R2/SQLite writes atomic: accepted-but-unrecorded responses explicitly warn the user, and an interrupted HTTP response still needs provider activity checks before retrying.

The Semgrep workflow was source reviewed; its successful upstream run predates the monthly schedule correction. Production-specific config scripts were inspected; no real production config/deployment was invoked.

The history helper uses the pinned SDK’s typed `_deleteStaleRows` persistence option; the real-agent regression protects this version-sensitive behavior.
