package main

// Side sections of the study index (sections-data.js) and the two read-only tools over their claims.
// The claims come from the project that owns them, exported with its evidence verdicts, and are served
// as they are: nothing here judges or edits a claim.

import (
	"context"
	"errors"
	"fmt"
	"log"
	"sort"
	"strings"
	"time"

	"github.com/ZacxDev/tangent/server/ground"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

type studySection struct {
	Slug        string        `json:"slug"`
	Title       string        `json:"title"`
	Description string        `json:"description"`
	Lessons     []*studyTopic `json:"lessons"`
	Claims      []studyClaim  `json:"claims"`
}

type claimSource struct {
	Title   string   `json:"title"`
	URL     string   `json:"url"`
	Archive string   `json:"archive,omitempty"`
	Quotes  []string `json:"quotes"`
}

type studyClaim struct {
	ID            string        `json:"id"`
	Kind          string        `json:"kind"` // historical | abstraction | fiction
	Statement     string        `json:"statement"`
	Period        string        `json:"period,omitempty"`
	Region        string        `json:"region,omitempty"`
	Verdict       string        `json:"verdict,omitempty"` // historical claims only
	VerdictReason string        `json:"verdictReason,omitempty"`
	Reviewed      bool          `json:"reviewed"`
	Note          string        `json:"note,omitempty"`
	Departs       string        `json:"departs"`
	UsedBy        []string      `json:"usedBy"`
	Steps         []string      `json:"steps,omitempty"` // recipe steps it backs, "needs → makes"
	Met           *claimMet     `json:"met,omitempty"`   // nil: about the game as a whole, or an older file
	Sources       []claimSource `json:"sources"`
}

// claimMet is where in the game a player first meets the claim.
type claimMet struct {
	Order   int      `json:"order"` // from 1, in play order
	Stop    string   `json:"stop"`
	Chapter string   `json:"chapter,omitempty"`
	Quests  []string `json:"quests,omitempty"`
}

// indexSections gives section lessons their slugs. They stay out of idx.Topics on purpose.
func (idx *studyIndex) indexSections() error {
	seen := map[string]bool{}
	for _, sec := range idx.Sections {
		for _, t := range sec.Lessons {
			if t.Slug == "" || idx.bySlug[t.Slug] != nil {
				return fmt.Errorf("study index: section %s: missing or duplicate lesson slug %q", sec.Slug, t.Slug)
			}
			t.terms = parseGlossary(t.Glossary)
			idx.bySlug[t.Slug] = t
		}
		for _, c := range sec.Claims {
			if c.ID == "" || seen[c.ID] {
				return fmt.Errorf("study index: section %s: missing or duplicate claim id %q", sec.Slug, c.ID)
			}
			seen[c.ID] = true
		}
	}
	return nil
}

type listClaimsIn struct {
	Query   string `json:"query,omitempty" jsonschema:"words to look for, e.g. 'charcoal smelting'; omit for every claim"`
	Verdict string `json:"verdict,omitempty" jsonschema:"only this evidence verdict: supported, single-source, disputed or unsupported"`
	Domain  string `json:"domain,omitempty" jsonschema:"only the grounded claims of this domain (e.g. peppers); omit for the side sections' claims and every domain"`
	Limit   int    `json:"limit,omitempty" jsonschema:"max claims, default 20, at most 200"`
}

type getClaimIn struct {
	ID string `json:"id" jsonschema:"claim id from list_claims, e.g. smelting-fuel, or <domain>/<id> for a grounded claim, e.g. peppers/heat-order"`
}

type claimBrief struct {
	ID        string `json:"id"`
	Section   string `json:"section"`
	Kind      string `json:"kind"`
	Statement string `json:"statement"`
	Verdict   string `json:"verdict,omitempty"`
	Reviewed  bool   `json:"reviewed"`
}

// groundBrief is a grounded claim (rh.ground_claims) in list_claims: id is "<domain>/<id>", which
// get_claim takes. A side section's claim keeps claimBrief, byte for byte.
type groundBrief struct {
	ID        string `json:"id"`
	Domain    string `json:"domain"`
	Kind      string `json:"kind"`
	Statement string `json:"statement"`
	Verdict   string `json:"verdict,omitempty"`
	Reviewed  bool   `json:"reviewed"`
}

// groundScore is claimScore for a grounded claim: statement and id first, then period, region,
// departs and note.
func groundScore(toks []string, c ground.Claim) int {
	main := wordSet(c.Statement + " " + strings.ReplaceAll(c.ID, "-", " "))
	rest := []string{c.Departs}
	for _, p := range []*string{c.Period, c.Region, c.Note} {
		if p != nil {
			rest = append(rest, *p)
		}
	}
	all := wordSet(strings.Join(rest, " "))
	score := 0
	for _, t := range toks {
		switch {
		case tokenHit(t, main):
			score += 3
		case tokenHit(t, all):
			score++
		default:
			return 0
		}
	}
	return score
}

// claimScore: 0 when any query word is missing, else how many fields-weighted words hit.
func claimScore(toks []string, c studyClaim) int {
	main := wordSet(c.Statement + " " + strings.ReplaceAll(c.ID, "-", " "))
	rest := append([]string{c.Period, c.Region, c.Departs}, append(c.UsedBy[:len(c.UsedBy):len(c.UsedBy)], c.Steps...)...)
	if c.Met != nil {
		rest = append(append(rest, c.Met.Stop, c.Met.Chapter), c.Met.Quests...)
	}
	all := wordSet(strings.Join(rest, " "))
	score := 0
	for _, t := range toks {
		switch {
		case tokenHit(t, main):
			score += 3
		case tokenHit(t, all):
			score++
		default:
			return 0
		}
	}
	return score
}

// registerClaims adds list_claims and get_claim over the side sections' claims and, when mods is set
// (a database and the owner), the owner's grounded claims (rh.ground_claims) and the grounding tools
// (mcp_ground.go). Without grounded claims every answer about a section claim is what it always was.
func registerClaims(s *mcp.Server, idx *studyIndex, ro *mcp.ToolAnnotations, mods *ownerModules) {
	var gs *groundStore
	owner := ""
	if mods != nil {
		gs, owner = &groundStore{pool: mods.store.pool, topics: idx}, mods.owner
	}
	total := 0
	for _, sec := range idx.Sections {
		total += len(sec.Claims)
	}
	if total == 0 && gs == nil {
		return
	}
	var about []string
	for _, sec := range idx.Sections {
		var lessons []string
		for _, t := range sec.Lessons {
			lessons = append(lessons, t.Slug)
		}
		about = append(about, fmt.Sprintf("%s (%d claims; lessons for get_concept: %s)", sec.Title, len(sec.Claims), strings.Join(lessons, ", ")))
	}
	listDesc := "Find sourced claims about history in Tangent's side sections, which list_topics and search leave out: " + strings.Join(about, "; ") + ". Each has an evidence verdict and whether the operator has personally reviewed it. Kinds abstraction and fiction are game inventions, not history. Use get_claim for quotes and sources."
	getDesc := "Get one claim in full: its statement, period and region, evidence verdict and the reason for it, the quoted passages with source and archive links, the recipe steps it backs, where in the game a player first meets it, and how the game departs from history."
	if gs != nil {
		if total == 0 {
			listDesc = "Find claims, each with an evidence verdict and whether the operator has personally reviewed it. Use get_claim for its evidence."
		}
		listDesc += " Also lists the operator's GROUNDED claims (domains such as peppers or marketing; id <domain>/<id>, kinds fact, convention, abstraction, fiction); domain limits the list to one domain."
		getDesc += " A grounded claim (id <domain>/<id>) returns its grounds in Tangent modules (each with status ok or missing), cites, machine form and version."
		registerGroundTools(s, gs, owner)
	}

	mcp.AddTool(s, &mcp.Tool{Name: "list_claims", Annotations: ro, Description: listDesc},
		func(ctx context.Context, _ *mcp.CallToolRequest, in listClaimsIn) (*mcp.CallToolResult, any, error) {
			switch in.Verdict {
			case "", "supported", "single-source", "disputed", "unsupported":
			default:
				return nil, nil, fmt.Errorf("unknown verdict %q: use supported, single-source, disputed or unsupported", in.Verdict)
			}
			domain := strings.ToLower(strings.TrimSpace(in.Domain))
			if domain != "" && !ground.NameRE.MatchString(domain) {
				return nil, nil, fmt.Errorf("domain %q must match %s", in.Domain, ground.NameRE)
			}
			limit := in.Limit
			if limit <= 0 {
				limit = 20
			}
			if limit > 200 {
				limit = 200
			}
			toks := queryTokens(in.Query)
			score := func(f func() int) int {
				if strings.TrimSpace(in.Query) == "" {
					return 1
				}
				if len(toks) == 0 {
					return 0
				}
				return f()
			}
			type hit struct {
				b any
				s int
			}
			hits := []hit{}
			if domain == "" {
				for _, sec := range idx.Sections {
					for _, c := range sec.Claims {
						sc := score(func() int { return claimScore(toks, c) })
						if sc == 0 || (in.Verdict != "" && c.Verdict != in.Verdict) {
							continue
						}
						hits = append(hits, hit{claimBrief{ID: c.ID, Section: sec.Slug, Kind: c.Kind, Statement: c.Statement, Verdict: c.Verdict, Reviewed: c.Reviewed}, sc})
					}
				}
			}
			if gs != nil {
				cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
				list, err := gs.List(cctx, owner, domain)
				cancel()
				switch {
				case err != nil && domain != "":
					log.Printf("mcp list_claims %s: %v", domain, err)
					return nil, nil, errors.New("could not read the grounded claims right now")
				case err != nil:
					log.Printf("mcp list_claims (grounded claims skipped): %v", err)
				}
				for _, c := range list {
					sc := score(func() int { return groundScore(toks, c) })
					v := ""
					if c.Verdict != nil {
						v = *c.Verdict
					}
					if sc == 0 || (in.Verdict != "" && v != in.Verdict) {
						continue
					}
					hits = append(hits, hit{groundBrief{ID: c.FullID(), Domain: c.Domain, Kind: c.Kind, Statement: c.Statement, Verdict: v, Reviewed: c.Reviewed}, sc})
				}
			}
			sort.SliceStable(hits, func(i, j int) bool { return hits[i].s > hits[j].s })
			out := []any{}
			for i := 0; i < len(hits) && i < limit; i++ {
				out = append(out, hits[i].b)
			}
			return compact(map[string]any{"total": len(hits), "claims": out}), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "get_claim", Annotations: ro, Description: getDesc},
		func(ctx context.Context, _ *mcp.CallToolRequest, in getClaimIn) (*mcp.CallToolResult, any, error) {
			if gs != nil && strings.Contains(in.ID, "/") {
				d, id, ok := splitGroundID(in.ID)
				if !ok {
					return nil, nil, fmt.Errorf("claim id %q must be <domain>/<id>. Call list_claims to find it", in.ID)
				}
				cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
				defer cancel()
				c, err := gs.Get(cctx, owner, d, id)
				if errors.Is(err, errGroundClaimNotFound) {
					return nil, nil, fmt.Errorf("unknown claim %q. Call list_claims to find its id", in.ID)
				}
				if err != nil {
					return nil, nil, groundToolError(err)
				}
				return compact(map[string]any{"domain": d, "claim": c}), nil, nil
			}
			if sec, c := idx.claim(in.ID); c != nil {
				return compact(map[string]any{"section": sec.Slug, "claim": c}), nil, nil
			}
			return nil, nil, fmt.Errorf("unknown claim %q. Call list_claims to find its id", in.ID)
		})
}
