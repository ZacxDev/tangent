-- Books, live validation fix (claudedocs/book-mapping-design.md §18): the paperback-ISBN hint.
-- An ISBN can resolve to an edition with no LCCN (and so no Library of Congress chapter list) while
-- ANOTHER edition of the same work has one but shares no ISBN with it. The LCCN is still never borrowed
-- across editions that share no ISBN (books.go enrich), but the record remembers that such an edition
-- exists, so add_book / get_book / the shelf can say: add the work by its ol id for chapters.
-- '' : enriched since this migration, and no such edition was seen. NULL: enriched BEFORE it (never
-- looked): Add re-enriches such a record once when it has no chapter list, so the hint can appear.
ALTER TABLE rh.book_records ADD COLUMN IF NOT EXISTS lccn_edition text NULL
  CHECK (lccn_edition IS NULL OR lccn_edition = '' OR lccn_edition ~ '^OL[0-9]+M$');

-- Module links (§18): the textKeys a book's last mapping wanted a vector for and did not find (a cache-only
-- re-map, or a job that ran out). A view re-maps the book, cache-only, once any of them has a vector in
-- rh.text_embeddings (an Add of another book or a publish embedded it), so existing shelves get the
-- embedding signal and a words-only map written after an embedded one heals. NULL / empty: none missing.
ALTER TABLE rh.user_books ADD COLUMN IF NOT EXISTS vectors_missing text[] NULL;
