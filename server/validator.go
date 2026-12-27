package main

// Running the P1 module validator (lib/validate-module.mjs) from the web server, and parsing the
// module document every gate shares.
//
// The validator is node code (it runs lesson-engine.js's own [[term]] parser), so the web image
// ships node (distroless nodejs) and a validator directory (server/Dockerfile, stage `validator`):
//
//	$MODULE_VALIDATOR_DIR/lib/validate-module.mjs, lib/lesson-validator.mjs, app.js, lesson-engine.js
//	$MODULE_VALIDATOR_DIR/static-slugs.txt   the static topic slugs, generated at image build time
//
// The CLI contract (P1): stdin one JSON document, stdout one JSON line {ok, errors}, exit 0 ok,
// 1 refused, 2 bad input / cannot run. A run is bounded by validatorTimeout.

import (
	"bufio"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const validatorTimeout = 10 * time.Second

type validatorIssue struct {
	Path    string `json:"path"`
	Message string `json:"message"`
}

type validationResult struct {
	OK     bool             `json:"ok"`
	Errors []validatorIssue `json:"errors"`
}

// errValidatorUnavailable: the validator could not run (node missing, timed out, garbage output).
// The message is for the agent: stop, it is a server problem, not the module's.
type errValidatorUnavailable struct{ msg string }

func (e errValidatorUnavailable) Error() string { return e.msg }

type moduleValidator struct {
	node      string // node binary
	dir       string // MODULE_VALIDATOR_DIR
	slugsFile string
	timeout   time.Duration
	slots     chan struct{} // concurrent node runs (each peaks at ~56 MiB RSS; the web pod's limit is small)
}

const maxValidatorRuns = 2

func newModuleValidator(node, dir string) *moduleValidator {
	return &moduleValidator{node: node, dir: dir, slugsFile: filepath.Join(dir, "static-slugs.txt"), timeout: validatorTimeout,
		slots: make(chan struct{}, maxValidatorRuns)}
}

// staticSlugs reads the static topic slugs (one per line; '#' comments and blanks ignored), the
// same file the validator CLI gets with --static-slugs.
func (v *moduleValidator) staticSlugs() (map[string]bool, error) {
	f, err := os.Open(v.slugsFile)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	out := map[string]bool{}
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		if l := strings.TrimSpace(sc.Text()); l != "" && !strings.HasPrefix(l, "#") {
			out[l] = true
		}
	}
	if err := sc.Err(); err != nil {
		return nil, err
	}
	if len(out) == 0 {
		return nil, fmt.Errorf("%s lists no slugs", v.slugsFile)
	}
	return out, nil
}

// Validate runs the CLI on doc. A refusal (exit 1) and bad input (exit 2) are results (OK false,
// the validator's errors verbatim); errValidatorUnavailable means it did not run to a verdict.
func (v *moduleValidator) Validate(ctx context.Context, doc []byte) (validationResult, error) {
	script := filepath.Join(v.dir, "lib", "validate-module.mjs")
	if v.slots != nil {
		select {
		case v.slots <- struct{}{}:
			defer func() { <-v.slots }()
		case <-ctx.Done():
			return validationResult{}, errValidatorUnavailable{"the module validator is busy; retry in a moment"}
		}
	}
	ctx, cancel := context.WithTimeout(ctx, v.timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, v.node, script, "--root", v.dir, "--static-slugs", v.slugsFile)
	cmd.Stdin = bytes.NewReader(doc)
	cmd.Dir = v.dir
	cmd.Env = []string{"NODE_OPTIONS=--max-old-space-size=256"}
	cmd.WaitDelay = time.Second
	var stdout, stderr bytes.Buffer
	cmd.Stdout, cmd.Stderr = &limitedBuffer{b: &stdout, n: 4 << 20}, &limitedBuffer{b: &stderr, n: 64 << 10}
	err := cmd.Run()
	if ctx.Err() == context.DeadlineExceeded {
		return validationResult{}, errValidatorUnavailable{fmt.Sprintf("the module validator timed out after %s; retry once, and if it times out again stop and tell the learner (a server problem, not the module)", v.timeout)}
	}
	var ee *exec.ExitError
	if err != nil && !errors.As(err, &ee) {
		return validationResult{}, errValidatorUnavailable{fmt.Sprintf("the module validator cannot run on this server (%v); stop and tell the learner: the operator must fix the server", err)}
	}
	var res validationResult
	line := bytes.TrimSpace(stdout.Bytes())
	if jerr := json.Unmarshal(line, &res); jerr != nil || res.Errors == nil {
		return validationResult{}, errValidatorUnavailable{fmt.Sprintf("the module validator gave no verdict (exit %d: %s); stop and tell the learner", cmd.ProcessState.ExitCode(), strings.TrimSpace(firstNonEmpty(stderr.String(), string(line))))}
	}
	code := cmd.ProcessState.ExitCode()
	if (code == 0) != (res.OK && len(res.Errors) == 0) || code > 2 {
		return validationResult{}, errValidatorUnavailable{fmt.Sprintf("the module validator's exit code %d contradicts its output; stop and tell the learner", code)}
	}
	return res, nil
}

type limitedBuffer struct {
	b *bytes.Buffer
	n int
}

func (l *limitedBuffer) Write(p []byte) (int, error) {
	if room := l.n - l.b.Len(); room > 0 {
		if len(p) > room {
			l.b.Write(p[:room])
		} else {
			l.b.Write(p)
		}
	}
	return len(p), nil
}

// ---------------------------------------------------------------- the module document

const maxModuleDocBytes = 1 << 20 // the validator's stdin cap

// parseModuleDoc reads the agent's module document — a JSON object, or a string holding one — into
// the canonical form every gate uses: compact JSON with sorted keys and numbers kept as written.
// Only the shape needed to address it is checked here; the validator judges everything else.
func parseModuleDoc(in any) (*moduleDoc, error) {
	var raw []byte
	switch t := in.(type) {
	case nil:
		return nil, errors.New("module_json is required: the whole module document { slug, title, lesson, report_md, claims }")
	case string:
		raw = []byte(t)
	default:
		b, err := json.Marshal(t)
		if err != nil {
			return nil, fmt.Errorf("module_json is not JSON: %v", err)
		}
		raw = b
	}
	if len(raw) > maxModuleDocBytes {
		return nil, fmt.Errorf("module_json is %d bytes (limit %d)", len(raw), maxModuleDocBytes)
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var tree map[string]any
	if err := dec.Decode(&tree); err != nil || tree == nil {
		return nil, fmt.Errorf("module_json must be ONE JSON object { slug, title, lesson, report_md, claims }: %v", err)
	}
	if dec.More() {
		return nil, errors.New("module_json has data after the JSON object")
	}
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(tree); err != nil {
		return nil, err
	}
	canon := bytes.TrimRight(buf.Bytes(), "\n")
	sum := sha256.Sum256(canon)
	d := &moduleDoc{Canonical: canon, Hash: hex.EncodeToString(sum[:]), Tree: tree}
	d.Slug, _ = tree["slug"].(string)
	d.Title, _ = tree["title"].(string)
	d.Lesson, _ = tree["lesson"].(map[string]any)
	d.ReportMD, _ = tree["report_md"].(string)
	if d.Lesson == nil {
		d.Lesson = map[string]any{}
	}
	if c, ok := tree["claims"]; ok {
		b, _ := json.Marshal(c)
		if err := json.Unmarshal(b, &d.Claims); err != nil {
			return nil, errors.New(`claims must be an array of { "path", "url", "quote" } strings`)
		}
	}
	return d, nil
}
