-- Grounding (claudedocs/grounding-design.md §3): one claim store for every project, owner-scoped like
-- rh.modules. server/ground_store.go owns it and enforces the write rules (evidence, the supported
-- verdict's two distinct source URLs, ground resolution against the owner's published modules, the
-- form grammar, if_version) in Go before every write; server/ground (pure) defines the shapes.
-- reviewed is set ONLY by POST /api/ground/review (ground_web.go), under the operator's own session.
-- owner_id is the GoTrue `sub`, no foreign key (as rh.modules).
--
-- The CHECKs are the backstop and mirror the Go caps (ground/claim.go): the store refuses the same
-- limits first, with the JSON path. A fiction claim has no verdict; every other kind has one.
CREATE TABLE rh.ground_claims (
  owner_id       uuid NOT NULL,
  domain         text NOT NULL CHECK (domain ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  id             text NOT NULL CHECK (id ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  kind           text NOT NULL CHECK (kind IN ('fact', 'convention', 'abstraction', 'fiction')),
  statement      text NOT NULL CHECK (char_length(statement) BETWEEN 1 AND 2000),
  period         text NULL CHECK (period IS NULL OR char_length(period) <= 200),
  region         text NULL CHECK (region IS NULL OR char_length(region) <= 200),
  verdict        text NULL CHECK (verdict IS NULL OR verdict IN ('supported', 'single-source', 'disputed', 'unsupported')),
  verdict_reason text NULL CHECK (verdict_reason IS NULL OR char_length(verdict_reason) <= 4000),
  confidence     text NULL CHECK (confidence IS NULL OR confidence IN ('high', 'medium', 'low')),
  departs        text NOT NULL DEFAULT '' CHECK (char_length(departs) <= 4000),
  options        jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(options) = 'array' AND octet_length(options::text) < 65536),
  note           text NULL CHECK (note IS NULL OR char_length(note) <= 4000),
  reviewed       boolean NOT NULL DEFAULT false,
  reviewed_at    timestamptz NULL,
  form           jsonb NULL CHECK (form IS NULL OR (jsonb_typeof(form) = 'object' AND octet_length(form::text) < 65536)),
  grounds        jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(grounds) = 'array' AND octet_length(grounds::text) < 65536),
  cites          jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(cites) = 'array' AND octet_length(cites::text) < 65536),
  version        integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, domain, id),
  CHECK ((kind = 'fiction') = (verdict IS NULL)),
  CHECK (reviewed OR reviewed_at IS NULL)
);
