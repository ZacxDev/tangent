package main

// Books in the operator MCP (claudedocs/book-mapping-design.md §1, §7 P2-P3): find_books, add_book,
// get_book and book_gaps, bound to ONE owner (LEGACY_THREADS_USER) exactly like ownerModules. No
// tool takes a user. The judge (judge_book) and merged candidates (list_book_candidates) are later
// phases.

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

type findBooksIn struct {
	Topic string `json:"topic" jsonschema:"a topic or module slug, or its title"`
	Limit int    `json:"limit,omitempty" jsonschema:"how many candidates (default 10, at most 20)"`
}

type addBookIn struct {
	ISBN  string `json:"isbn,omitempty" jsonschema:"an ISBN-10 or ISBN-13 (checksum-valid)"`
	OL    string `json:"ol,omitempty" jsonschema:"an Open Library edition (OL…M) or work (OL…W) id or URL, e.g. a find_books ol_work"`
	TOC   string `json:"toc,omitempty" jsonschema:"optional: a pasted table of contents, one chapter per line (labelled operator, never shown as the book's own text)"`
	Notes string `json:"notes,omitempty" jsonschema:"optional: the operator's private notes on the book"`
}

type getBookIn struct {
	BookID string `json:"book_id" jsonschema:"the id add_book returned"`
}

type bookGapsIn struct {
	BookID string `json:"book_id" jsonschema:"the id add_book returned"`
	Topic  string `json:"topic,omitempty" jsonschema:"a topic or module slug; omit for every matched topic"`
}

// registerBookTools adds the book tools for owner. lib resolves find_books' topic the way every
// other tool does (a slug or a title; built-in topics and the owner's published modules).
func registerBookTools(s *mcp.Server, lib library, books *bookService, owner string) {
	closedWorld, openWorld, notDestructive := false, true, false
	mcp.AddTool(s, &mcp.Tool{Name: "find_books",
		Description: "Find books about a topic or module (Open Library). For a built-in topic, candidates come from its Library of Congress subject-heading anchors, and each names the anchor heading it hit; a module (no anchors) is searched by title. Results are candidates only: nothing is added. Add one with add_book {ol: <ol_work>}.",
		Annotations: &mcp.ToolAnnotations{Title: "Find books for a topic", ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &openWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in findBooksIn) (*mcp.CallToolResult, any, error) {
			t, err := lib.find(ctx, in.Topic)
			if err != nil {
				return nil, nil, err
			}
			ctx, cancel := context.WithTimeout(ctx, 60*time.Second)
			defer cancel()
			d, err := books.Discover(ctx, owner, t.Slug, in.Limit)
			if err != nil {
				return nil, nil, bookToolError(err)
			}
			return compact(d), nil, nil
		})
	mcp.AddTool(s, &mcp.Tool{Name: "add_book",
		Description: "Put a book on the operator's shelf by ISBN or Open Library id, fetch its catalogue record (Open Library, Library of Congress, Crossref; no LLM) and link it to topics. Returns the book: its sections (each quoting its source), subjects and topic links (score, band strong|ambiguous|weak, and the anchor headings and chapters behind each). A title is never auto-picked: use find_books or an ISBN.",
		Annotations: &mcp.ToolAnnotations{Title: "Add a book to the operator's shelf", ReadOnlyHint: false, DestructiveHint: &notDestructive, IdempotentHint: true, OpenWorldHint: &openWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in addBookIn) (*mcp.CallToolResult, any, error) {
			ctx, cancel := context.WithTimeout(ctx, 120*time.Second)
			defer cancel()
			id, err := books.Add(ctx, owner, bookAddRequest{ISBN: in.ISBN, OL: in.OL, TOC: in.TOC, Notes: in.Notes})
			if err != nil {
				return nil, nil, bookToolError(err)
			}
			v, err := books.Get(ctx, owner, id)
			if err != nil {
				return nil, nil, bookToolError(err)
			}
			return compact(v), nil, nil
		})
	mcp.AddTool(s, &mcp.Tool{Name: "get_book",
		Description: "Read one book on the operator's shelf: record, sections with their source quotes, subjects, topic and module links (re-scored first if a topic or the operator's modules changed since; a deleted or replaced module's link reads topic_gone), each matched topic's coverage in one line (gaps), the chapters no live link covers (candidates), the book jobs (embedding spend), and attribution (the catalogues the data came from: show its line with the data). Never spends; a record older than 90 days is refetched in the background.",
		Annotations: &mcp.ToolAnnotations{Title: "Read a book on the operator's shelf", ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in getBookIn) (*mcp.CallToolResult, any, error) {
			ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
			defer cancel()
			v, err := books.Get(ctx, owner, strings.TrimSpace(in.BookID))
			if err != nil {
				return nil, nil, bookToolError(err)
			}
			return compact(v), nil, nil
		})
	registerBookGapsTool(s, books, owner)
	registerJudgeBookTool(s, books, owner)
	registerCandidatesTool(s, books, owner)
}

type listCandidatesIn struct {
	BookID string `json:"book_id,omitempty" jsonschema:"optional: only the candidates this shelf book supports"`
	All    bool   `json:"all,omitempty" jsonschema:"true: include dismissed candidates"`
}

// registerCandidatesTool adds list_book_candidates (P5): the operator's missing-module candidates.
func registerCandidatesTool(s *mcp.Server, books *bookService, owner string) {
	closedWorld := false
	mcp.AddTool(s, &mcp.Tool{Name: "list_book_candidates",
		Description: "The operator's MISSING-MODULE candidates, merged across the books on their shelf: chapters no topic or module covers (every cell none) and catalogue subject headings no topic is anchored to. Each is labelled from the catalogue's own words — 'lcsh:<heading>' or 'label:<chapter title>' — never a model's; support = how many shelf books carry it, with their chapters. status open | dismissed | built (built_slug: the module a seeded build published). Build one with build_module {candidate_id}. Never spends.",
		Annotations: &mcp.ToolAnnotations{Title: "List missing-module candidates", ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in listCandidatesIn) (*mcp.CallToolResult, any, error) {
			ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
			defer cancel()
			list, err := books.Candidates(ctx, owner, strings.TrimSpace(in.BookID), in.All)
			if errors.Is(err, errCandidateNotFound) {
				return nil, nil, err
			}
			if err != nil {
				return nil, nil, bookToolError(err)
			}
			return compact(map[string]any{"candidates": list}), nil, nil
		})
}

type judgeBookIn struct {
	BookID   string `json:"book_id" jsonschema:"the book's id (from get_book or add_book)"`
	PlanOnly bool   `json:"plan_only,omitempty" jsonschema:"true: only say what a run would judge and cost; nothing is sent or spent"`
}

// registerJudgeBookTool adds judge_book (P4): resolve a book's unclear matches with the LLM judge, on
// request, billed to a capped book job.
func registerJudgeBookTool(s *mcp.Server, books *bookService, owner string) {
	closedWorld := false
	mcp.AddTool(s, &mcp.Tool{Name: "judge_book",
		Description: "Resolve UNCLEAR matches of a book on the operator's shelf: an LLM judge grades each chapter's unclear (ambiguous) and auto-covers cells against the concepts, as covers | partial | mentions | none, from the chapter title only; then, in a second call per chapter and only while the run's worst case stays within the cap, the chapter's closest cells by meaning (top 2 by embedding cosine) that the scorer left at none (review_cells; review_skipped = review calls left out by the cap). Only one run per book at a time: a second request while one runs is refused as already running. Every verdict must quote the chapter and the concept verbatim or it is dropped. SPENDS the operator's OpenRouter budget: one book job capped at BOOK_JOB_CAP_USD (default $0.25), never a module build. Chapters already judged are free. Call with plan_only:true first to see the number of calls and the cost (about / at most). Returns what was judged; read the matrix again with book_gaps.",
		Annotations: &mcp.ToolAnnotations{Title: "Judge a book's unclear matches (billed)", OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in judgeBookIn) (*mcp.CallToolResult, any, error) {
			id := strings.TrimSpace(in.BookID)
			if in.PlanOnly {
				pctx, cancel := context.WithTimeout(ctx, 15*time.Second)
				defer cancel()
				p, err := books.JudgePlan(pctx, owner, id)
				if err != nil {
					return nil, nil, bookToolError(err)
				}
				return compact(p), nil, nil
			}
			res, err := books.Judge(ctx, owner, id)
			if errors.Is(err, errJudgeUnavailable) {
				return nil, nil, errJudgeUnavailable
			}
			if err != nil {
				return nil, nil, bookToolError(err)
			}
			return compact(res), nil, nil
		})
}

// registerBookGapsTool adds book_gaps (P3): the chapter x concept matrix of one book.
func registerBookGapsTool(s *mcp.Server, books *bookService, owner string) {
	closedWorld := false
	mcp.AddTool(s, &mcp.Tool{Name: "book_gaps",
		Description: "The gap matrix of a book on the operator's shelf against a topic or module (or every matched one): its chapters x the lesson's concepts, each cell covers | ambiguous | none (partial and mentions come from a judge or the operator) with its evidence (the chapter's source quote, the lexical score and the embedding cosine). sections_uncovered: chapters beyond the topic. concepts_unvisited: concepts no chapter covers, worded \"" + tocAbsentWording + "\" — a chapter list cannot show that the book lacks something. A gone module's matrix is kept and says so. Never spends.",
		Annotations: &mcp.ToolAnnotations{Title: "A book's gap matrix", ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in bookGapsIn) (*mcp.CallToolResult, any, error) {
			ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
			defer cancel()
			topic := strings.ToLower(strings.TrimSpace(in.Topic))
			if topic != "" && !slugRE.MatchString(topic) {
				return nil, nil, errBookInput{"topic must be a slug"}
			}
			g, err := books.Gaps(ctx, owner, strings.TrimSpace(in.BookID), "", topic)
			if err != nil {
				return nil, nil, bookToolError(err)
			}
			return compact(g), nil, nil
		})
}

// bookToolError: the same split as bookError, for a tool result (internal errors stay generic).
func bookToolError(err error) error {
	var in errBookInput
	var fe *bookFetchError
	switch {
	case errors.As(err, &in), errors.Is(err, errBookNotFound), errors.Is(err, errLoCBreakerOpen), errors.As(err, &fe), errors.Is(err, errJudgeRunning):
		return err
	case errors.Is(err, context.DeadlineExceeded):
		return errors.New("the catalogues did not answer in time; try again")
	}
	return errors.New("could not process the book")
}
