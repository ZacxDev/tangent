package main

import (
	"bytes"
	"io"
	"log"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

// Every STT error path must leave a log line (status, upstream status, duration, byte count)
// and none may carry the bearer token, the Authorization header, the audio, or the transcript /
// upstream body.
const (
	sttLogToken      = "STT-TOKEN-7f3a9c1e5b"
	sttLogAudio      = "AUDIO-PAYLOAD-q8w7e6"
	sttLogTranscript = "TRANSCRIPT-BODY-z1x2c3"
)

func captureLog(t *testing.T) *bytes.Buffer {
	t.Helper()
	var buf bytes.Buffer
	prevOut, prevFlags := log.Writer(), log.Flags()
	log.SetOutput(&buf)
	t.Cleanup(func() { log.SetOutput(prevOut); log.SetFlags(prevFlags) })
	return &buf
}

func sttUpload(t *testing.T, audio string) *http.Request {
	t.Helper()
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	if audio != "" {
		fw, _ := mw.CreateFormFile("audio", "clip.webm")
		io.WriteString(fw, audio)
	}
	mw.WriteField("language", "en")
	mw.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/stt", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	return req
}

func TestSTTErrorPathsLogWithoutSecrets(t *testing.T) {
	// An upstream that echoes everything secret into its error/success bodies, so a logger that
	// relayed the body would leak all three.
	leaky := func(code int, body string) *httptest.Server {
		return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(code)
			io.WriteString(w, body+" auth="+r.Header.Get("Authorization")+" "+sttLogAudio+" "+sttLogTranscript)
		}))
	}
	non2xx := leaky(http.StatusInternalServerError, "upstream exploded")
	defer non2xx.Close()
	unreadable := leaky(http.StatusOK, "not json")
	defer unreadable.Close()
	dead := httptest.NewServer(http.NotFoundHandler())
	deadURL := dead.URL
	dead.Close() // connection refused

	audio := strings.Repeat(sttLogAudio, 3) // 3×20 bytes
	for _, c := range []struct {
		name               string
		url                string
		req                func() *http.Request
		wantStatus         int
		wantUpstream       string // the upstream_status value logged
		wantBytes          string // the audio_bytes value logged
		wantReasonFragment string
	}{
		{"not configured", "", func() *http.Request { return sttUpload(t, audio) }, 503, "0", "0", "not_configured"},
		{"not multipart", non2xx.URL, func() *http.Request {
			r := httptest.NewRequest(http.MethodPost, "/api/stt", strings.NewReader(sttLogAudio))
			r.Header.Set("Content-Type", "text/plain")
			return r
		}, 400, "0", "0", "not_multipart"},
		{"missing audio", non2xx.URL, func() *http.Request { return sttUpload(t, "") }, 400, "0", "0", "missing_audio"},
		{"upstream unreachable", deadURL, func() *http.Request { return sttUpload(t, audio) }, 502, "0", "60", "upstream_unreachable"},
		{"upstream non-2xx", non2xx.URL, func() *http.Request { return sttUpload(t, audio) }, 502, "500", "60", "upstream_status"},
		{"upstream unreadable", unreadable.URL, func() *http.Request { return sttUpload(t, audio) }, 502, "200", "60", "upstream_unreadable"},
	} {
		t.Run(c.name, func(t *testing.T) {
			buf := captureLog(t)
			p := newSTTProxy(c.url, sttLogToken)
			req := c.req()
			req.Header.Set("Authorization", "Bearer "+sttLogToken) // a client header must not be logged either
			rec := httptest.NewRecorder()
			p.ServeHTTP(rec, req)
			if rec.Code != c.wantStatus {
				t.Fatalf("status %d, want %d", rec.Code, c.wantStatus)
			}
			out := buf.String()
			for _, want := range []string{
				"stt",
				"upstream_status=" + c.wantUpstream,
				"audio_bytes=" + c.wantBytes,
				c.wantReasonFragment,
			} {
				if !strings.Contains(out, want) {
					t.Errorf("log lacks %q; got %q", want, out)
				}
			}
			// \b: "upstream_status=" must not satisfy the status check ('_' is a word char).
			if !regexp.MustCompile(`\bstatus=` + strconv.Itoa(c.wantStatus) + `\b`).MatchString(out) {
				t.Errorf("log lacks status=%d; got %q", c.wantStatus, out)
			}
			if !regexp.MustCompile(`duration_ms=\d+`).MatchString(out) {
				t.Errorf("log lacks duration_ms; got %q", out)
			}
			for _, secret := range []string{sttLogToken, "Bearer", "Authorization", sttLogAudio, sttLogTranscript, "upstream exploded"} {
				if strings.Contains(out, secret) {
					t.Errorf("log leaks %q: %q", secret, out)
				}
			}
		})
	}
}
