package main

import (
	"strings"
	"testing"
)

const sectionFixture = `{"schema":1,"topicCount":1,"topics":[
 {"slug":"history-of-metallurgy","title":"How humans mastered metal","category":"History","recap":"Metal took fuel.","concepts":[{"id":"hm-ore","title":"Ore","takeaway":"T","explain":["Charcoal frees metal."]}],"report":"# R"}],
 "sections":[{"slug":"amberstory","title":"Amberstory field notes","description":"D",
  "lessons":[{"slug":"side-lesson","title":"Zebrawood handles","category":"History","recap":"Zebrawood.","concepts":[{"id":"sl-a","title":"Zebrawood","takeaway":"T","explain":["Zebrawood."]}],"report":"# Side report"}],
  "claims":[
   {"id":"smelting-fuel","kind":"historical","statement":"Charcoal was the preferred fuel for smelting copper.","region":"Near East","verdict":"supported","verdictReason":"Two agree.","reviewed":false,"departs":"One recipe.","usedBy":["materials.copper"],"sources":[{"title":"Horne","url":"https://example.org/h","quotes":["charcoal as first choice"]}]},
   {"id":"iron-mail","kind":"historical","statement":"Most scholars trace mail to the Celts.","verdict":"disputed","reviewed":true,"departs":"Blue ore.","usedBy":["industry.mail"],"steps":["ore → mail"],"sources":[]},
   {"id":"blue-ore","kind":"fiction","statement":"Blue ore is invented.","reviewed":false,"departs":"Invented.","usedBy":["materials.ore"],"sources":[]}]}]}`

type claimList struct {
	Total  int          `json:"total"`
	Claims []claimBrief `json:"claims"`
}

func (l claimList) ids() string {
	var ids []string
	for _, c := range l.Claims {
		ids = append(ids, c.ID)
	}
	return strings.Join(ids, ",")
}

func TestSectionsStayOutOfTheLibrary(t *testing.T) {
	idx, err := parseStudyIndex([]byte(sectionFixture))
	if err != nil {
		t.Fatal(err)
	}
	cs := mcpClient(t, mcpTestServer(t, idx, nil).URL)
	if got := toolNames(t, cs); got != "get_claim,get_concept,get_report,list_claims,list_topics,search" {
		t.Fatalf("tools = %s", got)
	}
	var topics []topicSummary
	callJSON(t, cs, "list_topics", nil, &topics)
	if len(topics) != 1 || topics[0].Slug != "history-of-metallurgy" {
		t.Fatalf("list_topics shows a side section: %+v", topics)
	}
	var found struct {
		Hits []searchHit `json:"hits"`
	}
	callJSON(t, cs, "search", map[string]any{"query": "zebrawood"}, &found)
	if len(found.Hits) != 0 {
		t.Fatalf("search reaches a side section: %+v", found.Hits)
	}
	callJSON(t, cs, "search", map[string]any{"query": "charcoal"}, &found) // control: search works
	if len(found.Hits) == 0 || found.Hits[0].Topic != "history-of-metallurgy" {
		t.Fatalf("search control: %+v", found.Hits)
	}
	var side topicBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "side-lesson"}, &side)
	if side.Title != "Zebrawood handles" {
		t.Fatalf("a side lesson must answer to its exact slug: %+v", side)
	}
}

func TestClaimTools(t *testing.T) {
	idx, err := parseStudyIndex([]byte(sectionFixture))
	if err != nil {
		t.Fatal(err)
	}
	cs := mcpClient(t, mcpTestServer(t, idx, nil).URL)
	for _, c := range []struct {
		args map[string]any
		want string
	}{
		{nil, "smelting-fuel,iron-mail,blue-ore"},
		{map[string]any{"query": "charcoal smelting"}, "smelting-fuel"},
		{map[string]any{"query": "blue ore"}, "blue-ore,iron-mail"}, // the statement outranks the game note
		{map[string]any{"query": "charcoal submarine"}, ""},
		{map[string]any{"query": "the of"}, ""},
		{map[string]any{"verdict": "disputed"}, "iron-mail"},
		{map[string]any{"query": "ore mail"}, "iron-mail"}, // found through a recipe step
		{map[string]any{"limit": 1}, "smelting-fuel"},
	} {
		var got claimList
		callJSON(t, cs, "list_claims", c.args, &got)
		if got.ids() != c.want {
			t.Errorf("list_claims(%v) = %q, want %q", c.args, got.ids(), c.want)
		}
	}
	var one struct {
		Section string     `json:"section"`
		Claim   studyClaim `json:"claim"`
	}
	callJSON(t, cs, "get_claim", map[string]any{"id": " Smelting-Fuel "}, &one)
	if one.Section != "amberstory" || one.Claim.Verdict != "supported" || one.Claim.Reviewed || one.Claim.Sources[0].Quotes[0] != "charcoal as first choice" {
		t.Fatalf("get_claim = %+v", one)
	}
	callJSON(t, cs, "get_claim", map[string]any{"id": "iron-mail"}, &one)
	if !one.Claim.Reviewed {
		t.Fatal("get_claim must pass on the operator's review mark")
	}
}

func TestSectionIndexRefusesClashes(t *testing.T) {
	for name, change := range map[string][2]string{
		"lesson takes a topic slug": {`"slug":"side-lesson"`, `"slug":"history-of-metallurgy"`},
		"repeated claim id":         {`"id":"iron-mail"`, `"id":"blue-ore"`},
	} {
		if _, err := parseStudyIndex([]byte(strings.Replace(sectionFixture, change[0], change[1], 1))); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}
