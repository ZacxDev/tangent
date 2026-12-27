#!/usr/bin/env python3
"""Fake `opencode serve` (v2.3.2 shapes) + fake STT service, for tests/e2e_chat.py.

The REAL Go backend (server/) runs between the browser and these fakes, so the e2e
covers the browser -> backend -> agent seam, not a mock of the backend.

Scripted replies, chosen by the learner's question inside the prompt:
  default        websearch, python, webfetch(https://example.org/source-1), then the
                 answer in 6 deltas 350 ms apart (so streaming is observable)
  contains XSS   an answer full of HTML/script/javascript: links
  contains SLOW  one delta, then runs until interrupted

Studio (module-build) turns — a prompt with a <studio_build> block (server/studio.go) — act like the
builder agent against the REAL backend: tangent_builder_* tool events, and a model call through the
backend's LLM proxy (FAKE_LLM_URL + FAKE_LLM_TOKEN) after each step, which the backend bills to the
build at the cost this file's fake OpenRouter reports (FAKE_COST, $0.42 per call). module_register is
stood in for by SQL (psql, FAKE_DB_URL): the module row + the build published, exactly what the real
register writes; its gates are covered by the Go tests.
  BUILD        the whole pipeline, then "Published."
  SLOWBUILD    one research step, then runs until interrupted (cancel)
  OVERBUDGET   spend set to the cap, then a model call: the proxy refuses (402); runs until interrupted
  ASKFIRST     one research step, then a question back; the turn ends with the build still open
  <book_seed>  (a seeded build: the prompt carries a book_seed block, server/bookcandidates.go) calls the
               REAL book_seed tool on the backend's /agent/mcp (FAKE_AGENT_MCP_URL + FAKE_AGENT_TOOLS_TOKEN)
               with this build's id AND with the previous build's id (which must be refused), records both
               answers for GET /__test/seeds, then publishes FAKE_SEED_SLUG (a lesson whose first concept
               is about rehabilitation routines for brain damage patients) as BUILD does

The STT port also stands in for GoTrue's /admin/users and for OpenRouter (GET /models, POST
/chat/completions).

Test-only endpoints (no auth): GET /__test/prompts, /__test/interrupts, /__test/stt, /__test/llm, /__test/seeds.
"""
import json
import os
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

import base64
import re
import subprocess
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PASSWORD = "fake-oc-password"
STT_TOKEN = "fake-stt-token-NEVER-IN-BROWSER"

lock = threading.Lock()
cond = threading.Condition(lock)
events = []           # append-only event log; SSE readers follow it by index
sessions = {}         # id -> [messages]
prompts = []
interrupts = []
running = {}          # session id -> threading.Event (set = interrupted)
stt_calls = []
llm_calls = []        # what the fake OpenRouter saw: {"status": proxy answer code}
seed_calls = []       # book_seed answers: {"build_id", "is_error", "text"}

ANSWER = ["**Short answer:** ", "the cell is stable ", "because neither player ", "gains by switching alone. ",
          "See [the source](https://example.org/source-1). ", "That is the Nash test."]
XSS = ['<img src=x onerror="window.__xss=1">', ' <script>window.__xss=2</script>',
       ' [click me](javascript:window.__xss=3)', ' <a href="javascript:window.__xss=4">raw link</a> done']


def emit(typ, data):
    with cond:
        events.append(json.dumps({"type": typ, "data": data}))
        cond.notify_all()


def psql(sql):
    subprocess.run(["psql", os.environ["FAKE_DB_URL"], "-v", "ON_ERROR_STOP=1", "-q", "-c", sql], check=True, capture_output=True)


def psql_value(sql):
    out = subprocess.run(["psql", os.environ["FAKE_DB_URL"], "-v", "ON_ERROR_STOP=1", "-At", "-c", sql], check=True, capture_output=True, text=True)
    return out.stdout.strip()


def agent_tool(name, args):
    """One call of the backend's agent MCP (/agent/mcp, stateless streamable HTTP, JSON answers)."""
    url, token = os.environ["FAKE_AGENT_MCP_URL"], os.environ["FAKE_AGENT_TOOLS_TOKEN"]
    headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json", "Accept": "application/json, text/event-stream"}

    def rpc(body):
        req = urllib.request.Request(url, method="POST", data=json.dumps(body).encode(), headers=headers)
        with urllib.request.urlopen(req, timeout=15) as r:
            raw = r.read()
            return json.loads(raw) if raw else None

    rpc({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "fake-agent", "version": "1"}}})
    res = rpc({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": name, "arguments": args}})
    result = (res or {}).get("result") or {}
    text = "".join(c.get("text", "") for c in result.get("content", []))
    if (res or {}).get("error"):
        return True, json.dumps(res["error"])
    return bool(result.get("isError")), text


def model_call():
    """One model call through the backend's LLM proxy, as opencode makes it. Returns the HTTP status."""
    req = urllib.request.Request(os.environ["FAKE_LLM_URL"] + "/chat/completions", method="POST",
                                 data=json.dumps({"model": "x", "messages": [{"role": "user", "content": "step"}], "max_tokens": 300}).encode(),
                                 headers={"Authorization": "Bearer " + os.environ["FAKE_LLM_TOKEN"], "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            r.read()
            code = r.status
    except urllib.error.HTTPError as e:
        code = e.code
    with lock:
        llm_calls.append({"status": code})
    return code


def run_studio_turn(sid, question, text, stop, tool):
    """A module-build turn. Returns the answer parts."""
    build_id = re.search(r"build_id: ([0-9a-f-]{36})", text).group(1)
    owner = os.environ["FAKE_OWNER"]
    if "OVERBUDGET" in question:
        tool("b1", "tangent_builder_fetch_source", {"build_id": build_id, "url": "https://example.org/a"})
        psql(f"UPDATE rh.module_builds SET spent_usd = cap_usd WHERE id = '{build_id}'")
        model_call()  # refused at the cap: the backend ends the build and interrupts this turn
        stop.wait(60)
        return []
    tool("b1", "tangent_builder_fetch_source", {"build_id": build_id, "url": "https://example.org/a"})
    model_call()
    seeded = "<book_seed>" in text
    if seeded:
        # The builder re-reads its seed through the real tool; another build's id must be refused.
        is_err, out = agent_tool("book_seed", {"build_id": build_id})
        other = psql_value(f"SELECT id FROM rh.module_builds WHERE id <> '{build_id}' ORDER BY started_at DESC LIMIT 1") or "00000000-0000-4000-8000-000000000000"
        o_err, o_out = agent_tool("book_seed", {"build_id": other})
        with lock:
            seed_calls.append({"build_id": build_id, "is_error": is_err, "text": out})
            seed_calls.append({"build_id": other, "is_error": o_err, "text": o_out})
    if "SLOWBUILD" in question:
        stop.wait(60)
        return []
    if "ASKFIRST" in question:
        return ["Before I start: ", "which level should the module be?"]
    slug = os.environ.get("FAKE_SEED_SLUG", "brain-rehab") if seeded else "e2e-tide-pools"
    title = "Brain rehabilitation" if seeded else "E2E tide pools"
    steps = [("b2", "module_scaffold", {"build_id": build_id, "slug": slug, "title": "E2E tide pools"}),
             ("b3", "module_validate", {"build_id": build_id}), ("b4", "module_check_sources", {"build_id": build_id}),
             ("b5", "module_review", {"build_id": build_id})]
    for cid, name, inp in steps:
        if stop.is_set():
            return []
        tool(cid, "tangent_builder_" + name, inp)
        model_call()
        stop.wait(0.4)
    if stop.is_set():
        return []
    with open(os.path.join(ROOT, "tests", "fixtures", "module-lesson.json"), encoding="utf-8") as fh:
        lesson = fh.read()
    if seeded:
        doc = json.loads(lesson)
        doc["title"] = title
        doc["concepts"][0]["title"] = "Rehabilitation routines for brain damage patients"
        doc["concepts"][0]["takeaway"] = "Rehabilitation routines help brain damage patients relearn lost skills."
        lesson = json.dumps(doc)
    emit("session.tool.input.started", {"sessionID": sid, "id": "b6", "name": "tangent_builder_module_register"})
    emit("session.tool.called", {"sessionID": sid, "id": "b6", "input": {"build_id": build_id}})
    # What module_register writes once every gate passed (server/agenttools.go register).
    psql(f"""UPDATE rh.module_builds SET slug = '{slug}' WHERE id = '{build_id}';
INSERT INTO rh.modules (owner_id, slug, title, status, lesson, report_md, build_id, cost_usd, published_at)
VALUES ('{owner}', '{slug}', '{title}', 'published', $json${lesson}$json$::jsonb, '# {title}', '{build_id}',
        (SELECT spent_usd FROM rh.module_builds WHERE id = '{build_id}'), now());
UPDATE rh.module_builds SET status = 'published', ended_at = now() WHERE id = '{build_id}' AND status = 'running';""")
    emit("session.tool.success", {"sessionID": sid, "id": "b6"})
    return ["Published. ", f"Your module **{title}** is in My modules."]


def run_turn(sid, question, prompt=""):
    stop = threading.Event()
    with lock:
        running[sid] = stop
    emit("session.execution.started", {"sessionID": sid})
    text = ""
    outcome = "succeeded"

    def tool(cid, name, inp):
        emit("session.tool.input.started", {"sessionID": sid, "id": cid, "name": name})
        time.sleep(0.15)
        emit("session.tool.called", {"sessionID": sid, "id": cid, "input": inp})
        time.sleep(0.25)
        emit("session.tool.success", {"sessionID": sid, "id": cid})

    studio = "<studio_build>" in prompt
    if studio:
        parts = run_studio_turn(sid, question, prompt, stop, tool)
    elif "XSS" in question:
        parts = XSS
    elif "SLOW" in question:
        parts = ["Thinking about it slowly… "]
    else:
        tool("c1", "websearch", {"query": "nash equilibrium stability"})
        tool("c2", "shell", {"command": "python3 -c 'print(3*7)'"})
        tool("c3", "webfetch", {"url": "https://example.org/source-1"})
        parts = ANSWER
    for part in parts:
        if stop.is_set():
            break
        emit("session.text.delta", {"sessionID": sid, "ordinal": 0, "delta": part})
        text += part
        stop.wait(0.35)
    if "SLOW" in question and not studio:
        stop.wait(120)
    if stop.is_set():
        outcome = "interrupted"
    with lock:
        msgs = sessions.setdefault(sid, [])
        content = [] if "XSS" in question or "SLOW" in question or studio else [
            {"type": "tool", "name": "webfetch", "state": {"status": "completed", "input": {"url": "https://example.org/source-1"}}}]
        content.append({"type": "text", "text": text})
        msgs.append({"id": "msg_a" + uuid.uuid4().hex[:12], "type": "assistant", "content": content, "finish": "stop"})
        msgs.append({"id": "msg_i" + uuid.uuid4().hex[:12], "type": "idle"})
        running.pop(sid, None)
    emit("session.execution." + outcome, {"sessionID": sid})


def run_turn_logged(*args):
    try:
        run_turn(*args)
    except Exception:  # noqa: BLE001 — a broken script must be loud, not a turn that never ends
        import traceback
        traceback.print_exc()
        raise


class Opencode(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _authed(self):
        want = "Basic " + base64.b64encode(f"opencode:{PASSWORD}".encode()).decode()
        if self.headers.get("Authorization") != want:
            self._json(401, {"error": "unauthorized"})
            return False
        return True

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        path = urlparse(self.path).path
        if path.startswith("/__test/"):
            with lock:
                data = {"prompts": prompts, "interrupts": interrupts, "stt": stt_calls, "llm": llm_calls, "seeds": seed_calls}[path.split("/")[-1]]
                return self._json(200, data)
        if not self._authed():
            return
        if path == "/api/info":
            return self._json(200, {"version": "2.3.2"})
        if path == "/api/session/active":
            with lock:
                return self._json(200, {"data": {sid: {"type": "running"} for sid in running}})
        if path == "/api/event":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            with lock:
                idx = len(events)
            try:
                self.wfile.write(b'data: {"type":"server.connected","data":{}}\n\n')
                self.wfile.flush()
                while True:
                    with cond:
                        cond.wait_for(lambda: len(events) > idx, timeout=10)
                        batch = events[idx:]
                        idx = len(events)
                    for ev in batch:
                        self.wfile.write(f"data: {ev}\n\n".encode())
                    if not batch:
                        self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                return
        m = re.fullmatch(r"/api/session/([^/]+)(/message)?", path)
        if m:
            sid = m.group(1)
            with lock:
                if sid not in sessions:
                    return self._json(404, {"error": "no session"})
                if m.group(2):
                    return self._json(200, {"data": list(reversed(sessions[sid]))})
                return self._json(200, {"data": {"id": sid}})
        self._json(404, {"error": "not found"})

    def do_POST(self):
        path = urlparse(self.path).path
        if not self._authed():
            return
        body = self._body()
        if path == "/api/session":
            with lock:
                sessions.setdefault(body["id"], [])
            return self._json(200, {"data": {"id": body["id"]}})
        m = re.fullmatch(r"/api/session/([^/]+)/(prompt|interrupt)", path)
        if m and m.group(2) == "prompt":
            sid = m.group(1)
            question = body.get("metadata", {}).get("rh", {}).get("question", "")
            with lock:
                prompts.append({"session": sid, "id": body.get("id"), "text": body.get("text"), "metadata": body.get("metadata")})
                sessions.setdefault(sid, []).append({"id": body.get("id"), "type": "user", "text": body.get("text"), "metadata": body.get("metadata")})
            threading.Thread(target=run_turn_logged, args=(sid, question, body.get("text") or ""), daemon=True).start()
            return self._json(200, {"data": {"id": body.get("id"), "sessionID": sid}})
        if m and m.group(2) == "interrupt":
            sid = m.group(1)
            with lock:
                interrupts.append(sid)
                ev = running.get(sid)
            if ev:
                ev.set()
            return self._json(200, {"interrupted": True})
        self._json(404, {"error": "not found"})


class STT(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    # This port also stands in for GoTrue's GET /admin/users (the backend's chat gate,
    # server/chatgate.go, lists every account): the users are FAKE_GOTRUE_USERS (comma-separated).
    def _send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path == "/models":  # OpenRouter's price list (the backend's build ledger)
            return self._send(200, {"data": [{"id": m, "context_length": 200000, "pricing": {"prompt": "0.000001", "completion": "0.000002"},
                                              "top_provider": {"max_completion_tokens": 4000}} for m in ("openai/gpt-6-luna", "test/model")]})
        if urlparse(self.path).path != "/admin/users":
            self.send_response(404)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        users = [{"id": u} for u in os.environ.get("FAKE_GOTRUE_USERS", "").split(",") if u]
        body = json.dumps({"users": users if "page=1" in self.path else [], "aud": "authenticated"}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n)
        if urlparse(self.path).path == "/chat/completions":  # OpenRouter, behind the backend's LLM proxy
            return self._send(200, {"choices": [{"message": {"role": "assistant", "content": "ok"}}],
                                    "usage": {"cost": float(os.environ.get("FAKE_COST", "0.42"))}})
        ok = self.headers.get("Authorization") == f"Bearer {STT_TOKEN}"
        with lock:
            stt_calls.append({"authorized": ok, "bytes": len(raw), "path": self.path, "hasFile": b'name="file"' in raw})
        body = json.dumps({"text": "dictated words here", "duration_s": 1.0} if ok else {"detail": "bad token"}).encode()
        self.send_response(200 if ok else 401)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    oc_port, stt_port = int(sys.argv[1]), int(sys.argv[2])
    oc = ThreadingHTTPServer(("127.0.0.1", oc_port), Opencode)
    stt = ThreadingHTTPServer(("127.0.0.1", stt_port), STT)
    oc.daemon_threads = stt.daemon_threads = True
    threading.Thread(target=stt.serve_forever, daemon=True).start()
    print("fake agent ready", flush=True)
    oc.serve_forever()


if __name__ == "__main__":
    main()
