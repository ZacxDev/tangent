package main

// End to end: the real binary (go build), real files, exit codes read from the process.

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/ZacxDev/tangent/server/ground"
)

func buildCLI(t *testing.T) string {
	t.Helper()
	bin := filepath.Join(t.TempDir(), "tangent-ground")
	if out, err := exec.Command("go", "build", "-o", bin, ".").CombinedOutput(); err != nil {
		t.Fatalf("go build: %v\n%s", err, out)
	}
	return bin
}

func runCLI(t *testing.T, bin string, env []string, args ...string) (int, string, string) {
	t.Helper()
	cmd := exec.Command(bin, args...)
	cmd.Env = append(os.Environ(), env...)
	var out, errb bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errb
	err := cmd.Run()
	var ee *exec.ExitError
	switch {
	case err == nil:
		return 0, out.String(), errb.String()
	case errors.As(err, &ee):
		return ee.ExitCode(), out.String(), errb.String()
	}
	t.Fatalf("run %v: %v", args, err)
	return -1, "", ""
}

func write(t *testing.T, dir, name, body string) string {
	t.Helper()
	p := filepath.Join(dir, name)
	if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
	return p
}

const heatClaim = `{"id":"heat-order","domain":"peppers","kind":"fact","statement":"Ghost is hotter than jalapeño.","verdict":"supported",
 "verdict_reason":null,"confidence":"high","period":null,"region":null,"departs":"","options":[],"note":null,"reviewed":true,"version":2,
 "grounds":[],"cites":[{"title":"A","url":"https://a.example/1","quote":"q"},{"title":"B","url":"https://b.example/2","quote":"q"}],
 "form":{"type":"order","attribute":"heat","subjects":["ghost","jalapeno"]}}`

func TestCheckExitCodes(t *testing.T) {
	bin := buildCLI(t)
	dir := t.TempDir()
	var c ground.Claim
	if err := json.Unmarshal([]byte(heatClaim), &c); err != nil {
		t.Fatal(err)
	}
	l, err := ground.LockOf([]string{"peppers"}, []ground.Claim{c})
	if err != nil {
		t.Fatal(err)
	}
	lb, _ := ground.MarshalLock(l)
	lock := write(t, dir, "claims.lock.json", string(lb))
	bindings := write(t, dir, "bindings.json", `{"schema":1,"domains":["peppers"],
	 "subjects":{"peppers/ghost":"HH_Ghost","peppers/jalapeno":"HH_Jalapeno"},
	 "bind":{"HH_Ghost":["peppers/heat-order"],"HH_Jalapeno":["peppers/heat-order"]},"exempt":{"HH_Sown":"a growth stage"}}`)
	factsOf := func(ghost string) string {
		return `{"schema":1,"project":"heat-and-harvest","scales":{"heat":["none","warm","hot","blazing"]},
		 "facts":[{"subject":"HH_Ghost","attribute":"heat","value":"` + ghost + `","unit":null,"where":"content.py:120"},
		          {"subject":"HH_Jalapeno","attribute":"heat","value":"warm","unit":null,"where":"content.py:80"}],
		 "items":[{"key":"HH_Ghost"},{"key":"HH_Jalapeno"},{"key":"HH_Sown"}],"graph":{"start":[],"recipes":[]},"texts":[]}`
	}
	good := write(t, dir, "good.json", factsOf("blazing"))
	planted := write(t, dir, "planted.json", factsOf("none"))

	code, out, errOut := runCLI(t, bin, nil, "check", "--lock", lock, "--facts", good, "--bindings", bindings)
	if code != 0 || out != "0 fail, 0 warn, 0 info (lock "+l.SHA256+")\n" {
		t.Fatalf("real tree: exit %d\n%s%s", code, out, errOut)
	}
	code, out, _ = runCLI(t, bin, nil, "check", "--lock", lock, "--facts", planted, "--bindings", bindings)
	want := "fail\tpeppers/heat-order\tghost>jalapeno\tinversion\tghost (HH_Ghost) heat is \"none\", below jalapeno (HH_Jalapeno) heat \"warm\"; the claim ranks ghost higher\t(content.py:120; content.py:80)\n" +
		"1 fail, 0 warn, 0 info (lock " + l.SHA256 + ")\n"
	if code != 1 || out != want {
		t.Fatalf("planted inversion: exit %d\n%s\nwant\n%s", code, out, want)
	}
	code, out, _ = runCLI(t, bin, nil, "check", "--lock", lock, "--facts", planted, "--bindings", bindings, "--json")
	if code != 1 || !strings.HasPrefix(out, `{"schema":1,"project":"heat-and-harvest","lock_sha256":"`+l.SHA256+`","exit":1,"summary":{"fail":1,"warn":0,"info":0},"findings":[{"severity":"fail","claim":"peppers/heat-order","subject":"ghost>jalapeno","code":"inversion",`) {
		t.Fatalf("--json: exit %d %s", code, out)
	}

	edited := write(t, dir, "edited.lock.json", strings.Replace(string(lb), `"Ghost is hotter`, `"Ghost is far hotter`, 1))
	for name, args := range map[string][]string{
		"hand-edited lock": {"check", "--lock", edited, "--facts", good, "--bindings", bindings},
		"unreadable facts": {"check", "--lock", lock, "--facts", filepath.Join(dir, "nope.json"), "--bindings", bindings},
		"facts off schema": {"check", "--lock", lock, "--facts", write(t, dir, "bad.json", `{"schema":2,"project":"p"}`), "--bindings", bindings},
		"missing flag":     {"check", "--lock", lock},
		"unknown command":  {"verify"},
	} {
		if code, _, errOut := runCLI(t, bin, nil, args...); code != 2 || errOut == "" {
			t.Errorf("%s: exit %d (stderr %q), want 2", name, code, errOut)
		}
	}
	if code, _, errOut := runCLI(t, bin, nil, "check", "--lock", edited, "--facts", good, "--bindings", bindings); !strings.Contains(errOut, "edited by hand") {
		t.Errorf("hand-edited lock: exit %d, stderr %q", code, errOut)
	}
	if code, out, _ := runCLI(t, bin, nil, "lint", "--facts", good, "--bindings", bindings); code != 0 ||
		out != "ok: heat-and-harvest: 2 facts, 3 items, 0 recipes, 0 texts; bindings: 1 domains, 2 bound, 1 exempt\n" {
		t.Errorf("lint: exit %d %q", code, out)
	}
}

// pull has no default endpoint: with TANGENT_MCP_URL unset or empty it exits 2 naming the variable,
// before reading the token or touching the network, and writes no lock.
func TestPullRequiresMCPURL(t *testing.T) {
	bin := buildCLI(t)
	dir := t.TempDir()
	token := write(t, dir, "token", "a-token-that-must-never-be-sent\n")
	var base []string
	for _, kv := range os.Environ() {
		if !strings.HasPrefix(kv, "TANGENT_MCP_URL=") {
			base = append(base, kv)
		}
	}
	for name, env := range map[string][]string{
		"unset": {"TANGENT_MCP_TOKEN_FILE=" + token},
		"empty": {"TANGENT_MCP_URL=", "TANGENT_MCP_TOKEN_FILE=" + token},
	} {
		out := filepath.Join(dir, name+".lock.json")
		cmd := exec.Command(bin, "pull", "--domain", "peppers", "--out", out)
		cmd.Env = append(append([]string{}, base...), env...)
		var so, se bytes.Buffer
		cmd.Stdout, cmd.Stderr = &so, &se
		err := cmd.Run()
		var ee *exec.ExitError
		if !errors.As(err, &ee) || ee.ExitCode() != 2 {
			t.Errorf("%s: err %v, want exit 2 (stdout %q, stderr %q)", name, err, so.String(), se.String())
		}
		if want := "tangent-ground pull: TANGENT_MCP_URL is not set: set it to the Tangent MCP endpoint (e.g. https://tangent.example/mcp)\n"; se.String() != want {
			t.Errorf("%s: stderr %q, want %q", name, se.String(), want)
		}
		if _, err := os.Stat(out); !errors.Is(err, os.ErrNotExist) {
			t.Errorf("%s: a lock was written (%v)", name, err)
		}
	}
}

func TestSSEResponse(t *testing.T) {
	got, err := sseResponse([]byte("event: message\ndata: {\"jsonrpc\":\"2.0\",\"method\":\"notifications/progress\"}\n\nevent: message\ndata: {\"jsonrpc\":\"2.0\",\"id\":1,\ndata: \"result\":{}}\n\n"))
	if err != nil {
		t.Fatal(err)
	}
	if string(got) != "{\"jsonrpc\":\"2.0\",\"id\":1,\n\"result\":{}}" {
		t.Fatalf("sseResponse = %q", got)
	}
	if _, err := sseResponse([]byte("data: {\"jsonrpc\":\"2.0\",\"method\":\"x\"}\n\n")); err == nil {
		t.Fatal("a stream with only notifications must be an error")
	}
}
