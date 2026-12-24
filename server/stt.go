package main

// POST /api/stt — dictation. The browser uploads one recording (multipart field
// `audio`); this server forwards it to the configured STT service (STT_URL) with ITS bearer token
// and returns only {"text": …}. The token never leaves this process: it is not echoed,
// and an upstream error body is not relayed (only its status).
//
// Every error path logs ONE line: reason, our status, the upstream status (0 = never reached),
// duration and the audio byte count. Never the token, any header, the audio, the transcript or
// the upstream body — those are user content or credentials.

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"strings"
	"time"
)

const maxAudioBytes = 16 << 20 // ~15 min of opus; the panel caps recordings at 5 min

type sttProxy struct {
	url    string // e.g. http://stt-api.stt.svc:8000
	token  string
	client *http.Client
}

func newSTTProxy(url, token string) *sttProxy {
	return &sttProxy{url: strings.TrimRight(url, "/"), token: token, client: &http.Client{Timeout: 120 * time.Second}}
}

func (p *sttProxy) enabled() bool { return p.url != "" && p.token != "" }

func (p *sttProxy) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	start := time.Now()
	var audio bytes.Buffer
	upstream := 0
	fail := func(code int, reason, msg string) {
		log.Printf("stt: error reason=%s status=%d upstream_status=%d duration_ms=%d audio_bytes=%d",
			reason, code, upstream, time.Since(start).Milliseconds(), audio.Len())
		writeJSON(w, code, map[string]string{"error": msg})
	}
	if !p.enabled() {
		fail(http.StatusServiceUnavailable, "not_configured", "dictation is not configured on this server")
		return
	}
	// STREAMED, never ParseMultipartForm: that spills any part over its memory limit
	// to a temp file, and this container has a read-only root filesystem — every
	// recording over 1 MiB failed with a misleading 400 (PR #3 audit). The audio is
	// held in memory instead, bounded by maxAudioBytes.
	r.Body = http.MaxBytesReader(w, r.Body, maxAudioBytes+(1<<20))
	tooLarge := func(err error) bool {
		var mbe *http.MaxBytesError
		return errors.As(err, &mbe)
	}
	mr, err := r.MultipartReader()
	if err != nil {
		fail(http.StatusBadRequest, "not_multipart", "expected a multipart upload with an `audio` file")
		return
	}
	var ct, name, language string
	found := false
	for {
		part, err := mr.NextPart()
		if err == io.EOF {
			break
		}
		if err != nil {
			if tooLarge(err) {
				fail(http.StatusRequestEntityTooLarge, "too_large", "recording too large (max 16 MiB)")
			} else {
				fail(http.StatusBadRequest, "unreadable_upload", "could not read the upload")
			}
			return
		}
		switch part.FormName() {
		case "audio":
			found = true
			ct, name = part.Header.Get("Content-Type"), part.FileName()
			n, err := io.Copy(&audio, io.LimitReader(part, maxAudioBytes+1))
			if err != nil || n > maxAudioBytes {
				if err == nil || tooLarge(err) {
					fail(http.StatusRequestEntityTooLarge, "too_large", "recording too large (max 16 MiB)")
				} else {
					fail(http.StatusBadRequest, "unreadable_upload", "could not read the upload")
				}
				return
			}
		case "language":
			b, _ := io.ReadAll(io.LimitReader(part, 64))
			language = strings.TrimSpace(string(b))
		}
		part.Close()
	}
	if !found || audio.Len() == 0 {
		fail(http.StatusBadRequest, "missing_audio", "missing `audio` file")
		return
	}
	if language == "" {
		language = "en"
	}

	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	if ct == "" {
		ct = "application/octet-stream"
	}
	if name == "" {
		name = "audio.webm"
	}
	h := make(textproto.MIMEHeader)
	h.Set("Content-Disposition", fmt.Sprintf(`form-data; name="file"; filename=%q`, name))
	h.Set("Content-Type", ct)
	part, _ := mw.CreatePart(h)
	_, _ = part.Write(audio.Bytes())
	_ = mw.WriteField("language", language)
	_ = mw.WriteField("punctuation", "true")
	_ = mw.Close()

	req, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, p.url+"/v1/audio/transcriptions", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+p.token)
	resp, err := p.client.Do(req)
	if err != nil {
		fail(http.StatusBadGateway, "upstream_unreachable", "the transcription service is unreachable")
		return
	}
	defer resp.Body.Close()
	upstream = resp.StatusCode
	data, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode != http.StatusOK {
		fail(http.StatusBadGateway, "upstream_status", fmt.Sprintf("transcription failed (service answered %d)", resp.StatusCode))
		return
	}
	var out struct {
		Text string `json:"text"`
	}
	if err := json.Unmarshal(data, &out); err != nil {
		fail(http.StatusBadGateway, "upstream_unreadable", "transcription service returned an unreadable answer")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"text": strings.TrimSpace(out.Text)})
}
