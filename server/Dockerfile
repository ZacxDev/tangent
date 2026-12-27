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
COPY app.js lesson-data.js lesson-engine.js infographic-data.js sections-data.js ./
COPY lessons ./lessons
COPY reports ./reports
COPY sections ./sections
COPY tools/export-study.mjs ./tools/
# The book mapper's subject-heading crosswalk (server/booklinks.go): validated and exported per topic.
COPY lib/topic-anchors.mjs lib/topic-anchors.json ./lib/
RUN node tools/export-study.mjs --out /out/study-index.json

# The module validator (P1's lib/validate-module.mjs), which the backend runs with node for the agent
# tools (server/agenttools.go, MODULE_VALIDATOR_DIR + NODE_BIN): the validator, the two app files it
# executes (app.js for escapeHTML + the topic list, lesson-engine.js for the [[term]] parser), and the
# static topic slugs a module may not take, generated HERE from app.js. It lands in /srv/validator,
# OUTSIDE /srv/app, so the web port does not serve it. tests/image-context.mjs replays this stage.
FROM node:24-alpine AS validator
WORKDIR /srv/validator
COPY app.js lesson-engine.js sections-data.js ./
COPY lib/lesson-validator.mjs lib/validate-module.mjs ./lib/
RUN set -e; \
    node --input-type=module -e "import { loadBuiltinSlugs } from '/srv/validator/lib/lesson-validator.mjs'; const s = loadBuiltinSlugs('/srv/validator'); if (!s.length) throw new Error('no static topics in app.js'); console.log(s.join('\n'));" > /srv/validator/static-slugs.txt; \
    rc=0; echo '{}' | node /srv/validator/lib/validate-module.mjs --root /srv/validator --static-slugs /srv/validator/static-slugs.txt > /dev/null || rc=$?; \
    test "$rc" -eq 1

FROM golang:1.25-bookworm AS build
WORKDIR /src
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/*.go ./
# The grounding checker (pure package, imported by ground_store.go / mcp_ground.go / claims.go).
COPY server/ground ./ground
# Embedded (progress.go //go:embed): the progress store's schema migrations.
COPY server/migrations ./migrations
# Embedded (studio.go //go:embed): the module-builder instructions, sent in studio turns only.
COPY server/studio-instructions.md ./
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
    for d in assets reports lessons sections; do if [ -d "$d" ]; then cp -a "$d" /srv/app/; fi; done; \
    if [ -f narration/manifest.json ]; then mkdir -p /srv/app/narration && cp -a narration/manifest.json narration/out /srv/app/narration/; fi; \
    rm -rf /srv/app/server

# distroless nodejs (not static): the backend execs node for the module validator. The Go binary is
# static (CGO_ENABLED=0), so it runs on this base unchanged. Pinned by digest (nodejs24-debian12:nonroot).
FROM gcr.io/distroless/nodejs24-debian12:nonroot@sha256:14d42e2511532589a7c7e01a753667a74fcc96266e137e8125006b87b0c32d0a
COPY --from=build /out/rabbit-hole-server /usr/local/bin/rabbit-hole-server
COPY --from=files /srv/app /srv/app
COPY --from=study /out/study-index.json /srv/mcp/study-index.json
COPY --from=validator /srv/validator /srv/validator
ENV STATIC_DIR=/srv/app LISTEN=:8080 STUDY_INDEX=/srv/mcp/study-index.json MODULE_VALIDATOR_DIR=/srv/validator NODE_BIN=/nodejs/bin/node
USER 65532:65532
EXPOSE 8080 8090 8092
ENTRYPOINT ["/usr/local/bin/rabbit-hole-server"]
