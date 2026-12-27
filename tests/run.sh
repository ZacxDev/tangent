#!/usr/bin/env bash
# Run the test suite: lesson + narration + brand validators (node), then the lesson, lesson-first (a topic
# click opens its lesson: entry points, resume, recap hub, Review), narration and brand Playwright e2e
# suites (python). The narration e2e plays real baked clips in headless Chromium (see its docstring).
#
#   tests/run.sh               # serves this checkout on RH_PORT (default 8766) if nothing is there
#   RH_BASE_URL=http://127.0.0.1:9000 tests/run.sh   # test an already-running server
#   tests/run.sh -k pilot      # extra args go to tests/e2e_lessons.py
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." >/dev/null && pwd)"  # >/dev/null: cd echoes when CDPATH is set
port="${RH_PORT:-8766}"
export RH_BASE_URL="${RH_BASE_URL:-http://127.0.0.1:${port}}"

echo "== validator: tests/validate-lessons.mjs"
node "$root/tests/validate-lessons.mjs"
echo "== unit: tests/depth-validator-unit.mjs (glossary / term-marker / dig-deeper trail rules fire)"
node "$root/tests/depth-validator-unit.mjs"
echo "== unit: tests/module-validator-unit.mjs (user-module gate: closed schema, policy, CLI contract)"
node "$root/tests/module-validator-unit.mjs"
echo "== unit: tests/import-module-unit.mjs (module export zip -> base topic in a temp copy; validator passes; refusals)"
node "$root/tests/import-module-unit.mjs"
echo "== unit: tests/narration-unit.mjs"
node "$root/tests/narration-unit.mjs"
echo "== validator: tests/validate-narration.mjs"
node "$root/tests/validate-narration.mjs"
echo "== validator: tests/validate-brand.mjs (Tangent: token contrast + coverage, no colour literals, icons, manifest, wiring)"
node "$root/tests/validate-brand.mjs"
echo "== image: tests/image-context.mjs (what the web image serves)"
node "$root/tests/image-context.mjs"
echo "== unit: tests/progress-unit.mjs (browser progress merge vs the shared vectors)"
node "$root/tests/progress-unit.mjs"
echo "== unit: tests/export-study-unit.mjs (the MCP server's study index: all topics, known concept, optional fields)"
node "$root/tests/export-study-unit.mjs"
echo "== unit: tests/topic-anchors-unit.mjs (book crosswalk: all 46 topics covered or none, ids verified offline)"
node "$root/tests/topic-anchors-unit.mjs"
echo "== unit: tests/check-anchors-unit.mjs (crosswalk drift check: offline answers, stubbed id.loc.gov, exit codes)"
node "$root/tests/check-anchors-unit.mjs"
echo "== unit: tests/crosscheck-books-unit.mjs (Muse Ember cross-check script: spend cap, key handling, diffs; stubbed fetch)"
node "$root/tests/crosscheck-books-unit.mjs"
echo "== unit: tests/record-gold-vectors-unit.mjs (gold vector recorder: hard cap, key handling, file format; stubbed fetch)"
node "$root/tests/record-gold-vectors-unit.mjs"
echo "== unit: tests/sections-unit.mjs (side sections stay out of the library; their claims and lessons are sound)"
node "$root/tests/sections-unit.mjs"
echo "== unit: tests/lesson-resume-unit.mjs (stable screen keys, removed-screen fallback, snapshot/restore)"
node "$root/tests/lesson-resume-unit.mjs"
echo "== unit: tests/sidebar-loop-unit.mjs (sidebar questions -> lesson proposals: session ids, classifier, proposals)"
node "$root/tests/sidebar-loop-unit.mjs"

server_pid=""
cleanup() { if [[ -n "$server_pid" ]]; then kill "$server_pid" 2>/dev/null || true; fi; }
trap cleanup EXIT
if ! curl -fsS -o /dev/null "$RH_BASE_URL/index.html" 2>/dev/null; then
  echo "== serving $root on :$port"
  python3 -m http.server "$port" --bind 127.0.0.1 --directory "$root" >/dev/null 2>&1 &
  server_pid=$!
  for _ in $(seq 1 50); do curl -fsS -o /dev/null "$RH_BASE_URL/index.html" 2>/dev/null && break; sleep 0.1; done
fi

rc=0
for suite in e2e_lessons.py e2e_lessonfirst.py e2e_narration.py e2e_brand.py e2e_depth.py e2e_modules.py e2e_books.py e2e_claims.py e2e_sections.py; do
  echo "== e2e: tests/$suite against $RH_BASE_URL"
  if python3 -c 'import playwright' 2>/dev/null; then
    python3 "$root/tests/$suite" "$@" || rc=1
  else
    # NixOS: no global playwright — borrow one plus the matching browsers.
    args="$(printf ' %q' "$@")"
    nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
      --run "python3 $(printf '%q' "$root/tests/$suite")${args}" || rc=1
  fi
done

# Study chat (server/ + chat-panel.js). RH_SKIP_CHAT=1 skips it (e.g. no Go toolchain).
if [[ -z "${RH_SKIP_CHAT:-}" ]]; then
  if command -v go >/dev/null && python3 -c 'import playwright' 2>/dev/null; then
    echo "== chat backend: go test ./server"
    go -C "$root/server" test -count=1 ./...
    echo "== e2e: tests/e2e_chat.py (real backend, fake agent + STT)"
    python3 "$root/tests/e2e_chat.py"
    echo "== e2e: tests/e2e_studio.py (module studio: real backend + throwaway Postgres + LLM proxy, fake agent + OpenRouter)"
    python3 "$root/tests/e2e_studio.py"
    echo "== e2e: tests/e2e_book_build.py (books P5: candidate -> seeded build -> book_seed -> publish; real backend + agent tools)"
    python3 "$root/tests/e2e_book_build.py"
  else
    nix-shell -p go postgresql "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
      --run "echo '== chat backend: go test ./server' && go -C $(printf '%q' "$root/server") test -count=1 ./... && echo '== e2e: tests/e2e_chat.py (real backend, fake agent + STT)' && python3 $(printf '%q' "$root/tests/e2e_chat.py") && echo '== e2e: tests/e2e_studio.py (module studio)' && python3 $(printf '%q' "$root/tests/e2e_studio.py") && echo '== e2e: tests/e2e_book_build.py (books P5 seeded build)' && python3 $(printf '%q' "$root/tests/e2e_book_build.py")"
  fi
fi

# Accounts + progress sync against a REAL GoTrue + Postgres + mailpit (docker compose,
# tests/accounts/compose.yaml; ports 8811-8815). RH_SKIP_ACCOUNTS=1 skips it — say so when you do.
if [[ -z "${RH_SKIP_ACCOUNTS:-}" ]]; then
  echo "== e2e: tests/e2e_accounts.py (real GoTrue + Postgres + mailpit, real backend)"
  if command -v go >/dev/null && python3 -c 'import playwright' 2>/dev/null; then
    python3 "$root/tests/e2e_accounts.py" || rc=1
  else
    nix-shell -p go "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
      --run "python3 $(printf '%q' "$root/tests/e2e_accounts.py")" || rc=1
  fi
else
  echo "== SKIPPED: tests/e2e_accounts.py (RH_SKIP_ACCOUNTS set)"
fi

exit "$rc"
