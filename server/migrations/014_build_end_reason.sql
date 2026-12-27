-- Why a module build ended (budget.go EndBuild), shown by the MCP get_build tool. Before this a build
-- that failed — its studio turn hit BUILD_DEADLINE, the agent errored, the server restarted — said
-- only `failed`: the reason went out once as a live studio event and was lost.
-- '' : no reason recorded (published, or a build that ended before this migration).
ALTER TABLE rh.module_builds ADD COLUMN IF NOT EXISTS end_reason text NOT NULL DEFAULT ''
  CHECK (char_length(end_reason) <= 2000);

-- The exact content each review judged (the canonical module JSON whose sha256 is content_sha256), so
-- module_register can publish a reviewed module by its content_sha256 instead of the agent re-sending
-- the whole document: a model re-emitting a ~35 KB module drifts (build 74a16373 re-worded one
-- feedback line between its passing review and its register, was refused "no review", re-reviewed the
-- drifted copy, got a fail, and ran out its 45 min turn), and the operator's recover_build publishes a
-- failed build's passing content from here. NULL: a review stored before this migration.
ALTER TABLE rh.module_reviews ADD COLUMN IF NOT EXISTS content text NULL
  CHECK (content IS NULL OR octet_length(content) <= 1048576);
