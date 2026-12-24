package main

// A REAL Postgres for the store tests: the row lock that serialises racing PUTs is the database's,
// so a fake store could not show it works.
//
//   RH_TEST_DATABASE_URL=postgres://super@host/db   use that server (a SUPERUSER login: each test
//                                                   creates its own database and the rh_app role)
//   otherwise                                        initdb + pg_ctl from PATH, a throwaway cluster
//                                                   in a temp dir, stopped when the package ends
//   RH_SKIP_DB_TESTS=1                               skip them, loudly (never silently)

import (
	"context"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

var (
	pgOnce    sync.Once
	pgAdmin   string // superuser URL (no database part)
	pgErr     error
	pgStop    func()
	pgCounter atomic.Int64
)

func TestMain(m *testing.M) {
	code := m.Run()
	if pgStop != nil {
		pgStop()
	}
	os.Exit(code)
}

func startThrowawayPostgres() (string, func(), error) {
	initdb, err := exec.LookPath("initdb")
	if err != nil {
		return "", nil, fmt.Errorf("no initdb on PATH and RH_TEST_DATABASE_URL unset")
	}
	pgctl, err := exec.LookPath("pg_ctl")
	if err != nil {
		return "", nil, fmt.Errorf("no pg_ctl on PATH")
	}
	dir, err := os.MkdirTemp("", "rh-pgtest-")
	if err != nil {
		return "", nil, err
	}
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return "", nil, err
	}
	port := l.Addr().(*net.TCPAddr).Port
	l.Close()
	data := filepath.Join(dir, "data")
	if out, err := exec.Command(initdb, "-D", data, "-U", "postgres", "--auth=trust", "-E", "UTF8").CombinedOutput(); err != nil {
		return "", nil, fmt.Errorf("initdb: %v: %s", err, out)
	}
	opts := fmt.Sprintf("-p %d -k %s -c listen_addresses=127.0.0.1 -c fsync=off", port, dir)
	if out, err := exec.Command(pgctl, "-D", data, "-o", opts, "-l", filepath.Join(dir, "log"), "-w", "start").CombinedOutput(); err != nil {
		return "", nil, fmt.Errorf("pg_ctl start: %v: %s", err, out)
	}
	stop := func() {
		_ = exec.Command(pgctl, "-D", data, "-m", "immediate", "-w", "stop").Run()
		_ = os.RemoveAll(dir)
	}
	return fmt.Sprintf("postgres://postgres@127.0.0.1:%d", port), stop, nil
}

// testDatabase creates a fresh database laid out like production (schema `rh` owned by the
// least-privilege login `rh_app`) and returns rh_app's URL for it.
func testDatabase(t *testing.T) string {
	t.Helper()
	if os.Getenv("RH_SKIP_DB_TESTS") == "1" {
		t.Skip("RH_SKIP_DB_TESTS=1: the Postgres-backed progress tests DID NOT RUN")
	}
	pgOnce.Do(func() {
		if u := os.Getenv("RH_TEST_DATABASE_URL"); u != "" {
			pgAdmin = u
			return
		}
		pgAdmin, pgStop, pgErr = startThrowawayPostgres()
	})
	if pgErr != nil {
		t.Fatalf("no test Postgres (set RH_TEST_DATABASE_URL, put initdb/pg_ctl on PATH, or RH_SKIP_DB_TESTS=1): %v", pgErr)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	admin, err := pgx.Connect(ctx, pgAdmin+"/postgres")
	if err != nil {
		t.Fatal(err)
	}
	defer admin.Close(ctx)
	name := fmt.Sprintf("rh_test_%d_%d", os.Getpid(), pgCounter.Add(1))
	for _, q := range []string{
		`DO $$ BEGIN CREATE ROLE rh_app LOGIN PASSWORD 'rh-app-test'; EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
		`CREATE DATABASE ` + name,
	} {
		if _, err := admin.Exec(ctx, q); err != nil {
			t.Fatalf("%s: %v", q, err)
		}
	}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		c, err := pgx.Connect(ctx, pgAdmin+"/postgres")
		if err == nil {
			_, _ = c.Exec(ctx, `DROP DATABASE IF EXISTS `+name+` WITH (FORCE)`)
			c.Close(ctx)
		}
	})
	db, err := pgx.Connect(ctx, pgAdmin+"/"+name)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)
	for _, q := range []string{
		`REVOKE CREATE ON SCHEMA public FROM PUBLIC`,
		`REVOKE CONNECT ON DATABASE ` + name + ` FROM PUBLIC`,
		`GRANT CONNECT ON DATABASE ` + name + ` TO rh_app`,
		`CREATE SCHEMA rh AUTHORIZATION rh_app`,
		// Stand-in for GoTrue's schema: rh_app must have no access to it.
		`CREATE SCHEMA auth`,
		`CREATE TABLE auth.users (id uuid PRIMARY KEY, email text)`,
	} {
		if _, err := db.Exec(ctx, q); err != nil {
			t.Fatalf("%s: %v", q, err)
		}
	}
	u, err := pgx.ParseConfig(pgAdmin)
	if err != nil {
		t.Fatal(err)
	}
	return fmt.Sprintf("postgres://rh_app:rh-app-test@%s:%d/%s", u.Host, u.Port, name)
}
