package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

// The read-along narration (narration-player.js) fetches narration/manifest.json, per-clip timing JSON
// and WebM/Opus clips from this static server. The clips must come back as AUDIO (a browser decides
// how to treat a blob by its type, and nosniff forbids guessing) and byte ranges must work (seeking a
// streamed <audio> needs them; the player itself fetches whole clips, but nothing else should depend on it).
func TestStaticServesNarrationAudioWithRangesAndAudioType(t *testing.T) {
	dir := t.TempDir()
	clip := append([]byte{0x1a, 0x45, 0xdf, 0xa3}, make([]byte, 4096)...) // EBML magic + body
	for i := range clip[4:] {
		clip[4+i] = byte(i % 251)
	}
	if err := os.MkdirAll(filepath.Join(dir, "narration", "out", "topic"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "narration", "out", "topic", "topic.intro.setup.webm"), clip, 0o644); err != nil {
		t.Fatal(err)
	}
	if err := writeFile(filepath.Join(dir, "narration", "out", "topic", "topic.intro.setup.json"), `{"text":"x"}`); err != nil {
		t.Fatal(err)
	}
	if err := writeFile(filepath.Join(dir, "narration", "manifest.json"), `{"clips":{}}`); err != nil {
		t.Fatal(err)
	}
	a := &app{cfg: config{StaticDir: dir}, stt: newSTTProxy("", "")}
	srv := httptest.NewServer(a.routes())
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/narration/out/topic/topic.intro.setup.webm")
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 200 || len(body) != len(clip) {
		t.Fatalf("clip: status %d, %d bytes (want 200, %d)", resp.StatusCode, len(body), len(clip))
	}
	if ct := resp.Header.Get("Content-Type"); ct != "audio/webm" {
		t.Fatalf("clip Content-Type %q, want audio/webm", ct)
	}
	if ar := resp.Header.Get("Accept-Ranges"); ar != "bytes" {
		t.Fatalf("clip Accept-Ranges %q, want bytes", ar)
	}

	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/narration/out/topic/topic.intro.setup.webm", nil)
	req.Header.Set("Range", "bytes=1000-1999")
	resp, err = http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	part, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusPartialContent || resp.Header.Get("Content-Range") != "bytes 1000-1999/4100" || string(part) != string(clip[1000:2000]) {
		t.Fatalf("range: status %d, Content-Range %q, %d bytes (want 206, bytes 1000-1999/4100, the exact 1000 bytes)", resp.StatusCode, resp.Header.Get("Content-Range"), len(part))
	}

	for _, p := range []string{"/narration/manifest.json", "/narration/out/topic/topic.intro.setup.json"} {
		resp, err = http.Get(srv.URL + p)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "application/json" {
			t.Fatalf("%s: status %d, Content-Type %q (want 200, application/json)", p, resp.StatusCode, resp.Header.Get("Content-Type"))
		}
	}
}
