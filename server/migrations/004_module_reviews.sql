-- Reviewer verdicts for module builds (server/review.go owns them; docs: claudedocs/module-builder-design.md P4).
-- One row per (build, exact module content): module_register accepts only outcome 'pass' for the
-- sha256 of the content it registers, so any edit after a review needs a new review. A pass/fail
-- row is final for its content (no re-rolling the reviewer); only a 'malformed' row may be replaced.
CREATE TABLE rh.module_reviews (
  build_id       uuid NOT NULL REFERENCES rh.module_builds (id) ON DELETE CASCADE,
  content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
  outcome        text NOT NULL CHECK (outcome IN ('pass', 'fail', 'malformed')),
  model          text NOT NULL DEFAULT '' CHECK (char_length(model) <= 200),
  review         jsonb NOT NULL CHECK (jsonb_typeof(review) = 'object' AND octet_length(review::text) < 65536),
  reviewed_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (build_id, content_sha256)
);
