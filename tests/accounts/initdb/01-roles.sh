#!/usr/bin/env bash
# The TEST database's roles. Mirrors the reference deployment's Postgres init: one superuser (POSTGRES_USER, admin + backups), a GoTrue
# login that owns the `auth` schema, and the backend's least-privilege login `rh_app`, which owns
# only the `rh` schema (the backend migrates it) and has no grant on `auth`.
# Sourced by the postgres image's docker-entrypoint.sh on an EMPTY data directory only.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE ROLE gotrue LOGIN PASSWORD 'gotrue-test-password';
ALTER ROLE gotrue SET search_path TO auth, public;
CREATE ROLE rh_app LOGIN PASSWORD 'rh-app-test-password';
DO $$ BEGIN
  CREATE ROLE postgres WITH LOGIN SUPERUSER;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
REVOKE CONNECT ON DATABASE rabbit_hole FROM PUBLIC;
GRANT CONNECT ON DATABASE rabbit_hole TO gotrue, rh_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA auth AUTHORIZATION gotrue;
GRANT ALL ON SCHEMA public TO gotrue;
CREATE SCHEMA rh AUTHORIZATION rh_app;
SQL
