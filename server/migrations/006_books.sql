-- Books, phase P1 (claudedocs/book-mapping-design.md §2, §7 P1): the shared bibliographic cache, the
-- source documents it was built from, the book's sections and each owner's shelf. server/books.go owns
-- the store; server/bookclient.go fetches; server/bookparse.go turns stored documents into sections.
--
-- Ownership (design §2): book_records, and the book_source_docs / book_sections rows with owner_id
-- NULL, are PUBLIC metadata shared by every owner. They are never listed on their own: every read
-- joins through the caller's rh.user_books row. Rows with owner_id set (an operator-pasted table of
-- contents) belong to that owner only. owner_id is the GoTrue `sub`, with no foreign key to
-- auth.users (as rh.modules). The size CHECKs are the backstop; the store refuses first.
--
-- 🔴 Deviation from §2: a record is one Open Library EDITION (ol_edition UNIQUE), not one work.
-- §4 step 0 and §9.1 require revised editions to be separate records (Axelrod 1984, LCCN 83045255,
-- and the 2006 revised edition, LCCN 2008297795, are ONE OL work with different tables of
-- contents), which a UNIQUE ol_work cannot hold.
CREATE TABLE rh.book_records (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ol_edition   text NOT NULL UNIQUE CHECK (ol_edition ~ '^OL[0-9]{1,12}M$'),
  ol_work      text NULL CHECK (ol_work IS NULL OR ol_work ~ '^OL[0-9]{1,12}W$'),
  title        text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 500),
  authors      jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(authors) = 'array' AND octet_length(authors::text) < 16384),
  year         int NULL CHECK (year IS NULL OR year BETWEEN 0 AND 3000),
  ids          jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(ids) = 'object' AND octet_length(ids::text) < 16384),
  subjects     jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(subjects) = 'array' AND octet_length(subjects::text) < 65536),
  identity     text NOT NULL DEFAULT 'ok' CHECK (identity IN ('ok', 'conflict')),
  -- Why the record has (or lacks) a chapter list: 'ok' = a source gave >= 3 chapters; 'unavailable'
  -- = none did (the book still maps at subject level, design §3); 'pending' = not enriched yet.
  toc          text NOT NULL DEFAULT 'pending' CHECK (toc IN ('pending', 'ok', 'unavailable')),
  -- What enrichment did and skipped, for the book card ("LoC breaker open", "crossref: identity
  -- conflict"): machine-written status lines, never book text.
  enrich_log   jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(enrich_log) = 'array' AND octet_length(enrich_log::text) < 16384),
  refreshed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX book_records_work ON rh.book_records (ol_work);

-- Every response the book client read: the evidence base every section quotes (as
-- rh.module_sources is for builds). body is the RAW response body (sha256 is of it).
CREATE TABLE rh.book_source_docs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id    uuid NOT NULL REFERENCES rh.book_records ON DELETE CASCADE,
  source       text NOT NULL CHECK (source IN ('openlibrary', 'loc_marc', 'loc_toc', 'crossref', 'operator')),
  url          text NOT NULL CHECK (char_length(url) BETWEEN 1 AND 2048),
  http_status  int NULL CHECK (http_status IS NULL OR http_status BETWEEN 100 AND 599),
  content_type text NULL CHECK (content_type IS NULL OR char_length(content_type) <= 255),
  sha256       text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  body         text NOT NULL CHECK (octet_length(body) <= 307200),
  owner_id     uuid NULL,  -- NULL = a public fetch; set = operator-pasted, private to that owner
  fetched_at   timestamptz NOT NULL DEFAULT now(),
  -- An operator paste has no URL to fetch; a public doc always came from the client's allowlist.
  CHECK ((source = 'operator') = (owner_id IS NOT NULL))
);
CREATE INDEX book_source_docs_record ON rh.book_source_docs (record_id);
CREATE INDEX book_source_docs_url ON rh.book_source_docs (url, fetched_at DESC) WHERE owner_id IS NULL;

-- A book's structure. NEVER generated: every row quotes the stored document it was parsed from, and
-- the store checks quoteIn(quote, that document) before the insert (books.go insertSections).
CREATE TABLE rh.book_sections (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES rh.book_records ON DELETE CASCADE,
  owner_id  uuid NULL,   -- NULL = from a public source; set = operator-supplied (that owner only)
  ord       int NOT NULL CHECK (ord >= 0),
  level     int NOT NULL DEFAULT 1 CHECK (level BETWEEN 0 AND 9),
  label     text NOT NULL DEFAULT '' CHECK (char_length(label) <= 64),
  title     text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 1000),
  pages     text NOT NULL DEFAULT '' CHECK (char_length(pages) <= 64),
  kind      text NOT NULL DEFAULT 'chapter' CHECK (kind IN ('part', 'chapter', 'matter')),
  doc_id    uuid NOT NULL REFERENCES rh.book_source_docs ON DELETE CASCADE,
  quote     text NOT NULL CHECK (char_length(quote) BETWEEN 1 AND 2000)
);
CREATE UNIQUE INDEX book_sections_public_ord ON rh.book_sections (record_id, ord) WHERE owner_id IS NULL;
CREATE UNIQUE INDEX book_sections_owner_ord ON rh.book_sections (record_id, owner_id, ord) WHERE owner_id IS NOT NULL;

-- The shelf: one row per (owner, book). Removing a book never deletes the shared record.
CREATE TABLE rh.user_books (
  owner_id  uuid NOT NULL,
  record_id uuid NOT NULL REFERENCES rh.book_records,
  status    text NOT NULL DEFAULT 'shelf' CHECK (status IN ('candidate', 'shelf', 'read', 'dismissed')),
  notes     text NOT NULL DEFAULT '' CHECK (octet_length(notes) <= 65536),
  added_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, record_id)
);
