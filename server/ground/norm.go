// Package ground is the grounding checker (claudedocs/grounding-design.md §4-§9): claim and form
// types, their validation, the canonical lock hash, the recipe-graph fixpoint, the pattern evaluator
// and the checker that turns a lock, a project's facts and its bindings into sorted findings.
//
// Pure: no database, no network, no clock, no randomness. The same inputs give byte-identical output.
package ground

import (
	"strings"
	"unicode"
)

// quoteFold maps the quote characters a page or an agent may use interchangeably to ASCII.
var quoteFold = strings.NewReplacer(
	"\u2018", "'", "\u2019", "'", "\u201A", "'", "\u201B", "'", "\u2032", "'", "\u0060", "'", "\u00B4", "'",
	"\u201C", "\"", "\u201D", "\"", "\u201E", "\"", "\u201F", "\"", "\u2033", "\"", "\u00AB", "\"", "\u00BB", "\"",
)

// NormQuote is the ONE normalisation both sides of every verbatim check go through (the module
// claims gate, the book quotes, grounds and pattern slot spans): quote characters folded,
// lower-cased, every whitespace run (incl. NBSP and line breaks) one space.
func NormQuote(s string) string {
	return strings.Join(strings.FieldsFunc(strings.ToLower(quoteFold.Replace(s)), unicode.IsSpace), " ")
}

// QuoteIn reports whether quote appears verbatim (normalised) in text. An empty quote never does.
func QuoteIn(quote, text string) bool {
	q := NormQuote(quote)
	return q != "" && strings.Contains(NormQuote(text), q)
}
