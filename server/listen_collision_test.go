package main

import (
	"os"
	"path/filepath"
	"testing"
)

// MCP_LISTEN must not share a port with LISTEN / LLM_LISTEN. The old check compared the raw
// strings, so ":8080" vs "0.0.0.0:8080" (or "localhost:8092" vs ":8092") slipped through and the
// collision only surfaced at runtime as a fatal "address already in use".
func TestMCPListenCollisionIsByPortNotString(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "study-index.json")
	if err := os.WriteFile(path, []byte(fixtureIndex), 0o644); err != nil {
		t.Fatal(err)
	}
	for _, c := range []struct {
		name                 string
		listen, llm, mcpAddr string
		wantErr              bool
	}{
		// collisions the raw-string compare missed
		{"wildcard vs 0.0.0.0", ":8080", "", "0.0.0.0:8080", true},
		{"0.0.0.0 vs wildcard", "0.0.0.0:8080", "", ":8080", true},
		{"[::] vs wildcard", "[::]:8080", "", ":8080", true},
		{"localhost vs wildcard", ":8092", "", "localhost:8092", true},
		{"loopback vs wildcard", ":8092", "", "127.0.0.1:8092", true},
		{"loopback vs 0.0.0.0", "0.0.0.0:8092", "", "127.0.0.1:8092", true},
		{"localhost vs 127.0.0.1", "127.0.0.1:8092", "", "localhost:8092", true},
		{"LLM wildcard vs 0.0.0.0", ":8080", ":8090", "0.0.0.0:8090", true},
		{"LLM localhost vs wildcard", ":8080", "localhost:8090", ":8090", true},
		{"localhost vs ::1", "[::1]:8092", "", "localhost:8092", true},
		{"hostname vs wildcard", ":8092", "", "tangent.internal:8092", true},
		{"same hostname, different case", "Tangent.Internal:8092", "", "tangent.internal:8092", true},
		{"[::1] vs 0:0:0:0:0:0:0:1", "[::1]:8092", "", "[0:0:0:0:0:0:0:1]:8092", true},
		// collisions the old check already caught (invariant guards)
		{"identical to LISTEN", ":8080", "", ":8080", true},
		{"identical to LLM", ":8080", ":8090", ":8090", true},
		{"empty MCP_LISTEN", ":8080", "", "", true},
		{"no port", ":8080", "", "127.0.0.1", true},
		{"malformed LISTEN fails config", "8080", "", ":8092", true},
		// distinct listeners that MUST be accepted
		{"different port", ":8080", ":8090", ":8092", false},
		{"different port, 0.0.0.0", "0.0.0.0:8080", "", "0.0.0.0:8092", false},
		{"same port, distinct specific hosts", "10.0.0.1:8080", "", "127.0.0.1:8080", false},
		{"same port, two loopback IPs", "127.0.0.1:8080", "", "127.0.0.2:8080", false},
		{"same port, localhost vs a LAN IP", "10.0.0.1:8092", "", "localhost:8092", false},
		{"same port, two hostnames", "a.internal:8092", "", "b.internal:8092", false},
		{"LLM disabled (empty) is not a collision", ":8080", "", ":8091", false},
	} {
		t.Run(c.name, func(t *testing.T) {
			cfg := config{Listen: c.listen, LLMListen: c.llm, MCPListen: c.mcpAddr, MCPToken: mcpTestToken, StudyIndex: path}
			s, err := mcpServerFor(cfg, nil, tutorGuards{}, nil, nil, nil)
			if c.wantErr && (err == nil || s != nil) {
				t.Fatalf("LISTEN=%q LLM_LISTEN=%q MCP_LISTEN=%q: want a collision error, got server %v", c.listen, c.llm, c.mcpAddr, s)
			}
			if !c.wantErr && (err != nil || s == nil) {
				t.Fatalf("LISTEN=%q LLM_LISTEN=%q MCP_LISTEN=%q: want accepted, got err %v", c.listen, c.llm, c.mcpAddr, err)
			}
		})
	}
}
