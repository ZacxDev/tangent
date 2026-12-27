-- User modules (server/modules.go owns the store; docs: claudedocs/module-builder-design.md).
-- owner_id is the GoTrue `sub`, as rh.progress.user_id: no foreign key to auth.users (no grant there).
-- The size CHECKs are the backstop; the store refuses the same limits first, with a clear message.
CREATE TABLE rh.modules (
  owner_id     uuid NOT NULL,
  slug         text NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  title        text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  lesson       jsonb NOT NULL CHECK (jsonb_typeof(lesson) = 'object' AND octet_length(lesson::text) < 262144),
  report_md    text NOT NULL DEFAULT '' CHECK (octet_length(report_md) <= 204800),
  sources      jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(sources) = 'array' AND octet_length(sources::text) < 262144),
  claims       jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(claims) = 'array' AND octet_length(claims::text) < 262144),
  quality      jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(quality) = 'object' AND octet_length(quality::text) < 65536),
  build_id     uuid NULL,
  cost_usd     numeric(10,4) NOT NULL DEFAULT 0 CHECK (cost_usd >= 0),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz NULL,
  PRIMARY KEY (owner_id, slug),
  CHECK ((status = 'published') = (published_at IS NOT NULL))
);

-- Source text fetched during a build (the claims gate quotes against it). Capped at 300 KB of text.
CREATE TABLE rh.module_sources (
  build_id     uuid NOT NULL,
  url          text NOT NULL CHECK (char_length(url) BETWEEN 1 AND 2048),
  final_url    text NULL CHECK (final_url IS NULL OR char_length(final_url) <= 2048),
  http_status  integer NULL CHECK (http_status IS NULL OR http_status BETWEEN 100 AND 599),
  content_type text NULL CHECK (content_type IS NULL OR char_length(content_type) <= 255),
  sha256       text NULL CHECK (sha256 IS NULL OR sha256 ~ '^[0-9a-f]{64}$'),
  text         text NOT NULL DEFAULT '' CHECK (octet_length(text) <= 307200),
  fetched_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (build_id, url)
);
