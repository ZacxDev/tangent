#!/usr/bin/env bash
# Agent container entrypoint: make the PVC's directories, start the disk guard, then
# run opencode's server.
set -euo pipefail
: "${OPENCODE_SERVER_PASSWORD:?OPENCODE_SERVER_PASSWORD is required (the backend authenticates with it)}"
: "${OPENCODE_CONFIG_CONTENT:?OPENCODE_CONFIG_CONTENT is required}"
mkdir -p /data/workspace /data/home "$XDG_DATA_HOME" "$XDG_STATE_HOME" "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME"

# DISK GUARD. /data may be a volume with NO size enforcement (e.g. a hostPath PV whose
# StorageClass has no quota, on a disk other apps share). The agent runs arbitrary shell, so a runaway
# download or simulation could fill it. Every WORKSPACE_GUARD_SECONDS this checks /data
# and, over WORKSPACE_CAP_MB, empties the scratch areas — never opencode's database
# (the threads). It bounds ACCIDENTAL growth only: the agent runs as the same uid and
# could stop it on purpose.
guard() {
  local cap="${WORKSPACE_CAP_MB:-8192}" every="${WORKSPACE_GUARD_SECONDS:-20}" used
  while sleep "$every"; do
    used="$(du -sxm /data 2>/dev/null | cut -f1)" || continue
    if [ "${used:-0}" -gt "$cap" ]; then
      echo "disk-guard: /data uses ${used} MiB (cap ${cap} MiB): emptying /data/workspace, /data/home and the cache" >&2
      find /data/workspace /data/home "$XDG_CACHE_HOME" -mindepth 1 -delete 2>/dev/null || true
    fi
  done
}
guard &

cd /data/workspace
exec /usr/local/bin/opencode serve --hostname 0.0.0.0 --port "${OPENCODE_PORT:-4096}" --print-logs --log-level "${OPENCODE_LOG_LEVEL:-info}"
