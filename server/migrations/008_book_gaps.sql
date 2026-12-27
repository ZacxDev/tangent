-- Books, phase P3 (claudedocs/book-mapping-design.md §2, §4 steps 3-6, §5.3, §7 P3): embeddings and
-- their spend ledger, the chapter x concept gap cells, and links to the owner's own modules.
-- server/bookembed.go owns text_embeddings and book_jobs; server/bookgaps.go owns book_gap_cells.

-- The embedding cache: one vector per (model, text). Never recomputed for the same text, so mapping a
-- book twice reads the same stored vectors and gives byte-identical cells. Keyed by the text's hash
-- only: the text is public catalogue metadata or lesson text (design §8 Q5).
CREATE TABLE rh.text_embeddings (
  model       text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 200),
  text_sha256 text NOT NULL CHECK (text_sha256 ~ '^[0-9a-f]{64}$'),
  vec         real[] NOT NULL CHECK (array_ndims(vec) = 1 AND cardinality(vec) BETWEEN 1 AND 8192),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (model, text_sha256)
);

-- 🔴 The book spend ledger (design §5.3): every embedding call a book job makes is reserved, settled
-- and capped HERE, never in rh.module_builds. A module build row would take the instance build lock
-- (module_builds_one_running), make ActiveBuild bill the agent's chat traffic to it, and refuse every
-- non-studio chat turn (errBuildLock). A book job over its cap ends only itself ('over_budget'); it
-- never latches the LLM proxy. kind 'judge' is P4.
CREATE TABLE rh.book_jobs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     uuid NOT NULL,
  record_id    uuid NOT NULL REFERENCES rh.book_records,
  kind         text NOT NULL CHECK (kind IN ('embed', 'judge')),
  model        text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 200),
  status       text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'done', 'failed', 'over_budget')),
  cap_usd      numeric(10,4) NOT NULL CHECK (cap_usd > 0),
  spent_usd    numeric(10,4) NOT NULL DEFAULT 0 CHECK (spent_usd >= 0),
  reserved_usd numeric(10,4) NOT NULL DEFAULT 0 CHECK (reserved_usd >= 0),
  calls        int NOT NULL DEFAULT 0 CHECK (calls >= 0),
  started_at   timestamptz NOT NULL DEFAULT now(),
  ended_at     timestamptz NULL,
  CHECK ((status = 'running') = (ended_at IS NULL))
);
CREATE INDEX book_jobs_owner ON rh.book_jobs (owner_id, started_at DESC);

-- Module links (design §2 "What happens when a topic or module changes"): a module link's stamp is the
-- module's identity (created_at, published_at, build_id). When the module is deleted, or its slug is
-- taken by a NEW module, the old link turns 'topic_gone' and is KEPT with its cells (history). The new
-- module gets its own link, under its own stamp: so the stamp joins the key, and at most one link per
-- topic is live.
ALTER TABLE rh.book_topic_links DROP CONSTRAINT book_topic_links_pkey;
ALTER TABLE rh.book_topic_links ADD PRIMARY KEY (owner_id, record_id, topic_kind, topic_slug, topic_stamp);
CREATE UNIQUE INDEX book_topic_links_one_live ON rh.book_topic_links (owner_id, record_id, topic_kind, topic_slug) WHERE state = 'live';

-- Which set of the owner's published modules a shelf book was last mapped against (sha256 of every
-- module's slug + stamp and the scorer version). A different set re-maps the book's module links.
ALTER TABLE rh.user_books ADD COLUMN modules_stamp text NULL CHECK (modules_stamp IS NULL OR modules_stamp ~ '^[0-9a-f]{64}$');

-- The F3 matrix: one row per (link, chapter, concept). 'ambiguous' is the judge band (§4 step 4: the
-- similarity cannot decide; P4's judge or the operator settles it). P3 writes only basis 'similarity'
-- with verdict covers | ambiguous | none; partial and mentions come from the judge or the operator.
-- Cells are kept with their link, so a gone module's matrix stays readable.
CREATE TABLE rh.book_gap_cells (
  owner_id    uuid NOT NULL,
  record_id   uuid NOT NULL,
  topic_kind  text NOT NULL,
  topic_slug  text NOT NULL,
  topic_stamp text NOT NULL,
  section_id  uuid NOT NULL REFERENCES rh.book_sections ON DELETE CASCADE,
  concept_id  text NOT NULL CHECK (char_length(concept_id) BETWEEN 1 AND 100),
  verdict     text NOT NULL CHECK (verdict IN ('covers', 'partial', 'mentions', 'ambiguous', 'none')),
  basis       text NOT NULL CHECK (basis IN ('structural', 'similarity', 'judge', 'operator')),
  score       numeric(5,4) NULL CHECK (score IS NULL OR score BETWEEN 0 AND 1),
  evidence    jsonb NOT NULL CHECK (jsonb_typeof(evidence) = 'object' AND octet_length(evidence::text) < 8192),
  PRIMARY KEY (owner_id, record_id, topic_kind, topic_slug, topic_stamp, section_id, concept_id),
  FOREIGN KEY (owner_id, record_id, topic_kind, topic_slug, topic_stamp) REFERENCES rh.book_topic_links ON DELETE CASCADE ON UPDATE CASCADE
);
