package main

// Grounding in the operator MCP (claudedocs/grounding-design.md §10): put_claims, export_claims and
// check_grounding over rh.ground_claims (ground_store.go), bound to ONE owner
// (LEGACY_THREADS_USER) exactly like the modules and books — no tool takes a user. list_claims and
// get_claim (mcp_claims.go) also read this store. Registered only with a database and that owner.
//
// 🔴 There is NO review tool here: the review mark is the operator's personal judgement, and every
// agent holds the same MCP bearer token, so no MCP tool can tell the operator from an agent. It is set
// only by POST /api/ground/review (ground_web.go) under the operator's own logged-in session.

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"strings"
	"time"

	"github.com/ZacxDev/tangent/server/ground"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

type putClaimsIn struct {
	Domain string           `json:"domain" jsonschema:"the claims' domain, e.g. peppers: ^[a-z0-9][a-z0-9-]{0,62}$"`
	Claims []ground.ClaimIn `json:"claims" jsonschema:"1-200 claims (the get_claim shape); each is written or refused on its own"`
}

type exportClaimsIn struct {
	Domains []string `json:"domains" jsonschema:"the domains to export, e.g. [\"peppers\"]"`
}

type checkGroundingIn struct {
	Facts    map[string]any `json:"facts" jsonschema:"the project's facts.json object (schema 1)"`
	Bindings map[string]any `json:"bindings" jsonschema:"the project's bindings.json object (schema 1)"`
	Domains  []string       `json:"domains,omitempty" jsonschema:"the domains to check against (default: bindings.domains)"`
}

func registerGroundTools(s *mcp.Server, gs *groundStore, owner string) {
	closedWorld, destructive := false, true
	mcp.AddTool(s, &mcp.Tool{Name: "put_claims",
		Description: "Write grounded claims into the operator's claim store (one domain per call; spends nothing, no LLM). Each claim is upserted or refused on its own, deterministically: a fact or convention needs at least one ground or cite and a verdict; fiction has no verdict; an abstraction may have one or none; verdict supported needs evidence from at least 2 distinct source URLs; every ground must resolve: module = a built-in topic slug (list_topics kind topic; it wins on a slug shared with a module; side-section lessons are not topics) or else one of the operator's published modules; path = an evidence text only (an explain paragraph lesson.concepts[2].explain[0], a glossary definition lesson.glossary.<key>.def, a trail answer lesson.concepts[0].trails[1].a); quote = at least 20 characters, verbatim in the lesson text at path or (modules only) in a source the module cites for that path. A topic ground's URLs are the sources of the concept holding the path (or the glossary entry's source); a module ground's are the module's claims at that path; form must parse (order, before, range, is, requires, never, pattern); if_version, when given, must equal the stored version. A content change bumps the version and clears the operator's review mark (which only the operator sets, in the web app); reviewed and version in the input are ignored. Returns per claim result ok or refused: <reason>, and the version.",
		Annotations: &mcp.ToolAnnotations{Title: "Write grounded claims", DestructiveHint: &destructive, IdempotentHint: true, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in putClaimsIn) (*mcp.CallToolResult, any, error) {
			ctx, cancel := context.WithTimeout(ctx, 60*time.Second)
			defer cancel()
			res, err := gs.Put(ctx, owner, strings.TrimSpace(in.Domain), in.Claims)
			if err != nil {
				return nil, nil, groundToolError(err)
			}
			return compact(map[string]any{"domain": strings.TrimSpace(in.Domain), "results": res}), nil, nil
		})
	mcp.AddTool(s, &mcp.Tool{Name: "export_claims",
		Description: "Export the operator's grounded claims of the given domains as a claims.lock.json object: {schema, source, domains, sha256, claims} with claims sorted by domain then id, each ground's status (ok or missing) computed now, and sha256 over the canonical JSON of the claims. tangent-ground pull writes exactly this; CI checks offline against it.",
		Annotations: &mcp.ToolAnnotations{Title: "Export a claims lock", ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in exportClaimsIn) (*mcp.CallToolResult, any, error) {
			ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
			defer cancel()
			l, err := gs.Export(ctx, owner, in.Domains)
			if err != nil {
				return nil, nil, groundToolError(err)
			}
			b, err := ground.MarshalLock(l)
			if err != nil {
				return nil, nil, groundToolError(err)
			}
			return textResult(strings.TrimSuffix(string(b), "\n")), nil, nil
		})
	mcp.AddTool(s, &mcp.Tool{Name: "check_grounding",
		Description: "Run the grounding checker on a project's facts and bindings against the operator's LIVE claims (the same checker and report as tangent-ground check --json): findings sorted by severity (fail, warn, info), claim, subject and code, with exit 1 when anything fails. Bad input (schema, an unknown domain) is an error. Never writes.",
		Annotations: &mcp.ToolAnnotations{Title: "Check a project against live claims", ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in checkGroundingIn) (*mcp.CallToolResult, any, error) {
			ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
			defer cancel()
			fb, err := json.Marshal(in.Facts)
			if err != nil {
				return nil, nil, errors.New("facts is not JSON")
			}
			bb, err := json.Marshal(in.Bindings)
			if err != nil {
				return nil, nil, errors.New("bindings is not JSON")
			}
			r, err := gs.CheckGrounding(ctx, owner, fb, bb, in.Domains)
			if err != nil {
				return nil, nil, groundToolError(err)
			}
			return textResult(string(r.JSON())), nil, nil
		})
}

// groundToolError passes refusals the caller can act on and keeps the store's own failures generic.
func groundToolError(err error) error {
	var bi ground.ErrBadInput
	var gi errGroundInput
	switch {
	case errors.As(err, &bi), errors.As(err, &gi), errors.Is(err, errGroundClaimNotFound):
		return err
	case errors.Is(err, context.DeadlineExceeded):
		return errors.New("the claim store did not answer in time; try again")
	}
	log.Printf("mcp grounding: %v", err)
	return errors.New("could not process the claims")
}
