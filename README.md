# Tangent

*Every idea has another tangent.*

Tangent is a Socratic, lesson-first learning app. It has 46 researched topics on how minds, choices and societies work, from game theory and loss aversion to the history of metallurgy. Each topic is a short lesson that teaches before it tests. The lesson starts with a concrete situation and gives a plain explanation with an analogy. Then it walks through a worked example, has you do a hands-on activity, and only then asks a question. Every wrong answer names the misconception behind it.

- **Narrated lessons.** Every screen can be read aloud, with each word highlighted as it is spoken. Click a word to play from there, and choose 1×, 1.25× or 1.5× speed. The audio is pre-baked and ships in the repo, so it works offline.
- **Tap-to-define glossary.** Words a lesson assumes you know are underlined. Tap one for a one- or two-sentence definition with a source.
- **Dig-deeper trails.** Optional side questions with short, cited answers, so curiosity never derails the lesson.
- **Cited research behind every lesson.** Each topic has a full report in `reports/`, readable from the lesson recap.
- **Spaced review.** First-try answers feed a review queue of the lessons' own checks.
- **Optional study chat.** Highlight any text and ask about it. The answer comes from a research agent ([opencode](https://opencode.ai) driving a model through [OpenRouter](https://openrouter.ai)) that can read the reports and the web.
- **MCP server.** Coding agents can pull any concept's key points, checks and sources, ask the study chat a follow-up question on the operator's behalf (`ask_tutor`), and build a module through the studio on their behalf (`build_module`, `get_build`, `cancel_build`).
- **Accounts (optional).** Sign-in via [GoTrue](https://github.com/supabase/auth) syncs progress across devices.

Everything except the chat, accounts and MCP server is a static site with no dependencies.

## Quick start

### Static (lessons, narration, review — no server code)

```sh
python3 -m http.server 8765 --bind 127.0.0.1    # or ./start.sh
```

Open <http://127.0.0.1:8765>. Progress is kept in the browser's local storage. Fonts are self-hosted, and nothing is fetched from a CDN or sent anywhere.

### Full (Go server: accounts, progress sync, study chat, MCP)

The server is in `server/` and needs Go 1.25+. It serves the static app and adds the `/api/*` routes:

```sh
cd server
GOTRUE_JWT_SECRET=$(openssl rand -hex 32) STATIC_DIR=.. go run .
```

With only that set, the server runs the app with sign-in, sync and chat reported as unavailable. Turn on each feature with the variables below. There are two container images, both built from the repo root:

```sh
docker build -f server/Dockerfile       -t tangent-web .     # the static app + the Go server (ports 8080, 8090, 8092)
docker build -f server/Dockerfile.agent -t tangent-agent .   # opencode serve + the reports, for the study chat (port 4096)
```

Some pieces are not in this repo: a GoTrue instance and a Postgres database (for accounts and sync), an OpenRouter key (for chat), and an optional speech-to-text service (for dictation). `tests/accounts/compose.yaml` shows a working GoTrue + Postgres setup, though its settings are for tests only.

## Configuration

All configuration is environment variables on the Go server. Everything is optional except `GOTRUE_JWT_SECRET`.

| Variable | Default | Purpose |
|---|---|---|
| `LISTEN` | `:8080` | App port: the static app, `/api/*`, `/auth/v1/*`, `/healthz`. |
| `STATIC_DIR` | `.` (image: `/srv/app`) | Directory of web files to serve. |
| `SITE_URL` | unset | Public origin, e.g. `https://tangent.example`. When set, `index.html`'s `og:image` is served as an absolute URL (link previews need one), and the chat's OpenRouter calls send `HTTP-Referer: <SITE_URL>/` (app attribution). When unset, `og:image` stays root-relative and no referer is sent. Must be an `http(s)` URL without a query or fragment. |
| `GOTRUE_JWT_SECRET` | **required** | HS256 secret shared with GoTrue, at least 32 bytes. Every `/api/*` route verifies a GoTrue access token. |
| `JWT_AUD` / `JWT_ISSUER` | `authenticated` / unset | Expected token audience and (optional) issuer. |
| `GOTRUE_URL` | unset | Internal GoTrue URL. `/auth/v1/*` forwards an allowlist of user endpoints to it. Unset: sign-in answers 503. |
| `DATABASE_URL` | unset | Postgres for progress sync and user modules (schema `rh`, migrated on start). Unset: sync and modules unavailable. |
| `OPENCODE_URL`, `OPENCODE_SERVER_PASSWORD` | unset | The chat agent (`server/Dockerfile.agent`). Unset: chat unavailable. |
| `AGENT_WORKSPACE` | `/data/workspace` | The agent's working directory, as passed to opencode. |
| `TURN_DEADLINE` | `15m` | Maximum duration of one chat turn. |
| `BUILD_DEADLINE` | `45m` | Maximum duration of one module-studio (build) turn (`server/studio.go`); a studio turn that hits it is interrupted and its build ends as `failed`. |
| `BUILD_IDLE_TIMEOUT` | `20m` | A module build left open between studio turns (the agent stopped to ask something) holds the instance build lock, pausing the study chat and MCP `ask_tutor` (whether the build was started in the app or by MCP `build_module`). With no studio turn running and no activity (a studio turn ending, an agent tool call, a model call through the LLM proxy) for this long, the backend closes it as `idle` (checked every quarter of the timeout, at most every minute) and the studio says so on its next open. Never while a studio turn runs. One ticker per process: assumes the single-replica `Recreate` Deployment. |
| `LLM_LISTEN` | unset | Port of the LLM proxy, the agent's only route to a model (e.g. `:8090`). It needs `OPENROUTER_API_KEY` and `LLM_PROXY_TOKEN`. |
| `OPENROUTER_API_KEY` | unset | The real model key. It stays in this server and never reaches the agent. |
| `LLM_PROXY_TOKEN` | unset | What the agent presents to the proxy as its "API key". |
| `LLM_UPSTREAM` / `LLM_MODEL` | `https://openrouter.ai/api/v1` / `openai/gpt-6-luna` | Upstream and the one model the proxy allows (it is pinned whatever the agent asks for). |
| `BUILD_CAP_USD` | `5` | Hard spend cap per module build, enforced by the LLM proxy's ledger (`server/budget.go`): each call during a build reserves an upper bound of its cost (input ≤ request bytes + template overhead, output clamped via `max_tokens`); the first call that does not fit gets HTTP 402, ends the build as `over_budget` and latches further calls to 402 until cleared. Needs `DATABASE_URL`. |
| `PRICE_REFRESH` | `1h` | How often model prices are re-fetched from `LLM_UPSTREAM/models`. Until they load, no build can start. |
| `REVIEW_MODEL` | unset | The model the module reviewer calls (`module_review`, billed to the build); it must be priced too. Unset: the pinned `LLM_MODEL` reviews. |
| `AGENT_TOOLS_TOKEN` | unset | Turns on the module-builder MCP endpoint `/agent/mcp` on `LLM_LISTEN` (`server/agenttools.go`): at least 16 characters, sent by the agent as a bearer token, and different from `LLM_PROXY_TOKEN` and `MCP_TOKEN`. Needs `DATABASE_URL` and `LLM_LISTEN`; the server refuses to start if the validator below cannot run. |
| `MODULE_VALIDATOR_DIR` | `/srv/validator` | `lib/validate-module.mjs`, `lib/lesson-validator.mjs`, `app.js`, `lesson-engine.js` and the generated `static-slugs.txt` (the image builds it). |
| `NODE_BIN` | `node` (image: `/nodejs/bin/node`) | The node binary that runs the module validator. |
| `STT_URL`, `STT_TOKEN` | unset | Speech-to-text service for chat dictation (`POST /api/stt`). Unset: no dictation. |
| `CHAT_ALLOWED_USERS` | unset | Comma-separated GoTrue user ids allowed to chat. See [Chat privacy](#chat-privacy). |
| `LEGACY_THREADS_USER` | unset | The user id that owns pre-account chat threads and whose Q&A the MCP server exposes. |
| `MCP_TOKEN` | unset | Turns on the MCP server (at least 16 characters, sent as a bearer token). |
| `MCP_LISTEN` | `:8092` | MCP port; it must differ from `LISTEN` and `LLM_LISTEN`. |
| `STUDY_INDEX` | `/srv/mcp/study-index.json` | The exported study index (built in the image). The MCP server and the chats about [claims](#side-sections) read it. |

The book variables (`BOOK_*`, `EMBED_MODEL`) are in [Books](#books). `server/readme_env_test.go` fails when a variable the server reads is missing from these tables, or a table names one it does not read.

The agent image itself needs `OPENCODE_CONFIG_CONTENT` (opencode config: the provider is the server's LLM proxy), `OPENCODE_SERVER_PASSWORD`, `LLM_PROXY_TOKEN` and a writable `/data`. See the header of `server/Dockerfile.agent`.

## Architecture

```
browser ── static app (index.html, app.js, lesson-engine.js, lesson-kit.js, narration-player.js, …)
   │         lessons/<slug>.js  reports/<slug>.md  narration/out/  assets/
   │
   └── Go server (server/) ── /auth/v1/* ──► GoTrue (accounts)
          │                ── /api/progress ──► Postgres (progress sync)
          │                ── /api/modules ──► Postgres (the learner's own modules, read + delete; modules.js)
          │                ── /api/chat, /api/stream ──► opencode agent (server/Dockerfile.agent)
          │                                                  │
          ├── LLM proxy (LLM_LISTEN) ◄─────────────────────────┘ model calls ──► OpenRouter
          └── MCP server (MCP_LISTEN; read-only except ask_tutor → the operator's chat thread, build_module / cancel_build → their studio)
```

- **App**: plain HTML, CSS and JavaScript with no build step and no npm dependencies. `app.js` holds the topic registry and the home screen. `lesson-engine.js` renders lessons from data, and `lesson-kit.js` provides the interactive activities (simulator, sorter, stepper, compare, sampler, payoff matrix, pathway lab).
- **Content**: one file per topic in `lessons/<slug>.js`, with its report in `reports/<slug>.md` and its research notes in `research_notes/`. The infographics are in `assets/infographics/`, with copy and alt text in `infographic-data.js`.
- **Server**: `main.go` (routes, config), `auth.go` (JWT checks), `gotrue_proxy.go`, `progress.go` (merge + store), `hub.go`/`opencode.go`/`threads.go` (chat), `claim_chat.go` (chats about claims), `chatgate.go`, `llmproxy.go`, `stt.go`, `mcp.go`, `mcp_tutor.go` (`ask_tutor`) and `mcp_build.go` (`build_module`, `get_build`, `cancel_build`). The server applies a strict CSP (`script-src 'self'`).
- **Progress merge**: `server/progress.go` and `progress-merge.js` implement the same commutative, idempotent merge. Both are pinned to `tests/fixtures/progress-merge-vectors.json`, so racing devices converge.

## Adding a lesson

1. Add the topic to `app.js` (`topics`: slug, title, category, collections, related).
2. Write `reports/<slug>.md`, a cited research report. Every lesson claim must be grounded in it.
3. Write `lessons/<slug>.js` (`window.lessonData['<slug>'] = { … }`) and load it from `index.html`. The schema is documented at the top of `lesson-data.js`: a running scenario, 3–4 concepts (hook, explanation, analogy, worked example, check, retry check), activities, a transfer question and a recap, plus the optional `glossary` (`[[term]]` markers) and per-concept `trails`.
4. Run `node tests/validate-lessons.mjs --only <slug>`. It enforces the schema, word caps, one correct option per check, feedback and a named misconception on every wrong option, activity data, glossary and trail rules, and narration-id uniqueness.
5. Narration (optional): the shipped audio covers the existing lessons. A new or edited line shows as stale in `node tests/validate-narration.mjs` until it is re-baked (see [Narration](#narration)).

## Side sections

A side section holds material that belongs beside the library, not in it. It is listed in `sections-data.js` and shown by `sections.js`, with its files in `sections/<slug>/`. Its lessons are not in `topics`, so they don't appear in the grid, sidebar, search, trails, lesson count or review reminder, or in the MCP tools `list_topics` and `search`. The home page has one line for it, above the footer. Its address is `#<section>`, `#<section>/<claim>` opens one claim, and `#<section>/<claim>/ask` opens the claim with its chat.

**Chat with a claim.** Each claim has its own study-chat thread per account, opened with "Ask about this claim" or by highlighting text inside the claim. The thread's slug is `claim--<claim id>`; modules may not use that prefix. The server builds the prompt from its own study index (`server/claim_chat.go`) and ignores any claim text the browser sends, so `STUDY_INDEX` must load even when the MCP server is off. If it does not, chats about claims are refused.

The prompt names the claim's *source modules*, at most four, each with the reason it was picked:

1. Topics whose lesson or report cites one of the claim's own source pages.
2. The section's lesson, when it teaches the claim or cites one of its sources. The agent image does not contain that lesson's report, so the prompt quotes the passages on those sources.
3. Topics where one idea shares the statement's subject words, found with the index search. The prompt calls these related reading, not sources. A single shared word is never enough.

The agent can end with a suggested resolution (keep, reword or drop), but it can't change a claim.

A claim may carry `met: {order, stop, chapter, quests}`, which says where in the game a player first meets it. When any claim has it, the page offers "In play order" beside the evidence filter.

**Amberstory field notes** (`#amberstory`) holds the sourced claims behind the game [Amberstory](https://github.com/ZacxDev/Amberstory) and one lesson, *Everything but the metal*. `sections/amberstory/claims.json` is written by the game's own ledger. To update it, run this in the game repo:

```sh
npm run claims:export -- <this repo>/sections/amberstory/claims.json
```

`tests/sections-unit.mjs` then fails if a claim the lesson uses is no longer supported. Side-section lessons have no narration or infographic.

## Narration

Lessons are narrated in "voice D", a designed synthetic voice (Qwen3-TTS voice design, not a recording or clone of any real person). Clips are WebM/Opus (Safari 17.4+; browsers without Opus show no Listen bar) with per-word timings in `narration/out/`. `narration/manifest.json` maps each narration id to its clip and a `clipKey`. The `clipKey` is a sha256 over every synthesis input, so changing one word makes exactly that clip stale.

**The shipped audio works without any of the tooling below.** You only need it to re-bake a line whose text changed:

- `node narration/pipeline.mjs plan` lists stale lines. It needs nothing external.
- `node narration/pipeline.mjs run --only <slug,...>` bakes stale lines, transcribes each clip with faster-whisper, re-bakes any clip that drops or repeats a word, and then writes the Opus files, timings, manifest and `narration/qa-report.json`. This needs an external **Qwen3-TTS bake runner** that is not part of this repo. Point `RH_BAKE_RUNNER_DIR` at a directory containing its `ad/bake.mjs` (the contract is in `narration/lib/bake-config.mjs`), and set `RH_BAKE_KUBECONFIG` and `RH_BAKE_NODE` to the cluster and GPU node to bake on. There are no defaults. `RH_NARRATION_WORK` (default `/tmp/rh-narration-work`) holds the intermediate files.

## Tests

No npm dependencies. `tests/run.sh` runs everything: it serves the checkout on `RH_PORT` (default 8766) unless `RH_BASE_URL` points at a running server.

| Suite | What it checks |
|---|---|
| `node tests/validate-lessons.mjs` | Every lesson against the schema and content rules (the rules themselves: `lib/lesson-validator.mjs`). |
| `node tests/module-validator-unit.mjs` | The user-module gate `lib/validate-module.mjs` (closed schema, module policy, stdin/stdout CLI contract). |
| `node tests/depth-validator-unit.mjs` | Proves each glossary / trail validator rule fires. |
| `node tests/validate-narration.mjs [--require-all]` | Every narrated line has an up-to-date clip, matching timings and intact audio. |
| `node tests/narration-unit.mjs` | Text-to-speech normalisation, alignment, clip keys, bake configuration. |
| `node tests/validate-brand.mjs` | WCAG contrast of every token pair in both themes, no stray colour literals, icons, manifest, `index.html` wiring. |
| `node tests/sections-unit.mjs` | Side sections stay out of the library, their claims are sound, and their lessons rest only on supported claims. |
| `node tests/image-context.mjs` | What the web image actually serves (replays `server/Dockerfile`'s file stage). |
| `node tests/progress-unit.mjs`, `lesson-resume-unit.mjs`, `export-study-unit.mjs`, `sidebar-loop-unit.mjs` | Progress merge, resume, the MCP study export, the sidebar loop. |
| `go test ./...` (in `server/`) | Auth and the route ledger, the GoTrue allowlist, merge, chat, LLM proxy, `SITE_URL`, MCP. A real throwaway Postgres is used when `initdb`/`pg_ctl` are on `PATH` (or `RH_TEST_DATABASE_URL`). |
| `tests/e2e_*.py` (Playwright, Python) | Lessons end to end, lesson-first navigation, narration playback and sync, brand, depth popovers, study chat (fake agent), accounts (real GoTrue + Postgres via docker; `RH_SKIP_ACCOUNTS=1` skips them). |

For example, to run one e2e suite against a static server:

```sh
python3 -m http.server 8902 --bind 127.0.0.1 &
RH_BASE_URL=http://127.0.0.1:8902 python3 tests/e2e_lessonfirst.py   # needs `pip install playwright` + browsers
```

## MCP server

When `MCP_TOKEN` is set, the server serves an [MCP](https://modelcontextprotocol.io) server (Streamable HTTP, stateless) at `/mcp` on `MCP_LISTEN`. Every request needs `Authorization: Bearer <MCP_TOKEN>`.

The same listener serves the owner API at `/owner/` (`server/owner.go`) when `LEGACY_THREADS_USER` and the chat are configured, with the same token. It lets the operator's own tools embed the chat about a [claim](#side-sections): `health`, `threads`, `stream`, `chat`, `stop` and `stt` behave like their `/api` namesakes and act as that user. Only claim threads (`claim--<id>`) are served. POST requests need `X-RH-Chat: 1`.

| Tool | Returns |
|---|---|
| `list_topics()` | Every topic and every published module (built in the app's module studio) of `LEGACY_THREADS_USER`: slug, `kind` (`"topic"` or `"module"`), title, category, one-sentence summary, concept ids and titles. |
| `search(query, limit?)` | Ranked hits over titles, concepts, glossary terms and trail questions, and a module's report text (`kind:"report"`). A hit in a module has `module:true`. |
| `get_concept(topic, concept?)` | One concept's takeaway, explanation, worked example, misconceptions, checks, glossary, trails and sources. Without `concept`, a digest of the topic. |
| `get_report(topic)` | The topic's (or module's) full cited report. |
| `list_claims(query?, verdict?, domain?, limit?)`, `get_claim(id)` | Claims from the [side sections](#side-sections), with their evidence verdicts, quotes and sources. A side section's lesson is available through `get_concept` and `get_report` by its exact slug. With a database and `LEGACY_THREADS_USER`, also that user's [grounded claims](#grounding) (id `<domain>/<id>`; `domain` lists one domain only). |
| `put_claims(domain, claims[])`, `export_claims(domains[])`, `check_grounding(facts, bindings, domains?)` | The [grounding](#grounding) claim store. `put_claims` is a write tool (no LLM, no spend). Offered with a database and `LEGACY_THREADS_USER`. There is no review tool: the review mark is set only in the web app. |
| `list_conversations()`, `get_conversation(topic, limit?)` | `LEGACY_THREADS_USER`'s own study-chat Q&A (a turn asked through `ask_tutor` carries `"via":"agent"`). `topic` also takes a claim id. Offered only when that user and `OPENCODE_URL` are set. |
| `ask_tutor(topic, question, concept_id?, wait_seconds?)` | **Write tool.** Asks the study-chat tutor a follow-up question on the operator's behalf. Offered under the same conditions as the conversation tools. |
| `build_module(request, wait_seconds?)` | **Write tool; spends up to `BUILD_CAP_USD` per module.** Sends `request` to the module studio as `LEGACY_THREADS_USER`: starts their build, or continues the open one. Offered under the same conditions as `ask_tutor`, plus a database (the build ledger). |
| `get_build(build_id?)` | Read-only. The operator's current (else last) build: status, stage, spend and cap, bound slug, the studio thread's latest messages, the published module. |
| `cancel_build()` | **Write tool.** The studio's cancel (the same code as `POST /api/studio/cancel`). |

Every tool is read-only except `ask_tutor`, `build_module`, `cancel_build` and `put_claims`. `ask_tutor` starts a chat turn in `LEGACY_THREADS_USER`'s own thread for the topic. The exchange appears in the app's sidebar, marked "Asked by an agent", and in `get_conversation`. It spends the operator's LLM budget like any chat turn.

- `topic` must be an exact slug, or a claim id from `list_claims`: the question then runs in that claim's own thread, without a `concept_id`. `question` may be up to 2000 characters. `concept_id` is optional and must be one of that topic's concept ids; when given, the tutor gets the study context the app sends from that concept's "How it works" screen.
- The tool waits up to `wait_seconds` (default 120, max 600) and returns `{status:"done", topic, turn_id, answer, sources}`. If the turn is still running at that point, it returns `{status:"running", topic, turn_id}` and the turn carries on; `get_conversation(topic)` shows it as `pending` and then as the last turn.
- It refuses rather than queues, each with its own error: a turn already running in that thread, chat unavailable (agent not connected, or the [chat gate](#chat-privacy) closed or not admitting `LEGACY_THREADS_USER`), a module build in progress, or the LLM proxy's budget latch set. Bad arguments are refused before anything is sent.

`build_module` posts `request` (up to 4000 characters) as a studio turn in `LEGACY_THREADS_USER`'s own studio thread, through the same `hub.StartTurn` admission as the app's studio panel, marked `via:"agent"` (the builder's prompt says an agent sent it). So everything about a studio build applies unchanged: one build at a time, the `BUILD_CAP_USD` cap, `BUILD_DEADLINE` per turn, `BUILD_IDLE_TIMEOUT`, the build events, and the build lock (while it is open, `ask_tutor` and the study chat are refused).

- By default it returns at once with `{status:"running", build_id, turn_id}`. With `wait_seconds` (max 600) it waits for the turn to end and returns the build's state with the builder's `reply`. `awaiting_reply` means the turn ended with the build still open (the builder usually asked something; answer with another `build_module`). `published` carries `module {slug, title}`. `failed`, `over_budget`, `cancelled` and `idle` mean it ended without publishing.
- It refuses rather than queues, each with its own error: a studio turn already running, another chat turn running, another user's build running, the budget latch set, model prices not loaded, the ledger unreadable, or chat unavailable.
- `get_build` and `cancel_build` act only on that user's builds. Another user's running build shows as `other_build_running:true`.

The study data is exported at image build time by `tools/export-study.mjs`. Modules are not in that export: with `DATABASE_URL` and `LEGACY_THREADS_USER` set, the server reads that user's PUBLISHED modules from Postgres on every call (`server/mcp_modules.go`), so a module built or deleted while it runs shows or disappears on the next call. Drafts and other users' modules never appear. Every tool that takes a `topic` (including `get_conversation` and `ask_tutor`, whose module thread is the one the app's sidebar uses on that module's page) accepts a module slug, and a module's lesson is served in the same shapes as a topic's (`get_concept` adds `module:true`). A module never shadows a built-in topic or side-section lesson with the same slug: the built-in one wins. Without a database or that user, the tools serve the built-in topics only.

To connect Claude Code:

```sh
export TANGENT_MCP_TOKEN=…   # the server's MCP_TOKEN
claude mcp add --transport http tangent http://<host>:8092/mcp --header 'Authorization: Bearer ${TANGENT_MCP_TOKEN}'
```

The single quotes make Claude Code store `${TANGENT_MCP_TOKEN}` and expand it at connect time, so the token is never written into its config.

## Grounding

One claim store and one deterministic checker for every project that ships claims (design and the
decisions taken while building it: `claudedocs/grounding-design.md`). The claims live in Postgres
(`rh.ground_claims`, `server/ground_store.go`), owned by `LEGACY_THREADS_USER`; the checker is the pure
package `server/ground`; projects check offline against a committed, hashed `claims.lock.json`.

- `put_claims(domain, claims[])` upserts claims (§4 objects); each is written or refused on its own with
  the reason: a `fact`/`convention` needs a ground or cite and a verdict, `fiction` has no verdict, an
  `abstraction` may have one or none, `supported` needs ≥2 distinct source URLs, every ground must
  resolve (a built-in topic slug, which wins on a shared slug, else a published module of the owner;
  side-section lessons are not topics; the path an explain paragraph, glossary definition or trail
  answer only; the quote at least 20 characters, verbatim in the lesson text at that path or, for a
  module, in a stored source the module cites for it; a topic ground's URLs are the sources of the
  concept holding the path),
  the `form` must parse, and `if_version` must match. A content change bumps `version` and
  clears `reviewed`; an identical put writes nothing.
- The review mark is set ONLY in the web app, under the operator's own session: the page `claims.html`
  (linked from the home footer; `claims.js`) lists the signed-in user's claims by domain with their
  evidence and version, and saves a review with `POST /api/ground/review {domain, id, reviewed, note?,
  if_version}` (`X-RH-Chat: 1`; 200 `{id, reviewed, version}`; 409 `{error, version}` when the claim
  changed since it was shown). `GET /api/ground/claims[?domain=]` returns `{claims: [...]}`. MCP and
  the owner API cannot set it: agents share their tokens.
- Deep links into the review page (the Amberstory Atlas links here to have one claim reviewed):
  `claims.html?claim=<domain>/<id>` opens scrolled to that claim, highlighted and focused, its review
  form working as usual; `claims.html?domain=<domain>` lists only that domain; the two combine
  (`claims.html?domain=peppers&claim=peppers/heat-order`). A malformed value is ignored; a claim that is
  not in the list is named in the page's message.
- `export_claims(domains[])` returns the lock (`{schema, source, domains, sha256, claims}`, each ground's
  `status` computed at read time); `check_grounding(facts, bindings, domains?)` runs the checker against
  the live claims and returns exactly the CLI's `check --json` report.

The CLI (`server/cmd/tangent-ground`, `go run github.com/ZacxDev/tangent/server/cmd/tangent-ground@<sha>`):

```sh
tangent-ground pull  --domain peppers --out ground/claims.lock.json   # export_claims over MCP; verifies the hash
tangent-ground check --lock ground/claims.lock.json --facts facts.json --bindings ground/bindings.json [--json]
tangent-ground lint  --facts facts.json --bindings ground/bindings.json   # schema only
```

Findings sort by (severity, claim, subject, code); the same inputs give byte-identical output. A bound
`fact` with verdict `unsupported` FAILS (`weak-evidence`); with verdict `disputed` it WARNS (`disputed`). Exit 0:
no fail; 1: at least one fail; 2: bad input (usage, schema, a hand-edited lock, an unreadable file, a
failed pull). Only `pull` uses the network, configured by:

| Variable | Default | Meaning |
|---|---|---|
| `TANGENT_MCP_URL` | none (required) | The Tangent MCP endpoint `pull` calls (`tools/call` of `export_claims`), e.g. `https://tangent.example/mcp`. Unset, `pull` exits 2. |
| `TANGENT_MCP_TOKEN_FILE` | `~/.config/tangent/mcp-token` | File holding the MCP bearer token (the server's `MCP_TOKEN`). The token is read from it, never passed in argv and never printed. |

## Books

The lesson's **Books** panel (`books.js`) and the operator MCP keep a shelf of books mapped to the lessons. Design, measurements and decisions: `claudedocs/book-mapping-design.md`.

- **Catalogue data comes from the backend, never the agent** (`server/bookclient.go`): Open Library (identity), the Library of Congress (subject headings, chapter lists) and Crossref (academic chapter lists), over a fixed host allowlist with an anonymous User-Agent (`Tangent-book-client/1`, no contact), spaced per host (LoC: one call every 6 s, and a breaker that pauses every LoC call for an hour after any failure). Every response read is stored in `rh.book_source_docs`; every chapter row quotes the stored document it came from.
- **Refresh on view**: a record older than 90 days is refetched in the background when a book or the shelf is viewed (one at a time, at most one a minute, never while the LoC breaker is open); the view never waits. A refresh that cannot reach LoC keeps the stored record (`server/bookrefresh.go`).
- **Attribution**: each book shows "Data: …" naming the catalogues its shown data came from (the UI and `get_book`).
- **Mapping** ($0): subject-heading anchors (`lib/topic-anchors.json`), words and embeddings give each linked topic a chapter × concept matrix. A concept no chapter shows is "not visible in the table of contents", never "not covered".
- **The judge** (on request only, billed): "Resolve unclear matches" / `judge_book` asks an LLM about each chapter's unclear cells, then its two closest cells by meaning that the scorer left at none (only while the run's worst case fits the cap). Every verdict must quote the chapter and the concept verbatim or it is dropped. One run per book at a time (a second gets 409 / an error), one book job capped at `BOOK_JOB_CAP_USD`, never a module build.
- **MCP**: `find_books`, `add_book`, `get_book`, `book_gaps`, `judge_book` (only `add_book` and `judge_book` write; only `judge_book` spends).
- **Tools**: `node tools/check-anchors.mjs` checks every crosswalk anchor id against the recorded id.loc.gov answers (offline); `--online` asks id.loc.gov again (one HEAD every 6 s, about 12 minutes) and lists drifted ids (exit 1). `tools/crosscheck-books.mjs` (a second model's cross-check of the gold labels) and `tools/record-gold-vectors.mjs` spend OpenRouter credit under hard caps, with the key from `OPENROUTER_API_KEY` only.

| Variable | Default | Purpose |
|---|---|---|
| `BOOK_JOB_CAP_USD` | `0.25` | Hard spend cap of ONE book job: an add's embeddings, or one judge run. Reserved/settled in `rh.book_jobs` like a build's calls but **never** in `rh.module_builds`: a book job takes no build lock, is not billed chat traffic, and over its cap ends only itself (`over_budget`), without latching the LLM proxy. |
| `BOOK_JUDGE_MODEL` | `REVIEW_MODEL`, else `meta/muse-ember-1.1` | The judge (`server/bookjudge.go`). Priced from `LLM_UPSTREAM/models`; unpriced = no judge. Needs `OPENROUTER_API_KEY` and `DATABASE_URL`. |
| `EMBED_MODEL` | `baai/bge-m3` | The OpenRouter embedding model behind a book's chapter × concept matrix (`server/bookembed.go`). Priced from OpenRouter's `/embeddings/models` (bge-m3: $0.01 per M input tokens on 2026-12-26). Vectors are cached per text; only adding a book embeds (reads and refreshes never spend), billed to a book job. Needs `OPENROUTER_API_KEY` and `DATABASE_URL`; without them matrices are scored on words alone. |
| `BOOK_LOC_SRU_HTTP` | unset (off) | `1` asks the Library of Congress for MARC records through its **plain-HTTP** SRU gateway `http://lx2.loc.gov:210` instead of `https://lccn.loc.gov` (`server/bookclient.go`). Off by default; turning it on also needs an egress rule for TCP 210 to LoC. |

Books need `DATABASE_URL`; without the study index (`STUDY_INDEX`) books are kept but not linked to topics.

## Accounts and progress sync

Signed out, everything works locally. Signed in (email + password, or an emailed sign-in link), each device's progress is merged into the account and written back, so a lesson reopens on the same screen on any device. The merge rules are in `server/progress.go`. Run GoTrue with signup off (`GOTRUE_DISABLE_SIGNUP=true`): an operator creates accounts through GoTrue's admin API (`POST /admin/users` with a short-lived `service_role` token signed with the JWT secret), which the app's proxy never forwards.

### Adding / removing a user

Create the user with GoTrue's admin API, reached directly and not through the app. They then use **Email me a sign-in link** or **Forgot password?** to set a password. To remove someone, call `DELETE /admin/users/<id>`, then run `DELETE FROM rh.progress WHERE user_id = '<id>'`.

### Chat privacy

The study chat is **not private between accounts**. All threads live in one opencode database, and the agent runs arbitrary shell as the same user as `opencode serve`, so any agent turn could read every account's threads. Until the agent is isolated per user, the **chat gate** (`server/chatgate.go`) fails safe. It lists every GoTrue account at startup and every 5 minutes, and if any account is missing from `CHAT_ALLOWED_USERS`, chat is switched off for everyone. Adding an account's id to `CHAT_ALLOWED_USERS` re-enables chat **and accepts that those accounts can read each other's threads**. Progress sync is per account either way.

## Sidebar loop

`tools/sidebar-loop.mjs` reads the questions asked in each lesson's "Ask About It" sidebar from the agent's opencode database and turns them into *proposals*: glossary terms, dig-deeper trails, lesson fixes and research refreshes. It is rule-based, changes nothing, and sends nothing anywhere. It reads a local copy (`--db <dir>`) or snapshots the agent pod with `--kubeconfig`/`RH_KUBECONFIG` (`--agent` and `--web` default to `rabbit-hole-agent/rabbit-hole-agent` and `rabbit-hole/rabbit-hole-web`). Output goes to `.sidebar-loop/`, which is gitignored because the questions are personal. `node tools/sidebar-loop.mjs --help` shows the options.

## Brand

Tangent's logomark is a straight pen line touching an ink circle at a single point. The colour tokens (light and dark) are in the token block at the top of `styles.css`. The theme follows `prefers-color-scheme`, with a header override. The logo SVGs live in `brand/tangent/` (`node brand/build-logos.mjs`), and the icon set in `assets/icons/` is rendered from them (`nix-shell -p resvg --run 'node brand/build-icons.mjs'`). The fonts are Fraunces, Source Sans 3 and IBM Plex Mono, all SIL OFL 1.1 and self-hosted in `assets/fonts/`.

## Licensing

- **Code** is under the MIT License (`LICENSE`): the app, server, tools, tests, narration tooling, brand sources and icons.
- **Content** is under CC BY 4.0 (`LICENSE-CONTENT`): `lessons/`, `reports/`, `sections/`, `research_notes/`, `infographic-data.js`, `assets/infographics/`, `narration/out/`, `narration/manifest.json`, `narration/qa-report.json` and `narration/voices/`.
- **Fonts** in `assets/fonts/` are under their own SIL Open Font License 1.1 (`assets/fonts/licenses/`).

Disclosures: the infographics are **AI-generated** (Nano Banana 3, text-free 4:5 style) and carry C2PA content credentials saying so. The narration voice is **synthetic** (Qwen3-TTS voice design), not a real person's voice. The reports and lessons were researched and written with AI assistance and cite their sources. The app sends no viewer data to any third party; the optional chat sends your question to the configured model provider.
