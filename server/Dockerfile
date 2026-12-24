# The web image: the static app + the Go backend (server/). Build from the REPO ROOT:
#   docker build -f server/Dockerfile -t <registry>/rabbit-hole-web:<ver>-<sha> .
#
# What is served is /srv/app: the web files only. The server source, tests and research
# notes are not copied (research_notes/ lives in the agent image, not here).
#
# The MCP server (server/mcp.go, MCP_LISTEN) reads /srv/mcp/study-index.json: every lesson, its
# report and infographic lede as one JSON index, built here by tools/export-study.mjs. It sits
# OUTSIDE /srv/app, so the web port does not serve it.
FROM node:24-alpine AS study
WORKDIR /src
# lesson-engine.js: the exporter runs its lessonTerms/stripLessonTerms (the ONE definition of the
# [[term]] marker syntax). tests/export-study-unit.mjs replays this stage's COPY set.
COPY app.js lesson-data.js lesson-engine.js infographic-data.js ./
COPY lessons ./lessons
COPY reports ./reports
COPY tools/export-study.mjs ./tools/
RUN node tools/export-study.mjs --out /out/study-index.json

FROM golang:1.25-bookworm AS build
WORKDIR /src
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/*.go ./
# Embedded (progress.go //go:embed): the progress store's schema migrations.
COPY server/migrations ./migrations
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/rabbit-hole-server .

FROM busybox:1.37-uclibc AS files
WORKDIR /srv/app
COPY . /ctx
# Narration: only what narration-player.js fetches (narration/manifest.json + narration/out/**: clips and
# timings), never the build tooling beside it (narration/lib, pipeline.mjs, voices/). tests/image-context.mjs
# replays this RUN over the build context and checks every clip in the manifest lands in /srv/app.
# Web files: top-level html/js/css and the directories the app fetches from. Globs, so
# the one-file-per-topic lessons/ directory of feat/lessons-rollout comes along when it
# lands (an absent directory is skipped, not an error).
RUN set -e; cd /ctx; \
    cp -a ./*.html ./*.js ./*.css /srv/app/; \
    for d in assets reports lessons; do if [ -d "$d" ]; then cp -a "$d" /srv/app/; fi; done; \
    if [ -f narration/manifest.json ]; then mkdir -p /srv/app/narration && cp -a narration/manifest.json narration/out /srv/app/narration/; fi; \
    rm -rf /srv/app/server

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/rabbit-hole-server /usr/local/bin/rabbit-hole-server
COPY --from=files /srv/app /srv/app
COPY --from=study /out/study-index.json /srv/mcp/study-index.json
ENV STATIC_DIR=/srv/app LISTEN=:8080 STUDY_INDEX=/srv/mcp/study-index.json
USER 65532:65532
EXPOSE 8080 8090 8092
ENTRYPOINT ["/usr/local/bin/rabbit-hole-server"]
