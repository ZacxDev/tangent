-- Books, judge hardening (claudedocs/book-mapping-design.md §15, §17): at most ONE running judge job per
-- owner's book, enforced by the database. P4 checked "is one running?" and then inserted, in two
-- statements, so two near-simultaneous requests could both pass the check and both spend up to
-- BOOK_JOB_CAP_USD (2x the cap). server/bookjudge.go now inserts with ON CONFLICT ... DO NOTHING on this
-- index: the second request gets no row and is refused ("already running"), never a second job.
--
-- Numbered 011 although 010 belongs to Books P5 (developed in parallel): the runner (progress.go
-- migrate) applies every file not yet recorded in rh.schema_migrations, in name order, so 011 landing
-- first and 010 later is applied as 011 then 010 on a running instance and 010 then 011 on a fresh
-- one. This file touches only rh.book_jobs rows of kind 'judge' and adds an index; it does not depend
-- on 010.
--
-- Any duplicates already present (the race this closes) would make the index fail: all but the newest
-- running judge job of a book are closed as failed first.
UPDATE rh.book_jobs j SET status = 'failed', ended_at = now()
WHERE j.kind = 'judge' AND j.status = 'running'
  AND EXISTS (SELECT 1 FROM rh.book_jobs k
              WHERE k.owner_id = j.owner_id AND k.record_id = j.record_id AND k.kind = 'judge' AND k.status = 'running'
                AND (k.started_at, k.id) > (j.started_at, j.id));

CREATE UNIQUE INDEX book_jobs_one_running_judge ON rh.book_jobs (owner_id, record_id) WHERE kind = 'judge' AND status = 'running';
