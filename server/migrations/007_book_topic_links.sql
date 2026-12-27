-- Books, phase P2 (claudedocs/book-mapping-design.md §2, §4 steps 2-4, §7 P2): a book's links to
-- topics, per owner. server/booklinks.go owns the rows; the score is deterministic (the LCSH anchor
-- prior from lib/topic-anchors.json plus lexical overlap of the book's sections with the topic's
-- concepts). No LLM, no embeddings in this phase.
--
-- topic_stamp says WHICH version of the topic the link was scored against: for a built-in topic,
-- sha256 of its concept texts, its anchors and the scorer version. A link whose stamp differs from
-- the running index is re-scored ($0) the next time the book is read. P2 scores built-in topics
-- only; 'module' is in the CHECK for P3, which adds module links and the topic_gone transition.
CREATE TABLE rh.book_topic_links (
  owner_id    uuid NOT NULL,
  record_id   uuid NOT NULL,
  topic_kind  text NOT NULL CHECK (topic_kind IN ('builtin', 'module')),
  topic_slug  text NOT NULL CHECK (topic_slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  topic_stamp text NOT NULL CHECK (topic_stamp ~ '^[0-9a-f]{64}$'),
  score       numeric(5,4) NOT NULL CHECK (score BETWEEN 0 AND 1),
  band        text NOT NULL CHECK (band IN ('strong', 'ambiguous', 'weak')),
  method      jsonb NOT NULL CHECK (jsonb_typeof(method) = 'object' AND octet_length(method::text) < 16384),
  state       text NOT NULL DEFAULT 'live' CHECK (state IN ('live', 'stale_changed', 'topic_gone')),
  mapped_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, record_id, topic_kind, topic_slug),
  FOREIGN KEY (owner_id, record_id) REFERENCES rh.user_books ON DELETE CASCADE
);
CREATE INDEX book_topic_links_topic ON rh.book_topic_links (owner_id, topic_kind, topic_slug);
