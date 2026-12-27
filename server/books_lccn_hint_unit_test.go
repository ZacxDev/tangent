package main

import "testing"

// lccnHint, pure: only a record with NO chapter list gets the hint — one with chapters (a Crossref or Open
// Library TOC of its own while another edition has the LCCN) does not — and only when the other edition
// and the work are known (the empty string = looked, none; NULL = never looked).
func TestLCCNHintRule(t *testing.T) {
	s := func(v string) *string { return &v }
	want := "This work has an edition with a Library of Congress record; add it with ol=OL8254843W for chapters."
	for _, c := range []struct {
		toc         string
		work, other *string
		pasted      bool
		hint        string
	}{
		{"unavailable", s("OL8254843W"), s("OL20946310M"), false, want},
		{"unavailable", s("OL8254843W"), s("OL20946310M"), true, ""}, // the owner pasted their chapters
		{"ok", s("OL8254843W"), s("OL20946310M"), false, ""},
		{"pending", s("OL8254843W"), s("OL20946310M"), false, ""},
		{"unavailable", s("OL8254843W"), s(""), false, ""},
		{"unavailable", s("OL8254843W"), nil, false, ""},
		{"unavailable", nil, s("OL20946310M"), false, ""},
		{"unavailable", s(""), s("OL20946310M"), false, ""},
	} {
		if got := lccnHint(c.toc, c.work, c.other, c.pasted); got != c.hint {
			t.Errorf("lccnHint(%q, %v, %v, %v) = %q, want %q", c.toc, c.work, c.other, c.pasted, got, c.hint)
		}
	}
}
