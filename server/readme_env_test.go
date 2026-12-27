package main

// The README's environment tables against the variables the server actually reads (design §7 P6:
// "the README env table matches config"). Both sides are read from SOURCE: the variables are every
// string literal loadConfig passes to env(...) or os.Getenv(...) (go/ast, so a variable read in a
// nested default counts too), and the README's are every backticked name in the first column of the
// tables under "## Configuration" and "## Books". It fails when either side grows or shrinks.

import (
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"reflect"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"testing"
)

// bookEnvVars: the book variables (P1-P6), which the README keeps in its Books section.
var bookEnvVars = []string{"BOOK_JOB_CAP_USD", "BOOK_JUDGE_MODEL", "BOOK_LOC_SRU_HTTP", "EMBED_MODEL"}

// configEnvVars: the variables loadConfig (main.go) reads, sorted.
func configEnvVars(t *testing.T, path string) []string {
	t.Helper()
	f, err := parser.ParseFile(token.NewFileSet(), path, nil, 0)
	if err != nil {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	found := false
	for _, d := range f.Decls {
		fn, ok := d.(*ast.FuncDecl)
		if !ok || fn.Name.Name != "loadConfig" {
			continue
		}
		found = true
		ast.Inspect(fn, func(n ast.Node) bool {
			call, ok := n.(*ast.CallExpr)
			if !ok || len(call.Args) == 0 {
				return true
			}
			switch f := call.Fun.(type) {
			case *ast.Ident:
				if f.Name != "env" {
					return true
				}
			case *ast.SelectorExpr:
				if x, ok := f.X.(*ast.Ident); !ok || x.Name != "os" || (f.Sel.Name != "Getenv" && f.Sel.Name != "LookupEnv") {
					return true
				}
			default:
				return true
			}
			if lit, ok := call.Args[0].(*ast.BasicLit); ok && lit.Kind == token.STRING {
				if s, err := strconv.Unquote(lit.Value); err == nil {
					seen[s] = true
				}
			}
			return true
		})
	}
	if !found {
		t.Fatalf("%s has no loadConfig: the instrument cannot see the config", path)
	}
	return sortedKeys(seen)
}

var readmeEnvName = regexp.MustCompile("`([A-Z][A-Z0-9_]+)`")

// readmeEnvVars: the backticked names in the first column of every table row under each section
// heading, by section.
func readmeEnvVars(t *testing.T, path string, sections ...string) map[string][]string {
	t.Helper()
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	out := map[string][]string{}
	cur := ""
	for _, line := range strings.Split(string(raw), "\n") {
		if strings.HasPrefix(line, "## ") {
			cur = strings.TrimSpace(strings.TrimPrefix(line, "## "))
			continue
		}
		want := false
		for _, s := range sections {
			want = want || s == cur
		}
		if !want || !strings.HasPrefix(line, "| `") {
			continue
		}
		first := strings.SplitN(strings.TrimPrefix(line, "|"), "|", 2)[0]
		for _, m := range readmeEnvName.FindAllStringSubmatch(first, -1) {
			out[cur] = append(out[cur], m[1])
		}
	}
	for k := range out {
		sort.Strings(out[k])
	}
	return out
}

func sortedKeys(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func diffSets(a, b []string) (onlyA, onlyB []string) {
	inA, inB := map[string]bool{}, map[string]bool{}
	for _, x := range a {
		inA[x] = true
	}
	for _, x := range b {
		inB[x] = true
	}
	for _, x := range a {
		if !inB[x] {
			onlyA = append(onlyA, x)
		}
	}
	for _, x := range b {
		if !inA[x] {
			onlyB = append(onlyB, x)
		}
	}
	return onlyA, onlyB
}

// 🔴 Every variable the server reads is documented, every documented one is read, and the book
// variables are exactly the Books section's table (and only there).
func TestReadmeEnvTablesMatchConfig(t *testing.T) {
	cfg := configEnvVars(t, "main.go")
	tables := readmeEnvVars(t, "../README.md", "Configuration", "Books")
	var documented []string
	for _, s := range []string{"Configuration", "Books"} {
		documented = append(documented, tables[s]...)
	}
	sort.Strings(documented)
	if len(cfg) < 30 || len(tables["Configuration"]) < 25 {
		t.Fatalf("read %d config variable(s) and %d README row name(s): the instrument is broken, not the docs", len(cfg), len(tables["Configuration"]))
	}
	undocumented, unread := diffSets(cfg, documented)
	if len(undocumented) > 0 || len(unread) > 0 {
		t.Errorf("README env tables vs loadConfig: read but not documented %v; documented but not read %v", undocumented, unread)
	}
	if !reflect.DeepEqual(tables["Books"], bookEnvVars) {
		t.Errorf("the README Books table names %v, want exactly %v", tables["Books"], bookEnvVars)
	}
	var bookInConfig []string
	for _, v := range cfg {
		if strings.HasPrefix(v, "BOOK_") || strings.HasPrefix(v, "EMBED_") {
			bookInConfig = append(bookInConfig, v)
		}
	}
	if !reflect.DeepEqual(bookInConfig, bookEnvVars) {
		t.Errorf("loadConfig reads the book variables %v; the ledger (and the README Books table) has %v", bookInConfig, bookEnvVars)
	}
	for _, v := range tables["Configuration"] {
		for _, b := range bookEnvVars {
			if v == b {
				t.Errorf("%s is in the Configuration table too: book variables live in the Books table only", v)
			}
		}
	}
	t.Logf("%d variables read by loadConfig; %d documented (%d in Books)", len(cfg), len(documented), len(tables["Books"]))
}

// cliEnvVars: every string literal passed to os.Getenv / os.LookupEnv anywhere in a Go file.
func cliEnvVars(t *testing.T, path string) []string {
	t.Helper()
	f, err := parser.ParseFile(token.NewFileSet(), path, nil, 0)
	if err != nil {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	ast.Inspect(f, func(n ast.Node) bool {
		call, ok := n.(*ast.CallExpr)
		if !ok || len(call.Args) == 0 {
			return true
		}
		sel, ok := call.Fun.(*ast.SelectorExpr)
		if !ok {
			return true
		}
		if x, ok := sel.X.(*ast.Ident); !ok || x.Name != "os" || (sel.Sel.Name != "Getenv" && sel.Sel.Name != "LookupEnv") {
			return true
		}
		if lit, ok := call.Args[0].(*ast.BasicLit); ok && lit.Kind == token.STRING {
			if s, err := strconv.Unquote(lit.Value); err == nil {
				seen[s] = true
			}
		}
		return true
	})
	return sortedKeys(seen)
}

// 🔴 The tangent-ground CLI's variables are exactly the README Grounding table, and none of them is
// in the server's tables (the server does not read them).
func TestReadmeGroundingTableMatchesCLI(t *testing.T) {
	cli := cliEnvVars(t, "cmd/tangent-ground/main.go")
	tables := readmeEnvVars(t, "../README.md", "Grounding", "Configuration", "Books")
	if len(cli) == 0 {
		t.Fatal("read no variable from the CLI: the instrument is broken, not the docs")
	}
	if !reflect.DeepEqual(tables["Grounding"], cli) {
		t.Errorf("the README Grounding table names %v; the CLI reads %v", tables["Grounding"], cli)
	}
	for _, v := range cli {
		for _, s := range []string{"Configuration", "Books"} {
			for _, d := range tables[s] {
				if d == v {
					t.Errorf("%s is in the %s table, but only the CLI reads it", v, s)
				}
			}
		}
	}
	t.Logf("CLI reads %v", cli)
}
