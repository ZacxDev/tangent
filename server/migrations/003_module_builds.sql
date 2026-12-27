-- Module-build spend ledger (server/budget.go owns it). One row per "build me a module" run.
-- Money is USD in numeric(10,4); the Go side rounds every reservation and settlement UP to the
-- next $0.0001, so rounding can only over-count spend, never under-count it.
-- spent_usd + reserved_usd <= cap_usd is enforced by budget.go under a row lock (SELECT … FOR
-- UPDATE); spent_usd alone may exceed cap_usd only by the input-token estimate error of the last
-- call (see budget.go "How hard is the cap").
CREATE TABLE rh.module_builds (
  id           uuid PRIMARY KEY,
  owner_id     uuid NOT NULL,
  slug         text NOT NULL,
  status       text NOT NULL DEFAULT 'running'
               CHECK (status IN ('running', 'published', 'failed', 'over_budget', 'cancelled')),
  cap_usd      numeric(10,4) NOT NULL DEFAULT 5 CHECK (cap_usd > 0),
  spent_usd    numeric(10,4) NOT NULL DEFAULT 0 CHECK (spent_usd >= 0),
  reserved_usd numeric(10,4) NOT NULL DEFAULT 0 CHECK (reserved_usd >= 0),
  calls        int NOT NULL DEFAULT 0,
  started_at   timestamptz NOT NULL DEFAULT now(),
  ended_at     timestamptz
);

-- The instance-wide build lock: at most ONE running build, enforced by the database (a second
-- StartBuild hits a unique violation), not by a check-then-insert in Go.
CREATE UNIQUE INDEX module_builds_one_running ON rh.module_builds ((true)) WHERE status = 'running';

CREATE INDEX module_builds_owner ON rh.module_builds (owner_id, started_at DESC);
