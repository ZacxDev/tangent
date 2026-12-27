package main

import (
	"context"
	"errors"
	"strings"
	"testing"
)

// Review 2 (§18.7): a seed book whose publish re-map fails does not stop the next one
// (bookPublishRemapHook fails the first book; the second still gets its seed link).
func TestBookPublishRemapContinuesPastAFailingBook(t *testing.T) {
	r := newMLRig(t)
	a := addFixtureBook(t, r.svc, testUser, "OL900207M", "Recovery Stories", nil, mlChapters)
	b := addFixtureBook(t, r.svc, testUser, "OL900208M", "Recovery Stories, Again", nil, []string{"Phantom limbs", "Pain and its keepers", "Imagination's reach"})
	buildID := r.publishSeeded(t, mlModule(), a, b)
	bookPublishRemapHook = func(id string) error {
		if id == a {
			return errors.New("test: this book's re-map fails")
		}
		return nil
	}
	t.Cleanup(func() { bookPublishRemapHook = nil })
	if err := r.svc.BuildPublished(context.Background(), testUser, buildID); err == nil || !strings.Contains(err.Error(), "this book's re-map fails") {
		t.Fatalf("BuildPublished = %v, want the first book's failure reported", err)
	}
	if l := r.linkOf(t, b, mlSlug); l.band != "strong" || l.method.Seed == nil {
		t.Fatalf("the second book after the first failed: %s", l.raw)
	}
}
