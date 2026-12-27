# Agent Change Log

This is the durable, newest-first record of repository changes for agents maintaining this fork. Update it in the same commit as every repository change. Do not record secrets or private data.

## 2026-12-27 — Add Vercel build-time CJS/ESM compatibility check

- **Summary:** Added `scripts/check-vercel-cjs-compat.mjs` and wired it into `package.json`'s `vercel-build` script under `node --no-experimental-require-module` so Vercel builds fail before promoting to production if `rss-parser`, `sanitize-html`, `header-generator`, or `cheerio` regress with `ERR_REQUIRE_ESM`.
- **Affected files:** `scripts/check-vercel-cjs-compat.mjs`, `package.json`, `internal_docs/changelog.md`.
- **Rationale:** Past Vercel outages (`htmlparser2`/`dom-serializer`, `rss-parser>entities`, and `header-generator>zod`) all shared the same root cause: `ERR_REQUIRE_ESM` in Vercel's Node serverless runtime where `require(esm)` is disabled. Running this fast offline check inside `vercel-build` catches that entire class of regression at build time without external checks.
- **Verification:** Verified `node --check scripts/check-vercel-cjs-compat.mjs` passed and `rss-parser` + `sanitize-html` passed under `node --no-experimental-require-module` (full local `header-generator`/`cheerio` check stalled on Google Drive `node_modules` I/O after `pnpm exec` triggered a sync); Vercel's PR preview build will run the full `vercel-build` check end-to-end.
- **Commit:** `feat(vercel): add build-time CJS/ESM compatibility check`.

## 2026-12-27 — Patch header-generator@3.0.0 to fix Vercel ERR_REQUIRE_ESM & add Hermes smoke-test list

- **Summary:** Added `patches/header-generator@3.0.0.patch` via `pnpm-workspace.yaml` `patchedDependencies` and updated `pnpm-lock.yaml` to replace `header-generator@3.0.0`'s dynamic `require(esm)` calls (`zod` and `@apify/validations`) with static ESM imports, resolving the HTTP 503 `ERR_REQUIRE_ESM` outage across all 18 Hermes endpoints after PR #4. Also documented the 18 required Hermes endpoints in `AGENTS.md` under `Production smoke tests (Hermes endpoints)`.
- **Affected files:** `patches/header-generator@3.0.0.patch`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `AGENTS.md`, `internal_docs/changelog.md`.
- **Rationale:** Upstream PR #4 upgraded `header-generator` from `2.1.90` (CJS) to `3.0.0` (ESM). `header-generator@3.0.0/header-generator.js` called `require(fileURLToPath(import.meta.resolve('zod')))` and `require('@apify/validations')`, both ESM-only packages, causing `ERR_REQUIRE_ESM` on Vercel's Node serverless runtime (`--no-experimental-require-module`). Switching to static ESM `import { z } from 'zod'` and `import { parseArgument } from '@apify/validations'` preserves `header-generator@3.0.0` validation and the shared `zod` instance while eliminating `require(esm)`.
- **Verification:** Reproduced `ERR_REQUIRE_ESM` locally under `node --no-experimental-require-module` for both `zod@4.6.7/index.js` and `@apify/validations@1.1.4/index.js`; confirmed all 18 production endpoints currently return HTTP 503; verified `git apply --check` and `node --input-type=module --check` on the patched `header-generator.js`; verified `browserslist` remains CommonJS; ran `pnpm install --ignore-scripts --no-frozen-lockfile --lockfile-only --prefer-offline` (119ms, recorded `patch_hash` cleanly with no unrelated lockfile changes). Will verify all 18 endpoints against the Vercel preview deployment before merging.
- **Commit:** `fix(vercel): patch header-generator@3.0.0 to use static ESM imports`.

## 2026-12-26 — Sync upstream DIYgod/RSSHub (558 commits)

- **Summary:** Synchronized 558 commits from `DIYgod/RSSHub:master` (`4412dc5892..2b7d0f22a1`) onto dedicated branch `sync/upstream-2026-12-26`, incorporating upstream route updates, core improvements, and dependency upgrades (including `pnpm@12.29.0`, `hono@5.0.4`, `sanitize-html@2.19.0`, `patchright@1.66.1`, `typescript@7.1.2`).
- **Affected files:** Core route/lib files, `package.json`, `pnpm-lock.yaml`, `internal_docs/changelog.md`.
- **Upstream revision range:** `4412dc5892...2b7d0f22a1` (558 commits).
- **Conflicts resolved & retained fork invariants:**
    - Resolved `pnpm-lock.yaml` merge conflict by taking upstream and regenerating via `pnpm install --ignore-scripts --no-frozen-lockfile`.
    - Preserved `pnpm-workspace.yaml` overrides (`htmlparser2: '10.1.0'`, `'sanitize-html>htmlparser2': '10.1.0'`, `'rss-parser@3.13.0>entities': '7.0.1'`) and omitted global `dom-serializer` override so `domutils@3.2.2` resolves to CommonJS `dom-serializer@2.0.0`.
    - Preserved `package.json` (`engines.node: "^26.13.0"`, `scripts.prepare: "exit 0"`), accepting upstream `packageManager: "pnpm@12.29.0"`.
    - Preserved `vercel.json` (`installCommand: "pnpm install --ignore-scripts --no-frozen-lockfile"`), `.npmrc` (`ignore-scripts=true`), `.github/workflows/sync-fork.yml` (`if: false`), `AGENTS.md`, and custom route `lib/routes/sarvam/*`.
- **Verification:** Confirmed `pnpm install --ignore-scripts --no-frozen-lockfile` exits 0; verified `dom-serializer@2.0.0`, `entities@7.0.1`, and `htmlparser2@10.1.0` are locked in `pnpm-lock.yaml`; verified `require('rss-parser')` and `require('sanitize-html')` load cleanly under `node --no-experimental-require-module`. Local full `vercel-build` deferred to Vercel preview deployment on Node `^26.13.0` (local Node is `26.8.1`).
- **Commit:** `sync: merge 558 upstream commits from DIYgod/RSSHub:master`.

## 2026-11-30 — Add Sarvam AI full-text blog route (`/sarvam/blogs`)

- **Summary:** Added a fork-only RSSHub route for Sarvam AI's blog (`https://www.sarvam.ai/blogs`) at `/sarvam/blogs`. Parses Sarvam's native `https://www.sarvam.ai/rss.xml` feed and fetches full-text `<article>` content per post with `cache.tryGet`, defaulting to 10 items and stripping `aside`, `script`, `style`, `noscript`, copy-link buttons, and `astro-island` metadata attributes.
- **Affected files:** `lib/routes/sarvam/namespace.ts`, `lib/routes/sarvam/blogs.ts`, `internal_docs/changelog.md`.
- **Rationale:** Sarvam AI's native `rss.xml` omits full article content and recent descriptions; enriching it in the fork provides a full-text feed without conflicting with upstream `DIYgod/RSSHub`.
- **Verification:** Ran `oxfmt --check lib/routes/sarvam` (passed), `pnpm run vercel-build` (completed in 33.5s, `sarvam` registered in `assets/build/routes.js`), verified `rss-parser` and `sanitize-html` under `node --no-experimental-require-module`, and ran live handler test (`Sarvam AI Blog`, 10 items).
- **Commit:** `feat(route/sarvam): add Sarvam AI full-text blog route`.

## 2026-11-30 — Sync upstream DIYgod/RSSHub (110 commits)

- **Summary:** Synchronized 110 commits from `DIYgod/RSSHub:master` (`61f451228e..4412dc5892`), bringing in new routes (`stackoverflow-blog`, `hckrnews`, `supabase`, `chrome`, `techcrunch`, `liquidai`, `lmsys`, etc.), route fixes (`openai`, `deeplearning`, `twitter`, `theguardian`, `wallstreetcn`), performance improvements (`crypto.hash`, faster title trimming), and dependency updates.
- **Affected files:** Core route files, `lib/utils/hash.ts`, `package.json`, `pnpm-lock.yaml`, `internal_docs/changelog.md`.
- **Upstream revision range:** `61f451228e...4412dc5892` (110 commits).
- **Conflicts resolved & retained fork invariants:**
    - Resolved `pnpm-lock.yaml` conflict by taking upstream and running `pnpm install --ignore-scripts --no-frozen-lockfile`.
    - Preserved `pnpm-workspace.yaml` overrides (`htmlparser2: '10.1.0'`, `'sanitize-html>htmlparser2': '10.1.0'`, `'rss-parser@3.13.0>entities': '7.0.1'`) and omitted global `dom-serializer` override.
    - Preserved `package.json` (`engines.node: "^26.13.0"`, `scripts.prepare: "exit 0"`).
    - Preserved `vercel.json`, `.npmrc`, and `.github/workflows/sync-fork.yml`.
- **Verification:** Verified `pnpm install --ignore-scripts --no-frozen-lockfile` exits 0 and `entities@7.0.1` + `htmlparser2@10.1.0` remain locked in `pnpm-lock.yaml`.
- **Commit:** `sync: merge 110 upstream commits from DIYgod/RSSHub:master`.

## 2026-11-27 — Pin rss-parser>entities to 7.0.1 to fix Vercel runtime ERR_REQUIRE_ESM

- **Summary:** Pinned `'rss-parser@3.13.0>entities': '7.0.1'` in `pnpm-workspace.yaml` and updated `pnpm-lock.yaml`, resolving the HTTP 503 `ERR_REQUIRE_ESM` crash on routes using `rss-parser` (such as `/cloudflare/blog`) in Vercel's serverless Node.js runtime.
- **Affected files:** `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `internal_docs/changelog.md`.
- **Rationale:** `rss-parser@3.13.0` (`lib/utils.js`) is CommonJS and calls `require('entities')`. Upstream `pnpm-workspace.yaml` overrode `'rss-parser@3.13.0>entities'` to `^9.0.0`, which is ESM-only (`entities@9.0.0` has no `"require"` CommonJS export). Vercel's serverless Node runtime disables `require()` of ESM modules, causing routes that lazily import `rss-parser` to fail with `ERR_REQUIRE_ESM`. Pinning `rss-parser@3.13.0>entities` to `7.0.1` provides a dual-package `"require"` CommonJS entrypoint (`./dist/commonjs/index.js`) while leaving top-level `entities@9.0.0` and `parse5` untouched.
- **Verification:** Ran `pnpm install --ignore-scripts --no-frozen-lockfile` (`pnpm-lock.yaml` updated only `rss-parser@3.13.0>entities` to `7.0.1`); verified `require('rss-parser')`, `require('sanitize-html')`, and live `lib/routes/cloudflare/blog.ts` handler execution (`Cloudflare Blog`, 20 items) under `node --no-experimental-require-module`; ran `oxfmt --check` and Vitest suites `lib/utils/rss-parser.test.ts` (8/8), `lib/server.test.ts` (1/1), `lib/app-bootstrap.test.tsx` (1/1), `lib/middleware/parameter.test.ts` (132/132), `lib/middleware/template.test.ts` (27/27), and `lib/middleware/anti-hotlink.test.ts` (20/20).
- **Commit:** `fix(vercel): pin rss-parser entities to 7.0.1 for CommonJS compatibility`.

## 2026-11-23 — Upgrade Node engine to ^26.13.0 for Temporal API support

- **Summary:** Updated `engines.node` in `package.json` to `^26.13.0` (matching upstream) and updated `AGENTS.md`. This allows Vercel builds to run on Node.js 26 where the ECMAScript `Temporal` API is globally defined, resolving the `ReferenceError: Temporal is not defined` build failure during route compilation.
- **Affected files:** `package.json`, `AGENTS.md`, `internal_docs/changelog.md`.
- **Rationale:** Upstream RSSHub PR #23931 migrated date/time handling across the repository to native `Temporal`, which requires Node.js >=26.
- **Verification:** Verified `engines.node` configuration and alignment with upstream and Vercel Node 26 LTS support.
- **Commit:** `fix(vercel): upgrade node engine to ^26.13.0 for temporal support`.

## 2026-11-23 — Require branch and PR workflow in AGENTS.md

- **Summary:** Updated agent maintenance instructions in `AGENTS.md` to strictly require creating a dedicated branch and opening a GitHub Pull Request for all changes and upstream synchronizations. Prohibited merging or pushing directly to `master` so the owner can review and merge PRs to trigger Vercel deployments.
- **Affected files:** `AGENTS.md`, `internal_docs/changelog.md`.
- **Rationale:** Pushing directly to `master` automatically triggers a production deployment on Vercel. A branch + PR workflow allows owner review and controlled deployment.
- **Verification:** Verified `AGENTS.md` wording and consistency with repository deployment policies.
- **Commit:** `docs: require branch and PR workflow in AGENTS.md`.

## 2026-11-23 — Sync upstream DIYgod/RSSHub (102 commits) locally

- **Summary:** Synchronized 102 commits from `DIYgod/RSSHub:master` (up to `61f451228`), bringing in upstream route updates (Together AI, USCC, Facebook search, etc.), dependency bumps, and linting configuration.
- **Affected files:** Core route files, core shims, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `internal_docs/changelog.md`.
- **Upstream revision range:** `a049efac8...61f451228` (102 commits).
- **Conflicts resolved & retained fork invariants:**
    - Resolved `package.json` merge conflict to preserve `engines: { "node": "24.x" }` and `scripts.prepare: "exit 0"`.
    - Preserved `pnpm-workspace.yaml` overrides (`htmlparser2: '10.1.0'`, `'sanitize-html>htmlparser2': '10.1.0'`) and omitted broken global `dom-serializer` override.
    - Preserved `vercel.json` (`installCommand: "pnpm install --ignore-scripts --no-frozen-lockfile"` and Patchright include-files).
    - Preserved `.npmrc` (`ignore-scripts=true`) and `.github/workflows/sync-fork.yml` (`if: false`).
- **Verification:** Ran `pnpm install --ignore-scripts --no-frozen-lockfile` to update lockfile and dependencies without script execution issues; verified `findOrphanFiles` passes cleanly.
- **Commit:** `sync: merge 102 upstream commits from DIYgod/RSSHub:master`.

## 2026-11-18 — Sync upstream DIYgod/RSSHub (147 commits) & deploy to Vercel

- **Summary:** Synchronized 147 commits from `DIYgod/RSSHub:master` (up to `a049efac8`), bringing in upstream route updates, fixes, and dependencies.
- **Affected files:** Core route files, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `internal_docs/changelog.md`.
- **Upstream revision range:** `c86f1d537...a049efac8` (147 commits).
- **Conflicts resolved & retained fork invariants:**
    - Preserved `pnpm-workspace.yaml` overrides (`htmlparser2: '10.1.0'`, `'sanitize-html>htmlparser2': '10.1.0'`) and omitted broken global `dom-serializer` override to prevent runtime `ERR_REQUIRE_ESM`.
    - Preserved `package.json` (`engines: { "node": "24.x" }` and `scripts.prepare: "exit 0"`).
    - Preserved `vercel.json` (`installCommand: "pnpm install --ignore-scripts --no-frozen-lockfile"` and Patchright include-files).
    - Preserved `.npmrc` (`ignore-scripts=true`) and `.github/workflows/sync-fork.yml` (`if: false`).
- **Commit:** `sync: merge 147 upstream commits from DIYgod/RSSHub:master`.

## 2026-11-12 — Sync upstream DIYgod/RSSHub (74 commits) & deploy to Vercel

- **Summary:** Synchronized 74 commits from `DIYgod/RSSHub:master` (up to `c86f1d537`), bringing in new and updated routes (`asus`, `groq`, `mistral`, `polymarket`, `aljazeera`, etc.) and dependency updates.
- **Affected files:** 66 files across `lib/routes/*`, `package.json`, `pnpm-lock.yaml`, `internal_docs/changelog.md`.
- **Upstream revision range:** `301009ce2...c86f1d537` (74 commits).
- **Conflicts resolved & retained fork invariants:**
    - Resolved `package.json` merge conflict to preserve `engines: { "node": "24.x" }` and `scripts.prepare: "exit 0"`.
    - Preserved `pnpm-workspace.yaml` overrides (`htmlparser2: '10.1.0'`, `'sanitize-html>htmlparser2': '10.1.0'`) and omitted broken global `dom-serializer` override to prevent runtime `ERR_REQUIRE_ESM`.
    - Preserved `vercel.json` (`installCommand: "pnpm install --ignore-scripts --no-frozen-lockfile"` and Patchright include-files).
    - Preserved `.npmrc` (`ignore-scripts=true`) and `.github/workflows/sync-fork.yml` (`if: false`).
- **Verification:** Verified `pnpm install --ignore-scripts --no-frozen-lockfile` completes in 6ms; `npm run build:routes` and `tsdown` generate 4480+ routes cleanly; and `server.mjs` loads without error in production mode under `--no-experimental-require-module`.
- **Commit:** `sync: merge 74 upstream commits from DIYgod/RSSHub:master`.

## 2026-11-12 — Remove dom-serializer override to fix Vercel runtime ERR_REQUIRE_ESM

- **Summary:** Removed global `dom-serializer: '^3.1.1'` override from `pnpm-workspace.yaml` and regenerated `pnpm-lock.yaml`, resolving runtime `ERR_REQUIRE_ESM` where CommonJS `domutils@3.2.2` failed to `require('dom-serializer')`.
- **Affected files:** `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `internal_docs/changelog.md`.
- **Rationale:** Upstream included a global override `dom-serializer: '^3.1.1'`, which forced transitive CommonJS dependencies like `domutils@3.2.2` (used by `htmlparser2@10.1.0` and `sanitize-html`) to resolve `dom-serializer` to the pure ESM v3.1.1. In Vercel's Node.js serverless runtime, `require('dom-serializer')` inside `domutils/lib/stringify.js` failed with `ERR_REQUIRE_ESM`. Removing the global override allows `domutils@3.2.2` to resolve to `dom-serializer@2.0.0` (CommonJS) while `domutils@4.0.2` naturally resolves to `dom-serializer@3.1.1` (ESM).
- **Verification:** Verified `domutils@3.2.2/lib/stringify.js` and `server.mjs` load in production mode without `ERR_REQUIRE_ESM` under `--no-experimental-require-module`.
- **Commit:** `fix(vercel): remove dom-serializer override to restore dom-serializer 2.0.0 for domutils 3.2.2`.

## 2026-11-12 — Pin htmlparser2 10.1.0 in pnpm-workspace.yaml to fix Vercel runtime ERR_REQUIRE_ESM

- **Summary:** Pinned `htmlparser2: '10.1.0'` in `pnpm-workspace.yaml` overrides and updated `pnpm-lock.yaml`, resolving runtime `ERR_REQUIRE_ESM` inside Vercel's Serverless Function environment.
- **Affected files:** `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `internal_docs/changelog.md`.
- **Rationale:** While Vercel build succeeded with `htmlparser2@12.0.0`, the runtime serverless environment failed on invocation because `sanitize-html` uses CommonJS `require('htmlparser2')`, which throws `ERR_REQUIRE_ESM` when `htmlparser2` is ESM (v12). Under pnpm v12, overrides must be declared in `pnpm-workspace.yaml`. Declaring `htmlparser2: '10.1.0'` here ensures pnpm correctly installs the CommonJS version and resolves its lockfile entries without `ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY`.
- **Verification:** Verified `pnpm install --ignore-scripts --no-frozen-lockfile` succeeds in 22ms and `pnpm-lock.yaml` cleanly records `htmlparser2@10.1.0` package and snapshot resolutions.
- **Commit:** `fix(vercel): pin htmlparser2 10.1.0 in pnpm-workspace.yaml to fix runtime ERR_REQUIRE_ESM`.

## 2026-11-09 — Sync upstream DIYgod/RSSHub & fix Vercel pnpm-lockfile dependency error

- **Summary:** Synchronized 6 commits from `DIYgod/RSSHub:master` (up to `301009ce2`), merged cleanly into `master`, and resolved the Vercel deployment failure (`BUILD_UTILS_SPAWN_1` / `ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY`) by regenerating `pnpm-lock.yaml` to align `htmlparser2: 12.0.0` with `pnpm-workspace.yaml`.
- **Affected files:** `pnpm-lock.yaml`, `internal_docs/changelog.md`, and upstream route files (`lib/routes/bilibili/*`, `lib/routes/lvshunmuseum/*`, `lib/routes/smzdm/*`, `lib/routes/the-decoder/*`, etc.).
- **Rationale:** Previous Vercel build failed on `pnpm install --ignore-scripts --no-frozen-lockfile` because `pnpm-lock.yaml` had snapshot references pointing to `htmlparser2: 10.1.0` without a corresponding package definition. Under pnpm v12, `pnpm.overrides` inside `package.json` is ignored, and upstream's `pnpm-workspace.yaml` pins `htmlparser2: ^12.0.0`. Node 24 supports synchronous ESM `require()` properly, eliminating the historical need for `htmlparser2: 10.1.0`.
- **Upstream revision range:** `621561d0c...301009ce2` (6 commits).
- **Conflicts resolved & retained fork invariants:**
    - Merge completed cleanly with no conflicts.
    - Retained `vercel.json` (`installCommand: "pnpm install --ignore-scripts --no-frozen-lockfile"` and Patchright include-files).
    - Retained `.npmrc` (`ignore-scripts=true`).
    - Retained `.github/workflows/sync-fork.yml` (`if: false`).
    - Retained Node `24.x` engine and prepare `exit 0` in `package.json`.
- **Verification:** Verified `pnpm install --ignore-scripts --no-frozen-lockfile` exits 0 cleanly in 25ms; verified `build:routes` generates full route registry; verified `require('sanitize-html')` loads without error.
- **Commit:** `sync: merge upstream changes from DIYgod/RSSHub & fix lockfile for Vercel`.

## 2026-11-05 — Sync upstream DIYgod/RSSHub & fix Claude blog route

- **Summary:** Synchronized 141 commits from `DIYgod/RSSHub:master` (up to `8f4fd4356`), resolving the broken `/claude/blog` route while preserving all fork-specific Vercel deployment invariants.
- **Affected files:** `lib/routes/claude/blog.ts`, `package.json`, `pnpm-lock.yaml`, and 160+ upstream route/lib files.
- **Rationale:** The `/claude/blog` route was throwing `Article content was not found` on Anthropic research articles (e.g. `/research/formal-verification`) due to Anthropic's October 2026 hashed CSS class changes. Upstream commit `9601f8ba7` resolved this by adding the `article > div > div[class$="_body"]` selector.
- **Upstream revision range:** `3afc108d0...8f4fd4356` (141 commits).
- **Conflicts resolved & retained fork invariants:**
    - Resolved merge conflict in `package.json` to incorporate upstream `magpie` configuration while retaining fork-specific `prepare: "exit 0"`, Node `24.x` engine, and `htmlparser2: "10.1.0"` overrides.
    - Retained `vercel.json` (`installCommand: "pnpm install --ignore-scripts --no-frozen-lockfile"`).
    - Retained `.npmrc` (`ignore-scripts=true`).
    - Retained `.github/workflows/sync-fork.yml` (`if: false`).
    - Retained `pnpm-lock.yaml` pins for `htmlparser2: 10.1.0`.
- **Verification:** Validated `package.json` JSON structure, confirmed `git diff upstream/master HEAD` reflects only intended fork customizations, verified merge commit `d8c4cca0e`, and checked working tree status.
- **Commit:** `docs: record upstream sync in changelog`.

## 2026-11-05 — Establish agent change-log convention

- **Summary:** Added a mandatory internal change-log process for future repository changes.
- **Affected files:** `AGENTS.md`, `internal_docs/changelog.md`.
- **Rationale:** Preserve concise maintenance context across agents, especially for fork-specific Vercel and upstream-sync decisions.
- **Verification:** Confirmed the files are present and `git diff --check` passes.
- **Commit:** `docs: add agent change log`.
