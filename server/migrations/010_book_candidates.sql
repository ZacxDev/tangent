-- Books, phase P5 (claudedocs/book-mapping-design.md §4 step 7, §5.1, §7 P5, §16): missing-module
-- candidates, merged across an owner's books, and the book seed a studio build was started from.
-- server/bookcandidates.go owns both.
--
-- A candidate is one owner's "no module covers this yet": its key is the record's own LCSH heading
-- ('lcsh:<normalised heading>', label = the heading verbatim) or, for a chapter no unanchored heading
-- applies to, the chapter title ('label:<normalised title>', label = the title verbatim). NEVER a
-- model's words. Two books with the same key are ONE row whose support lists both: support is
-- [{record_id, section_ids: [...]}, ...], one entry per book, rebuilt for a book every time that book
-- is mapped (writeMap, in the same transaction). A row whose support is empty is kept (its status is
-- remembered) but not listed.
--
-- status: open | dismissed (the owner said no) | built (a build seeded from this candidate published
-- built_slug). Owner-scoped like everything else: owner_id is the GoTrue sub, no foreign key.
CREATE TABLE rh.book_module_candidates (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     uuid NOT NULL,
  key          text NOT NULL CHECK (key ~ '^(lcsh|label):.+$' AND char_length(key) <= 1100),
  label        text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 1000),
  label_source jsonb NOT NULL CHECK (jsonb_typeof(label_source) = 'object' AND octet_length(label_source::text) < 8192),
  support      jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(support) = 'array' AND octet_length(support::text) < 262144),
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed', 'built')),
  built_slug   text NULL CHECK (built_slug IS NULL OR built_slug ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'built') = (built_slug IS NOT NULL)),
  UNIQUE (owner_id, key)
);

-- Which candidate rules a shelf book's contribution was last written under (bookcandidates.go
-- candidatesVersion). NULL — every book mapped before this migration — or an older version makes the
-- book stale: its next read, or the next candidate list, re-maps it once ($0) and writes its candidates.
ALTER TABLE rh.user_books ADD COLUMN candidates_version text NULL CHECK (candidates_version IS NULL OR char_length(candidates_version) BETWEEN 1 AND 40);

-- The book seed a build was started from (design §5.1): set by the SERVER only — the books route or
-- the MCP build_module tool resolve it from the owner's own shelf; ChatRequest.Seed is json:"-", so no
-- request body can carry one. NULL for an ordinary build. The agent re-reads it with book_seed(build_id)
-- (agenttools.go), get_build shows it, and module_register copies its public part into the module's
-- quality record (the export's evidence log).
ALTER TABLE rh.module_builds ADD COLUMN seed jsonb NULL
  CHECK (seed IS NULL OR (jsonb_typeof(seed) = 'object' AND octet_length(seed::text) < 131072));
