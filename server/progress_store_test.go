package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

func storeApp(t *testing.T) (*pgProgressStore, *httptest.Server, string) {
	t.Helper()
	url := testDatabase(t)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	store, err := openProgressStore(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(store.Close)
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy("", ""), auth: testVerifier(), progressStore: store}
	srv := httptest.NewServer(a.routes())
	t.Cleanup(srv.Close)
	return store, srv, url
}

func progressReq(t *testing.T, srv *httptest.Server, method, user, body string) (int, ProgressDoc, string) {
	t.Helper()
	req, _ := http.NewRequest(method, srv.URL+"/api/progress", strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, user))
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	var d ProgressDoc
	_ = json.Unmarshal(raw, &d)
	return resp.StatusCode, d, string(raw)
}

func TestProgressStoreMigratesOnceAndHasNoGrantOnAuth(t *testing.T) {
	store, _, url := storeApp(t)
	ctx := context.Background()
	// A second backend start re-runs migrate: no error, nothing applied twice.
	again, err := openProgressStore(ctx, url)
	if err != nil {
		t.Fatalf("second start: %v", err)
	}
	again.Close()
	// Each embedded migration recorded exactly once (the file count, not a literal: every new
	// migration would otherwise have to edit this test).
	files, err := migrationFS.ReadDir("migrations")
	if err != nil || len(files) < 1 {
		t.Fatalf("embedded migrations: %d (%v)", len(files), err)
	}
	var n int
	if err := store.pool.QueryRow(ctx, `SELECT count(*) FROM rh.schema_migrations`).Scan(&n); err != nil || n != len(files) {
		t.Fatalf("schema_migrations rows = %d (%v), want %d (one per migration file)", n, err, len(files))
	}
	conn, err := pgx.Connect(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close(ctx)
	if _, err := conn.Exec(ctx, `SELECT * FROM auth.users`); err == nil || !strings.Contains(err.Error(), "permission denied") {
		t.Errorf("rh_app reading auth.users: err=%v, want permission denied", err)
	}
	if _, err := conn.Exec(ctx, `CREATE SCHEMA sneaky`); err == nil || !strings.Contains(err.Error(), "permission denied") {
		t.Errorf("rh_app creating a schema: err=%v, want permission denied", err)
	}
}

func TestProgressPutMergesAndGetReturnsIt(t *testing.T) {
	_, srv, _ := storeApp(t)
	code, d, raw := progressReq(t, srv, http.MethodGet, testUser, "")
	if code != 200 || len(d.Explored) != 0 || d.Narration != nil {
		t.Fatalf("GET with nothing stored = %d %s", code, raw)
	}
	code, _, raw = progressReq(t, srv, http.MethodPut, testUser, `{"explored":{"game-theory":10},"tutor":{"game-theory":{"checks":{"lesson:payoff":{"rating":"clear","streak":1,"reviewedAt":100,"dueAt":86400100}}}},"narration":{"prefs":{"rate":1.5},"updatedAt":5},"lessons":{"game-theory":{"screen":"check:nash","index":9,"updatedAt":300,"completedAt":null,"firstTry":null,"state":{"checks":{"nash":{"stage":"retry","picks":{"check":[0],"retry":[]},"done":false}}}}}}`)
	if code != 200 {
		t.Fatalf("PUT = %d %s", code, raw)
	}
	// A second device's PUT: empty except one other topic. Nothing of the first is lost.
	code, d, raw = progressReq(t, srv, http.MethodPut, testUser, `{"explored":{"power-laws":20}}`)
	if code != 200 {
		t.Fatalf("PUT 2 = %d %s", code, raw)
	}
	_, got, _ := progressReq(t, srv, http.MethodGet, testUser, "")
	want := `{"explored":{"game-theory":10,"power-laws":20},"exploredResetAt":0,"tutor":{"game-theory":{"checks":{"lesson:payoff":{"dueAt":86400100,"rating":"clear","reviewedAt":100,"streak":1}}}},"narration":{"prefs":{"rate":1.5},"updatedAt":5},"lessons":{"game-theory":{"screen":"check:nash","index":9,"updatedAt":300,"completedAt":null,"firstTry":null,"state":{"checks":{"nash":{"done":false,"picks":{"check":[0],"retry":[]},"stage":"retry"}}}}}}`
	if docJSON(t, got) != want || docJSON(t, d) != want {
		t.Fatalf("after two PUTs\n GET %s\n PUT %s\nwant %s", docJSON(t, got), docJSON(t, d), want)
	}
	if code, _, _ := progressReq(t, srv, http.MethodPut, testUser, `{"explored":{"NOT A SLUG":1}}`); code != 400 {
		t.Errorf("a bad document = %d, want 400", code)
	}
	if code, _, _ := progressReq(t, srv, http.MethodDelete, testUser, ""); code != 405 {
		t.Errorf("DELETE = %d, want 405", code)
	}
}

func TestProgressPutIsIdempotent(t *testing.T) {
	store, srv, _ := storeApp(t)
	body := `{"explored":{"game-theory":10}}`
	for i := 0; i < 3; i++ {
		if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, body); code != 200 {
			t.Fatalf("PUT %d = %d %s", i, code, raw)
		}
	}
	var rev int
	if err := store.pool.QueryRow(context.Background(), `SELECT revision FROM rh.progress WHERE user_id = $1`, testUser).Scan(&rev); err != nil {
		t.Fatal(err)
	}
	if rev != 1 {
		t.Fatalf("the same PUT three times: revision %d, want 1 (one real change)", rev)
	}
}

// Two devices of one user PUT concurrently, each with things the other does not have. Every topic
// explored on either survives, and the check ends at the latest review whatever order they land.
func TestRacingPutsFromTwoDevicesLoseNothing(t *testing.T) {
	_, srv, _ := storeApp(t)
	const perDevice = 25
	var wg sync.WaitGroup
	errs := make(chan string, 2*perDevice)
	for dev := 0; dev < 2; dev++ {
		for i := 0; i < perDevice; i++ {
			wg.Add(1)
			go func(dev, i int) {
				defer wg.Done()
				n := dev*perDevice + i
				body := fmt.Sprintf(`{"explored":{"topic-%d":%d},"tutor":{"game-theory":{"checks":{"lesson:payoff":{"rating":"clear","streak":%d,"reviewedAt":%d,"dueAt":%d}}}}}`, n, 1000+n, n, 1000+n, 2000+n)
				if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, body); code != 200 {
					errs <- fmt.Sprintf("device %d put %d = %d %s", dev, i, code, raw)
				}
			}(dev, i)
		}
	}
	wg.Wait()
	close(errs)
	for e := range errs {
		t.Error(e)
	}
	_, got, _ := progressReq(t, srv, http.MethodGet, testUser, "")
	if len(got.Explored) != 2*perDevice {
		t.Fatalf("explored after %d racing PUTs: %d topics, want %d", 2*perDevice, len(got.Explored), 2*perDevice)
	}
	for n := 0; n < 2*perDevice; n++ {
		if got.Explored[fmt.Sprintf("topic-%d", n)] != int64(1000+n) {
			t.Fatalf("topic-%d lost or wrong: %v", n, got.Explored[fmt.Sprintf("topic-%d", n)])
		}
	}
	last := 2*perDevice - 1
	wantCheck := fmt.Sprintf(`{"lesson:payoff":{"dueAt":%d,"rating":"clear","reviewedAt":%d,"streak":%d}}`, 2000+last, 1000+last, last)
	if c := string(got.Tutor["game-theory"]["checks"]); c != wantCheck {
		t.Fatalf("check after the race = %s, want the latest %s", c, wantCheck)
	}
}

// 🔴 User A can never read or modify user B's progress: two real tokens, one database.
func TestProgressIsPerUser(t *testing.T) {
	_, srv, _ := storeApp(t)
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, `{"explored":{"game-theory":10},"narration":{"prefs":{"rate":2},"updatedAt":9}}`); code != 200 {
		t.Fatalf("A PUT = %d %s", code, raw)
	}
	_, b, raw := progressReq(t, srv, http.MethodGet, testUserB, "")
	if len(b.Explored) != 0 || b.Narration != nil {
		t.Fatalf("B reads A's progress: %s", raw)
	}
	// B writes, including a field naming A's id: there is no way to address another user's row.
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUserB, `{"user_id":"`+testUser+`","explored":{"power-laws":20},"exploredResetAt":99}`); code != 200 {
		t.Fatalf("B PUT = %d %s", code, raw)
	}
	_, a, _ := progressReq(t, srv, http.MethodGet, testUser, "")
	if want := `{"explored":{"game-theory":10},"exploredResetAt":0,"tutor":{},"narration":{"prefs":{"rate":2},"updatedAt":9},"lessons":{}}`; docJSON(t, a) != want {
		t.Fatalf("A's progress after B's PUT = %s, want %s", docJSON(t, a), want)
	}
	_, b, _ = progressReq(t, srv, http.MethodGet, testUserB, "")
	if want := `{"explored":{},"exploredResetAt":99,"tutor":{},"narration":null,"lessons":{}}`; docJSON(t, b) != want {
		t.Fatalf("B's progress = %s, want %s", docJSON(t, b), want)
	}
}
