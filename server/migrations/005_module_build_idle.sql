-- A build left open between studio turns is closed after BUILD_IDLE_TIMEOUT with no activity
-- (server/studio.go reapIdle), as its own terminal status 'idle', so it releases the instance build
-- lock and the learner is told why. The status list here is the one budget.go EndBuild accepts.
-- module_builds_status_check is Postgres's name for 003's inline column CHECK.
ALTER TABLE rh.module_builds DROP CONSTRAINT module_builds_status_check;
ALTER TABLE rh.module_builds ADD CONSTRAINT module_builds_status_check
  CHECK (status IN ('running', 'published', 'failed', 'over_budget', 'cancelled', 'idle'));
