#!/usr/bin/env python3
"""Fake `opencode serve` (v2.3.2 shapes) + fake STT service, for tests/e2e_chat.py.

The REAL Go backend (server/) runs between the browser and these fakes, so the e2e
covers the browser -> backend -> agent seam, not a mock of the backend.

Scripted replies, chosen by the learner's question inside the prompt:
  default        websearch, python, webfetch(https://example.org/source-1), then the
                 answer in 6 deltas 350 ms apart (so streaming is observable)
  contains XSS   an answer full of HTML/script/javascript: links
  contains SLOW  one delta, then runs until interrupted

Test-only endpoints (no auth): GET /__test/prompts, /__test/interrupts, /__test/stt.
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

ANSWER = ["**Short answer:** ", "the cell is stable ", "because neither player ", "gains by switching alone. ",
          "See [the source](https://example.org/source-1). ", "That is the Nash test."]
XSS = ['<img src=x onerror="window.__xss=1">', ' <script>window.__xss=2</script>',
       ' [click me](javascript:window.__xss=3)', ' <a href="javascript:window.__xss=4">raw link</a> done']


def emit(typ, data):
    with cond:
        events.append(json.dumps({"type": typ, "data": data}))
        cond.notify_all()


def run_turn(sid, question):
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

    if "XSS" in question:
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
    if "SLOW" in question:
        stop.wait(120)
    if stop.is_set():
        outcome = "interrupted"
    with lock:
        msgs = sessions.setdefault(sid, [])
        content = [] if "XSS" in question or "SLOW" in question else [
            {"type": "tool", "name": "webfetch", "state": {"status": "completed", "input": {"url": "https://example.org/source-1"}}}]
        content.append({"type": "text", "text": text})
        msgs.append({"id": "msg_a" + uuid.uuid4().hex[:12], "type": "assistant", "content": content, "finish": "stop"})
        msgs.append({"id": "msg_i" + uuid.uuid4().hex[:12], "type": "idle"})
        running.pop(sid, None)
    emit("session.execution." + outcome, {"sessionID": sid})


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
                data = {"prompts": prompts, "interrupts": interrupts, "stt": stt_calls}[path.split("/")[-1]]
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
            threading.Thread(target=run_turn, args=(sid, question), daemon=True).start()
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
    def do_GET(self):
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
