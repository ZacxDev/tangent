#!/usr/bin/env node
// Does the WEB IMAGE serve the narration? Without building it: replay server/Dockerfile's `files` stage
// over a copy of the build context and check what lands in /srv/app (the static root the server serves).
//   1. context = the tracked files (git ls-files) minus .dockerignore's patterns (`COPY . /ctx`);
//   2. run the stage's own RUN script, read from the Dockerfile, with /ctx and /srv/app mapped to temp dirs;
//   3. assert: narration/manifest.json and EVERY clip + timing file it lists are in the image, the build-time
//      tooling (narration/lib, pipeline, voices) is not, and the player script is.
//   4. replay the `validator` stage (lib/*.mjs + app.js + lesson-engine.js + generated static-slugs.txt in
//      /srv/validator) and run the validator from it; check it is not under /srv/app and the runtime is wired.
// Prints PASS/FAIL lines; exits 1 on failure. Zero deps.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, matchesGlob } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBuiltinSlugs } from '../lib/lesson-validator.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const result = (ok, name, why = '') => { console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); if (!ok) failed += 1; };

/** The `validator` stage: its COPY lines ([sources, dest]) and its RUN script (continuations joined). */
export function validatorStage(dockerfile) {
  const stage = /FROM node[^\n]* AS validator\n([\s\S]*?)\nFROM /.exec(dockerfile);
  if (!stage) throw new Error('server/Dockerfile has no `FROM node… AS validator` stage');
  const body = stage[1].replace(/\\\n\s*/g, ' ');
  const workdir = /^WORKDIR (\S+)$/m.exec(body)?.[1];
  const copies = [...body.matchAll(/^COPY (?!--)(.+)$/gm)].map(m => { const parts = m[1].trim().split(/\s+/); return [parts.slice(0, -1), parts.at(-1)]; });
  const run = /^RUN (.+)$/m.exec(body)?.[1];
  if (!workdir || !copies.length || !run) throw new Error('the validator stage needs WORKDIR, COPY and RUN');
  return { workdir, copies, run };
}

/** The `files` stage's RUN script (backslash continuations joined). */
export function filesStageScript(dockerfile) {
  const stage = /FROM busybox[^\n]* AS files\n([\s\S]*?)\nFROM /.exec(dockerfile);
  if (!stage) throw new Error('server/Dockerfile has no `FROM busybox… AS files` stage');
  const run = /^RUN ([\s\S]*?[^\\])$/m.exec(stage[1].replace(/\\\n\s*/g, '\\ '));
  if (!run) throw new Error('the files stage has no RUN');
  return run[1].replace(/\\ /g, ' ');
}

const ignored = (file, patterns) => patterns.some(p => {
  const pat = p.replace(/\/$/, '');
  return matchesGlob(file, pat) || matchesGlob(file, `${pat}/**`) || file.split('/').some((_, i, parts) => matchesGlob(parts.slice(0, i + 1).join('/'), pat));
});

const tmp = mkdtempSync(join(tmpdir(), 'rh-image-context-'));
try {
  const ctx = join(tmp, 'ctx'), srv = join(tmp, 'srv');
  mkdirSync(ctx); mkdirSync(srv);
  const patterns = readFileSync(join(root, '.dockerignore'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const files = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  let copied = 0;
  for (const f of files) {
    if (ignored(f, patterns) || !existsSync(join(root, f))) continue;
    mkdirSync(dirname(join(ctx, f)), { recursive: true });
    cpSync(join(root, f), join(ctx, f));
    copied += 1;
  }
  const script = filesStageScript(readFileSync(join(root, 'server', 'Dockerfile'), 'utf8')).replaceAll('/ctx', ctx).replaceAll('/srv/app', srv);
  execFileSync('sh', ['-c', script], { stdio: 'inherit' });

  result(copied > 0 && !existsSync(join(ctx, 'tests')), 'image[context] .dockerignore applied (tests/ left out)', `copied ${copied} files`);
  result(existsSync(join(srv, 'index.html')) && existsSync(join(srv, 'narration-player.js')), 'image[app] index.html and narration-player.js are served');
  const manifestFile = join(srv, 'narration', 'manifest.json');
  const has = existsSync(manifestFile);
  result(has, 'image[narration] narration/manifest.json is served', 'missing from /srv/app — the player would find no clips');
  if (has) {
    const clips = Object.entries(JSON.parse(readFileSync(manifestFile, 'utf8')).clips || {});
    const missing = clips.flatMap(([id, c]) => [c.audio, c.timing].filter(p => !existsSync(join(srv, p))).map(p => `${id}: ${p}`));
    result(clips.length > 0 && !missing.length, `image[narration] all ${clips.length} clips + timings in the manifest are served`, `${missing.length} missing, e.g. ${missing.slice(0, 3).join('; ')}`);
  }
  const tooling = ['narration/lib', 'narration/pipeline.mjs', 'narration/voices', 'narration/whisper_words.py'].filter(p => existsSync(join(srv, p)));
  result(!tooling.length, 'image[narration] build-time tooling is not served', tooling.join(', '));

  // Brand: everything the page links to (icons, manifest, preload, inline mark), every font the CSS
  // loads and every icon the manifest lists must be in the image; the brand build scripts must not.
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const wanted = [...html.matchAll(/(?:href|src)="((?:assets|brand)\/[^"#?]+)"/g)].map(m => m[1])
    .concat([...css.matchAll(/url\('([^')]+)'\)/g)].map(m => m[1]), ['theme.js', 'theme-init.js']);
  const manifestPath = 'assets/icons/site.webmanifest';
  if (existsSync(join(root, manifestPath))) {
    for (const icon of JSON.parse(readFileSync(join(root, manifestPath), 'utf8')).icons || []) wanted.push(`assets/icons/${icon.src}`);
  }
  const notServed = [...new Set(wanted)].filter(p => !existsSync(join(srv, p)));
  result(wanted.length >= 12 && !notServed.length, `image[brand] all ${new Set(wanted).size} brand assets (icons, manifest, fonts, theme scripts) are served`, notServed.length ? `missing: ${notServed.join(', ')}` : `only ${wanted.length} references found`);
  result(!existsSync(join(srv, 'brand')), 'image[brand] brand/ build scripts are not served', 'brand/ is in /srv/app');

  // Module validator (P4): replay the `validator` stage (its COPYs from the build context, then its RUN
  // with /srv/validator mapped to a temp dir), then run the validator FROM THAT DIR the way the backend
  // does (agenttools.go: node <dir>/lib/validate-module.mjs --root <dir> --static-slugs <dir>/static-slugs.txt).
  const dockerfile = readFileSync(join(root, 'server', 'Dockerfile'), 'utf8');
  const v = validatorStage(dockerfile);
  const vdir = join(tmp, 'validator');
  mkdirSync(vdir);
  for (const [sources, dest] of v.copies) {
    const to = join(vdir, dest);
    mkdirSync(to, { recursive: true });
    for (const src of sources) {
      const ok = existsSync(join(ctx, src));
      result(ok, `image[validator] COPY ${src} is in the build context`, 'missing or .dockerignored');
      if (ok) cpSync(join(ctx, src), join(to, src.split('/').at(-1)));
    }
  }
  execFileSync('sh', ['-c', v.run.replaceAll(v.workdir, vdir)], { cwd: vdir, stdio: 'inherit' });
  const slugsFile = join(vdir, 'static-slugs.txt');
  const want = loadBuiltinSlugs(root);
  const got = existsSync(slugsFile) ? readFileSync(slugsFile, 'utf8').split('\n').filter(Boolean) : [];
  result(want.length > 0 && JSON.stringify(got) === JSON.stringify(want), `image[validator] static-slugs.txt lists all ${want.length} built-in slugs (topics and side sections)`, `got ${got.length}: ${got.slice(0, 5).join(', ')}`);
  const runValidator = input => spawnSync(process.execPath, [join(vdir, 'lib', 'validate-module.mjs'), '--root', vdir, '--static-slugs', slugsFile], { input, encoding: 'utf8', cwd: vdir, timeout: 30000 });
  const lesson = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'module-lesson.json'), 'utf8'));
  const good = runValidator(JSON.stringify({ slug: 'image-check', title: 'Image check', lesson, report_md: '# R\n' }));
  result(good.status === 0 && good.stdout === '{"ok":true,"errors":[]}\n', 'image[validator] runs from its image dir: the fixture module passes (exit 0)', `exit ${good.status} ${good.stdout.slice(0, 300)} ${good.stderr.slice(0, 300)}`);
  const staticHit = runValidator(JSON.stringify({ slug: want[0], title: 'x', lesson, report_md: '# R\n' }));
  result(staticHit.status === 1 && staticHit.stdout.includes('already a built-in topic'), 'image[validator] a static slug is refused from the generated list (exit 1)', `exit ${staticHit.status} ${staticHit.stdout.slice(0, 300)}`);
  const served = ['lib', 'static-slugs.txt', 'validate-module.mjs'].filter(p => existsSync(join(srv, p)));
  result(!served.length, 'image[validator] the validator is NOT under the static root /srv/app', served.join(', '));
  const final = dockerfile.slice(dockerfile.lastIndexOf('\nFROM '));
  result(/^\nFROM gcr\.io\/distroless\/nodejs\d+-debian\d+:nonroot@sha256:[0-9a-f]{64}\n/.test(final), 'image[validator] runtime base is distroless nodejs, pinned by digest', final.split('\n')[1]);
  result(final.includes(`COPY --from=validator ${v.workdir} ${v.workdir}`) && final.includes(`MODULE_VALIDATOR_DIR=${v.workdir}`) && /NODE_BIN=\/nodejs\/bin\/node\b/.test(final),
    'image[validator] runtime gets the validator dir + MODULE_VALIDATOR_DIR + NODE_BIN', 'final stage wiring missing');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
