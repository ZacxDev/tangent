// Command tangent-ground is the grounding checker's CLI (claudedocs/grounding-design.md §9):
//
//	tangent-ground pull  --domain D [--domain D2] --out claims.lock.json
//	tangent-ground check --lock claims.lock.json --facts facts.json --bindings bindings.json [--json]
//	tangent-ground lint  --facts facts.json --bindings bindings.json
//
// pull calls the Tangent MCP tool export_claims (TANGENT_MCP_URL, required: there is no default endpoint;
// the bearer token is READ from TANGENT_MCP_TOKEN_FILE, default ~/.config/tangent/mcp-token, and never
// printed), verifies the lock's hash and writes it. check and lint never touch the network.
//
// Exit: 0 no fail · 1 at least one fail · 2 bad input (usage, schema, hash, unreadable file, pull error).
package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/ZacxDev/tangent/server/ground"
)

const defaultTokenFile = "~/.config/tangent/mcp-token"

func main() { os.Exit(run(os.Args[1:], os.Stdout, os.Stderr)) }

const usage = `usage:
  tangent-ground pull  --domain D [--domain D2] --out claims.lock.json
  tangent-ground check --lock claims.lock.json --facts facts.json --bindings bindings.json [--json]
  tangent-ground lint  --facts facts.json --bindings bindings.json
`

type multi []string

func (m *multi) String() string     { return strings.Join(*m, ",") }
func (m *multi) Set(s string) error { *m = append(*m, s); return nil }

func run(args []string, stdout, stderr io.Writer) int {
	if len(args) == 0 {
		fmt.Fprint(stderr, usage)
		return 2
	}
	fs := flag.NewFlagSet("tangent-ground "+args[0], flag.ContinueOnError)
	fs.SetOutput(stderr)
	var domains multi
	out := fs.String("out", "", "pull: where to write the lock")
	lock := fs.String("lock", "", "check: the committed claims.lock.json")
	facts := fs.String("facts", "", "check, lint: the project's facts.json")
	bindings := fs.String("bindings", "", "check, lint: the project's bindings.json")
	asJSON := fs.Bool("json", false, "check: print the report as JSON")
	fs.Var(&domains, "domain", "pull: a domain to pull (repeatable)")
	if err := fs.Parse(args[1:]); err != nil {
		return 2
	}
	if fs.NArg() > 0 {
		fmt.Fprintf(stderr, "unexpected argument %q\n%s", fs.Arg(0), usage)
		return 2
	}
	fail := func(err error) int {
		fmt.Fprintf(stderr, "tangent-ground %s: %v\n", args[0], err)
		return 2
	}
	switch args[0] {
	case "pull":
		if len(domains) == 0 || *out == "" {
			fmt.Fprint(stderr, "pull needs --domain and --out\n"+usage)
			return 2
		}
		if err := pull(domains, *out, stdout); err != nil {
			return fail(err)
		}
		return 0
	case "check":
		if *lock == "" || *facts == "" || *bindings == "" {
			fmt.Fprint(stderr, "check needs --lock, --facts and --bindings\n"+usage)
			return 2
		}
		l, err := readWith(*lock, ground.ParseLock)
		if err != nil {
			return fail(err)
		}
		f, err := readWith(*facts, ground.ParseFacts)
		if err != nil {
			return fail(err)
		}
		b, err := readWith(*bindings, ground.ParseBindings)
		if err != nil {
			return fail(err)
		}
		r, err := ground.Check(l, f, b)
		if err != nil {
			return fail(err)
		}
		if *asJSON {
			stdout.Write(append(r.JSON(), '\n'))
		} else {
			stdout.Write(r.Text())
		}
		return r.Exit
	case "lint":
		if *facts == "" || *bindings == "" {
			fmt.Fprint(stderr, "lint needs --facts and --bindings\n"+usage)
			return 2
		}
		f, err := readWith(*facts, ground.ParseFacts)
		if err != nil {
			return fail(err)
		}
		b, err := readWith(*bindings, ground.ParseBindings)
		if err != nil {
			return fail(err)
		}
		fmt.Fprintf(stdout, "ok: %s: %d facts, %d items, %d recipes, %d texts; bindings: %d domains, %d bound, %d exempt\n",
			f.Project, len(f.Facts), len(f.Items), len(f.Graph.Recipes), len(f.Texts), len(b.Domains), len(b.Bind), len(b.Exempt))
		return 0
	}
	fmt.Fprintf(stderr, "unknown command %q\n%s", args[0], usage)
	return 2
}

func readWith[T any](path string, parse func([]byte) (*T, error)) (*T, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	return parse(b)
}

func expandHome(p string) (string, error) {
	if !strings.HasPrefix(p, "~/") {
		return p, nil
	}
	h, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(h, p[2:]), nil
}

// pull fetches the lock with export_claims, verifies it and writes it atomically.
func pull(domains []string, out string, stdout io.Writer) error {
	url := os.Getenv("TANGENT_MCP_URL")
	if url == "" {
		return errors.New("TANGENT_MCP_URL is not set: set it to the Tangent MCP endpoint (e.g. https://tangent.example/mcp)")
	}
	tokenFile := os.Getenv("TANGENT_MCP_TOKEN_FILE")
	if tokenFile == "" {
		tokenFile = defaultTokenFile
	}
	tokenFile, err := expandHome(tokenFile)
	if err != nil {
		return err
	}
	tb, err := os.ReadFile(tokenFile)
	if err != nil {
		return fmt.Errorf("reading the MCP token (TANGENT_MCP_TOKEN_FILE): %w", err)
	}
	token := strings.TrimSpace(string(tb))
	if token == "" {
		return fmt.Errorf("the MCP token file %s is empty", tokenFile)
	}
	sort.Strings(domains)
	body, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/call",
		"params": map[string]any{"name": "export_claims", "arguments": map[string]any{"domains": domains}}})
	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json, text/event-stream")
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := (&http.Client{Timeout: 60 * time.Second}).Do(req)
	if err != nil {
		return fmt.Errorf("calling %s: %w", url, err)
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 64<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("%s answered HTTP %d", url, resp.StatusCode)
	}
	msg := raw
	if strings.HasPrefix(resp.Header.Get("Content-Type"), "text/event-stream") {
		if msg, err = sseResponse(raw); err != nil {
			return err
		}
	}
	var rpc struct {
		Result *struct {
			Content []struct {
				Type string `json:"type"`
				Text string `json:"text"`
			} `json:"content"`
			IsError bool `json:"isError"`
		} `json:"result"`
		Error *struct {
			Code    int    `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.Unmarshal(msg, &rpc); err != nil {
		return fmt.Errorf("the server's answer is not JSON-RPC: %w", err)
	}
	switch {
	case rpc.Error != nil:
		return fmt.Errorf("export_claims: JSON-RPC error %d: %s", rpc.Error.Code, rpc.Error.Message)
	case rpc.Result == nil || len(rpc.Result.Content) != 1 || rpc.Result.Content[0].Type != "text":
		return errors.New("export_claims: the answer has no single text content")
	case rpc.Result.IsError:
		return fmt.Errorf("export_claims refused: %s", rpc.Result.Content[0].Text)
	}
	l, err := ground.ParseLock([]byte(rpc.Result.Content[0].Text))
	if err != nil {
		return fmt.Errorf("the pulled lock does not verify: %w", err)
	}
	if got := strings.Join(l.Domains, ","); got != strings.Join(domains, ",") {
		return fmt.Errorf("asked for domains %v, the lock covers %v", domains, l.Domains)
	}
	b, err := ground.MarshalLock(l)
	if err != nil {
		return err
	}
	if _, err := ground.ParseLock(b); err != nil {
		return fmt.Errorf("the lock as written would not verify: %w", err)
	}
	tmp := out + ".tmp"
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return err
	}
	if err := os.Rename(tmp, out); err != nil {
		os.Remove(tmp)
		return err
	}
	fmt.Fprintf(stdout, "wrote %s: %d claims in %s, sha256 %s\n", out, len(l.Claims), strings.Join(l.Domains, ","), l.SHA256)
	return nil
}

// sseResponse is the JSON-RPC response carried by a text/event-stream body: the data of the first
// event whose JSON has an id (a response, not a notification).
func sseResponse(raw []byte) ([]byte, error) {
	sc := bufio.NewScanner(bytes.NewReader(raw))
	sc.Buffer(make([]byte, 1<<20), 64<<20)
	var data []string
	flush := func() []byte {
		if len(data) == 0 {
			return nil
		}
		d := []byte(strings.Join(data, "\n"))
		data = nil
		var probe struct {
			ID json.RawMessage `json:"id"`
		}
		if json.Unmarshal(d, &probe) == nil && len(probe.ID) > 0 && string(probe.ID) != "null" {
			return d
		}
		return nil
	}
	for sc.Scan() {
		line := sc.Text()
		if line == "" {
			if d := flush(); d != nil {
				return d, nil
			}
			continue
		}
		if v, ok := strings.CutPrefix(line, "data:"); ok {
			data = append(data, strings.TrimPrefix(v, " "))
		}
	}
	if d := flush(); d != nil {
		return d, nil
	}
	return nil, errors.New("the event stream carried no JSON-RPC response")
}
