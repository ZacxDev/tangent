# Tangent

*Every idea has another tangent.*

Tangent is a Socratic, lesson-first learning app. It has 46 researched topics on how minds, choices and societies work, from game theory and loss aversion to the history of metallurgy. Each topic is a short lesson that teaches before it tests. The lesson starts with a concrete situation and gives a plain explanation with an analogy. Then it walks through a worked example, has you do a hands-on activity, and only then asks a question. Every wrong answer names the misconception behind it.

- **Narrated lessons.** Every screen can be read aloud, with each word highlighted as it is spoken. Click a word to play from there, and choose 1×, 1.25× or 1.5× speed. The audio is pre-baked and ships in the repo, so it works offline.
- **Tap-to-define glossary.** Words a lesson assumes you know are underlined. Tap one for a one- or two-sentence definition with a source.
- **Dig-deeper trails.** Optional side questions with short, cited answers, so curiosity never derails the lesson.
- **Cited research behind every lesson.** Each topic has a full report in `reports/`, readable from the lesson recap.
- **Spaced review.** First-try answers feed a review queue of the lessons' own checks.
- **Optional study chat.** Highlight any text and ask about it. The answer comes from a research agent ([opencode](https://opencode.ai) driving a model through [OpenRouter](https://openrouter.ai)) that can read the reports and the web.
- **Read-only MCP server.** Coding agents can pull any concept's key points, checks and sources.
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
| `DATABASE_URL` | unset | Postgres for progress sync (schema `rh`, migrated on start). Unset: sync unavailable. |
| `OPENCODE_URL`, `OPENCODE_SERVER_PASSWORD` | unset | The chat agent (`server/Dockerfile.agent`). Unset: chat unavailable. |
| `AGENT_WORKSPACE` | `/data/workspace` | The agent's working directory, as passed to opencode. |
| `TURN_DEADLINE` | `15m` | Maximum duration of one chat turn. |
| `LLM_LISTEN` | unset | Port of the LLM proxy, the agent's only route to a model (e.g. `:8090`). It needs `OPENROUTER_API_KEY` and `LLM_PROXY_TOKEN`. |
| `OPENROUTER_API_KEY` | unset | The real model key. It stays in this server and never reaches the agent. |
| `LLM_PROXY_TOKEN` | unset | What the agent presents to the proxy as its "API key". |
| `LLM_UPSTREAM` / `LLM_MODEL` | `https://openrouter.ai/api/v1` / `openai/gpt-6-luna` | Upstream and the one model the proxy allows (it is pinned whatever the agent asks for). |
| `STT_URL`, `STT_TOKEN` | unset | Speech-to-text service for chat dictation (`POST /api/stt`). Unset: no dictation. |
| `CHAT_ALLOWED_USERS` | unset | Comma-separated GoTrue user ids allowed to chat. See [Chat privacy](#chat-privacy). |
| `LEGACY_THREADS_USER` | unset | The user id that owns pre-account chat threads and whose Q&A the MCP server exposes. |
| `MCP_TOKEN` | unset | Turns on the MCP server (at least 16 characters, sent as a bearer token). |
| `MCP_LISTEN` | `:8092` | MCP port; it must differ from `LISTEN` and `LLM_LISTEN`. |
| `STUDY_INDEX` | `/srv/mcp/study-index.json` | The exported study index the MCP server reads (built in the image). |

The agent image itself needs `OPENCODE_CONFIG_CONTENT` (opencode config: the provider is the server's LLM proxy), `OPENCODE_SERVER_PASSWORD`, `LLM_PROXY_TOKEN` and a writable `/data`. See the header of `server/Dockerfile.agent`.

## Architecture

```
browser ── static app (index.html, app.js, lesson-engine.js, lesson-kit.js, narration-player.js, …)
   │         lessons/<slug>.js  reports/<slug>.md  narration/out/  assets/
   │
   └── Go server (server/) ── /auth/v1/* ──► GoTrue (accounts)
          │                ── /api/progress ──► Postgres (progress sync)
          │                ── /api/chat, /api/stream ──► opencode agent (server/Dockerfile.agent)
          │                                                  │
          ├── LLM proxy (LLM_LISTEN) ◄─────────────────────────┘ model calls ──► OpenRouter
          └── MCP server (MCP_LISTEN, read-only)
```

- **App**: plain HTML, CSS and JavaScript with no build step and no npm dependencies. `app.js` holds the topic registry and the home screen. `lesson-engine.js` renders lessons from data, and `lesson-kit.js` provides the interactive activities (simulator, sorter, stepper, compare, sampler, payoff matrix, pathway lab).
- **Content**: one file per topic in `lessons/<slug>.js`, with its report in `reports/<slug>.md` and its research notes in `research_notes/`. The infographics are in `assets/infographics/`, with copy and alt text in `infographic-data.js`.
- **Server**: `main.go` (routes, config), `auth.go` (JWT checks), `gotrue_proxy.go`, `progress.go` (merge + store), `hub.go`/`opencode.go`/`threads.go` (chat), `chatgate.go`, `llmproxy.go`, `stt.go` and `mcp.go`. The server applies a strict CSP (`script-src 'self'`).
- **Progress merge**: `server/progress.go` and `progress-merge.js` implement the same commutative, idempotent merge. Both are pinned to `tests/fixtures/progress-merge-vectors.json`, so racing devices converge.

## Adding a lesson

1. Add the topic to `app.js` (`topics`: slug, title, category, collections, related).
2. Write `reports/<slug>.md`, a cited research report. Every lesson claim must be grounded in it.
3. Write `lessons/<slug>.js` (`window.lessonData['<slug>'] = { … }`) and load it from `index.html`. The schema is documented at the top of `lesson-data.js`: a running scenario, 3–4 concepts (hook, explanation, analogy, worked example, check, retry check), activities, a transfer question and a recap, plus the optional `glossary` (`[[term]]` markers) and per-concept `trails`.
4. Run `node tests/validate-lessons.mjs --only <slug>`. It enforces the schema, word caps, one correct option per check, feedback and a named misconception on every wrong option, activity data, glossary and trail rules, and narration-id uniqueness.
5. Narration (optional): the shipped audio covers the existing lessons. A new or edited line shows as stale in `node tests/validate-narration.mjs` until it is re-baked (see [Narration](#narration)).

## Narration

Lessons are narrated in "voice D", a designed synthetic voice (Qwen3-TTS voice design, not a recording or clone of any real person). Clips are WebM/Opus (Safari 17.4+; browsers without Opus show no Listen bar) with per-word timings in `narration/out/`. `narration/manifest.json` maps each narration id to its clip and a `clipKey`. The `clipKey` is a sha256 over every synthesis input, so changing one word makes exactly that clip stale.

**The shipped audio works without any of the tooling below.** You only need it to re-bake a line whose text changed:

- `node narration/pipeline.mjs plan` lists stale lines. It needs nothing external.
- `node narration/pipeline.mjs run --only <slug,...>` bakes stale lines, transcribes each clip with faster-whisper, re-bakes any clip that drops or repeats a word, and then writes the Opus files, timings, manifest and `narration/qa-report.json`. This needs an external **Qwen3-TTS bake runner** that is not part of this repo. Point `RH_BAKE_RUNNER_DIR` at a directory containing its `ad/bake.mjs` (the contract is in `narration/lib/bake-config.mjs`), and set `RH_BAKE_KUBECONFIG` and `RH_BAKE_NODE` to the cluster and GPU node to bake on. There are no defaults. `RH_NARRATION_WORK` (default `/tmp/rh-narration-work`) holds the intermediate files.

## Tests

No npm dependencies. `tests/run.sh` runs everything: it serves the checkout on `RH_PORT` (default 8766) unless `RH_BASE_URL` points at a running server.

| Suite | What it checks |
|---|---|
| `node tests/validate-lessons.mjs` | Every lesson against the schema and content rules. |
| `node tests/depth-validator-unit.mjs` | Proves each glossary / trail validator rule fires. |
| `node tests/validate-narration.mjs [--require-all]` | Every narrated line has an up-to-date clip, matching timings and intact audio. |
| `node tests/narration-unit.mjs` | Text-to-speech normalisation, alignment, clip keys, bake configuration. |
| `node tests/validate-brand.mjs` | WCAG contrast of every token pair in both themes, no stray colour literals, icons, manifest, `index.html` wiring. |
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

When `MCP_TOKEN` is set, the server serves a read-only [MCP](https://modelcontextprotocol.io) server (Streamable HTTP, stateless) at `/mcp` on `MCP_LISTEN`. Every request needs `Authorization: Bearer <MCP_TOKEN>`.

| Tool | Returns |
|---|---|
| `list_topics()` | Every topic: slug, title, category, one-sentence summary, concept ids and titles. |
| `search(query, limit?)` | Ranked hits over titles, concepts, glossary terms and trail questions. |
| `get_concept(topic, concept?)` | One concept's takeaway, explanation, worked example, misconceptions, checks, glossary, trails and sources. Without `concept`, a digest of the topic. |
| `get_report(topic)` | The topic's full cited report. |
| `list_conversations()`, `get_conversation(topic, limit?)` | `LEGACY_THREADS_USER`'s own study-chat Q&A. Offered only when that user and `OPENCODE_URL` are set. |

The study data is exported at image build time by `tools/export-study.mjs`. To connect Claude Code:

```sh
export TANGENT_MCP_TOKEN=…   # the server's MCP_TOKEN
claude mcp add --transport http tangent http://<host>:8092/mcp --header 'Authorization: Bearer ${TANGENT_MCP_TOKEN}'
```

The single quotes make Claude Code store `${TANGENT_MCP_TOKEN}` and expand it at connect time, so the token is never written into its config.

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
- **Content** is under CC BY 4.0 (`LICENSE-CONTENT`): `lessons/`, `reports/`, `research_notes/`, `infographic-data.js`, `assets/infographics/`, `narration/out/`, `narration/manifest.json`, `narration/qa-report.json` and `narration/voices/`.
- **Fonts** in `assets/fonts/` are under their own SIL Open Font License 1.1 (`assets/fonts/licenses/`).

Disclosures: the infographics are **AI-generated** (Nano Banana 3, text-free 4:5 style) and carry C2PA content credentials saying so. The narration voice is **synthetic** (Qwen3-TTS voice design), not a real person's voice. The reports and lessons were researched and written with AI assistance and cite their sources. The app sends no viewer data to any third party; the optional chat sends your question to the configured model provider.
