-- One merged progress document per GoTrue user (server/progress.go owns the merge).
-- user_id is the token's `sub`. No foreign key to auth.users: the backend's role has no grant on
-- the auth schema, deliberately. A deleted GoTrue user leaves an orphan row; delete it by hand
-- (see the README, "Adding / removing a user").
CREATE TABLE rh.progress (
  user_id    uuid PRIMARY KEY,
  doc        jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  revision   bigint NOT NULL DEFAULT 0
);
