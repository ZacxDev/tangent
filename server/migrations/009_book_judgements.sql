-- Books, phase P4 (claudedocs/book-mapping-design.md §2, §4 step 5, §7 P4): the judge's answers.
-- server/bookjudge.go owns it. One row per QUESTION (input_sha256 = the hash of the prompt version,
-- the model, the chapter title and the offered concepts' ids, titles and texts), as rh.module_reviews
-- is per content: an 'ok' judgement is final for its question and is reused by every later mapping for
-- $0; a 'malformed' one (more than 25% of its items failed the checks) is never applied and may be
-- asked again. output holds only the verdicts that passed the quote checks, and why the others were
-- dropped. The judge's spend is in rh.book_jobs (kind 'judge'), never rh.module_builds.
CREATE TABLE rh.book_judgements (
  input_sha256 text PRIMARY KEY CHECK (input_sha256 ~ '^[0-9a-f]{64}$'),
  model        text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 200),
  job_id       uuid NOT NULL REFERENCES rh.book_jobs ON DELETE CASCADE,
  outcome      text NOT NULL CHECK (outcome IN ('ok', 'malformed')),
  offered      int NOT NULL CHECK (offered >= 0),
  dropped      int NOT NULL CHECK (dropped >= 0 AND dropped <= offered),
  output       jsonb NOT NULL CHECK (jsonb_typeof(output) = 'object' AND octet_length(output::text) < 65536),
  judged_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX book_judgements_job ON rh.book_judgements (job_id);
