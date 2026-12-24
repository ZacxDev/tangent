#!/usr/bin/env node
// sidebar-loop — turn the operator's "Ask About It" sidebar questions into lesson-improvement
// PROPOSALS (glossary terms, Dig-deeper trails, lesson fixes, research refreshes). Nothing is
// applied: the operator records approved/rejected per proposal id in <out>/decisions.json and an
// agent writes content later. Rule-based only; no question text leaves this machine.
//
//   node tools/sidebar-loop.mjs [--since <ISO date>] [--topic <slug>] [--out <dir>]
//                               [--user <uuid>]… [--legacy-user <uuid>] [--db <dir>] [--kubeconfig <file>]
//                               [--agent <ns>/<deploy>] [--web <ns>/<deploy>]
//
// Data: opencode's SQLite DB in the agent pod (--agent, default rabbit-hole-agent/rabbit-hole-agent; the
// web deploy holding LEGACY_THREADS_USER is --web, default rabbit-hole/rabbit-hole-web), reached with
// --kubeconfig or RH_KUBECONFIG and copied (db + -wal + -shm) into a private temp dir deleted on exit.
// --db <dir> reads an existing local copy instead (opened read-write: closing it may checkpoint
// its WAL into opencode.db — pass a copy you don't mind changing). See README "Sidebar loop".
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, openSync, closeSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  buildProposals, buildSessionIndex, classify, existingGlossaryTerms, lessonStrings, loadLessonSource,
  renderMarkdown, slugsFromAppJs,
} from './sidebar-loop-lib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Default k8s locations: the app's own names (namespace/deployment). Override with --agent / --web.
const DEFAULT_AGENT = 'rabbit-hole-agent/rabbit-hole-agent';
const DEFAULT_WEB = 'rabbit-hole/rabbit-hole-web';
const OPENCODE_DATA_DIR = '/data/xdg/data/opencode'; // XDG_DATA_HOME in server/Dockerfile.agent + /opencode
const NS_DEPLOY_RE = /^([a-z0-9]([-a-z0-9]*[a-z0-9])?)\/([a-z0-9]([-a-z0-9.]*[a-z0-9])?)$/;
const DB_FILES = ['opencode.db', 'opencode.db-wal', 'opencode.db-shm'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function die(msg, code = 2) { process.stderr.write(`sidebar-loop: ${msg}\n`); process.exit(code); }

function args() {
  const { values } = parseArgs({
    options: {
      since: { type: 'string' }, topic: { type: 'string' }, out: { type: 'string' },
      user: { type: 'string', multiple: true }, 'legacy-user': { type: 'string' },
      db: { type: 'string' }, kubeconfig: { type: 'string' }, help: { type: 'boolean', short: 'h' },
      agent: { type: 'string', default: DEFAULT_AGENT }, web: { type: 'string', default: DEFAULT_WEB },
    },
  });
  if (values.help) {
    process.stdout.write(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 15).map(l => l.replace(/^\/\/ ?/, '')).join('\n') + '\n');
    process.exit(0);
  }
  let since = null;
  if (values.since) {
    since = Date.parse(values.since);
    if (Number.isNaN(since)) die(`--since ${JSON.stringify(values.since)} is not a date (ISO, e.g. 2026-12-20)`);
  }
  for (const u of [...(values.user || []), ...(values['legacy-user'] ? [values['legacy-user']] : [])]) {
    if (!UUID_RE.test(u.toLowerCase())) die(`${JSON.stringify(u)} is not a user UUID`);
  }
  const nsDeploy = flag => {
    const m = NS_DEPLOY_RE.exec(values[flag]);
    if (!m) die(`--${flag} ${JSON.stringify(values[flag])} is not <namespace>/<deployment>`);
    return { namespace: m[1], deploy: m[3] };
  };
  return { ...values, since, users: (values.user || []).map(u => u.toLowerCase()), agentAt: nsDeploy('agent'), webAt: nsDeploy('web') };
}

// An empty KUBECONFIG silently means ~/.kube/config (another cluster): require a real file.
function kubeconfig(flag) {
  const kc = flag || process.env.RH_KUBECONFIG || '';
  if (!kc) die('set RH_KUBECONFIG (or --kubeconfig) to the kubeconfig of the cluster running the app; refusing to fall back to ~/.kube/config');
  if (!existsSync(kc) || !statSync(kc).isFile()) die(`kubeconfig ${JSON.stringify(kc)} is not an existing file`);
  return kc;
}

function kubectl(kc, argv, opts = {}) {
  return execFileSync('kubectl', ['--kubeconfig', kc, ...argv], { encoding: opts.stdio ? undefined : 'utf8', maxBuffer: 1 << 28, ...opts });
}

function legacyOwnerFromCluster(kc, web) {
  const out = kubectl(kc, ['-n', web.namespace, 'get', 'deploy', web.deploy, '-o',
    'jsonpath={range .spec.template.spec.containers[*].env[?(@.name=="LEGACY_THREADS_USER")]}{.value}{end}']);
  return out.trim().toLowerCase();
}

// Copy db + wal + shm out of the pod (it has no sqlite) into dir. Not atomic across the three
// files, so the caller checks integrity and retries.
function snapshot(kc, dir, agent) {
  for (const f of DB_FILES) {
    const fd = openSync(join(dir, f), 'w', 0o600);
    try {
      kubectl(kc, ['-n', agent.namespace, 'exec', `deploy/${agent.deploy}`, '--', 'cat', `${OPENCODE_DATA_DIR}/${f}`], { stdio: ['ignore', fd, 'pipe'] });
    } finally { closeSync(fd); }
  }
}

async function openDb(dir) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(join(dir, 'opencode.db')); // a private copy: read-write lets SQLite replay the WAL
  const check = db.prepare('PRAGMA quick_check').get();
  if (Object.values(check)[0] !== 'ok') { db.close(); return null; }
  return db;
}

// Sessions and user questions (metadata.rh only: question, highlight, stepLabel).
function readDb(db) {
  const sessions = db.prepare('SELECT id FROM session_v2').all().map(r => r.id);
  const rows = db.prepare("SELECT id, session_id, seq, time_created, data FROM session_message WHERE type = 'user' ORDER BY session_id, seq").all();
  const messages = [];
  let withoutMetadata = 0;
  for (const r of rows) {
    let rh = null;
    try { rh = JSON.parse(r.data)?.metadata?.rh || null; } catch { rh = null; }
    if (!rh || typeof rh.question !== 'string' || !rh.question.trim()) { withoutMetadata += 1; continue; }
    messages.push({
      id: r.id, sessionId: r.session_id, seq: Number(r.seq), time: Number(r.time_created),
      question: rh.question.trim(), highlight: typeof rh.highlight === 'string' ? rh.highlight.trim() : '',
      stepLabel: typeof rh.stepLabel === 'string' ? rh.stepLabel.trim() : '',
    });
  }
  return { sessions, userMessages: rows.length, withoutMetadata, messages };
}

function loadLessons(slugs) {
  const lessons = {};
  for (const slug of slugs) {
    const file = join(ROOT, 'lessons', `${slug}.js`);
    const reportFile = join(ROOT, 'reports', `${slug}.md`);
    const report = existsSync(reportFile) ? readFileSync(reportFile, 'utf8') : '';
    if (!existsSync(file)) { lessons[slug] = { strings: [], glossary: [], concepts: [], report }; continue; }
    const { lesson, window } = loadLessonSource(readFileSync(file, 'utf8'), slug);
    lessons[slug] = {
      strings: lessonStrings(lesson),
      glossary: existingGlossaryTerms(lesson, window, slug),
      concepts: ((lesson && lesson.concepts) || []).map(c => c.id),
      report,
    };
  }
  return lessons;
}

function loadDecisions(file) {
  if (!existsSync(file)) { writeFileSync(file, '{}\n', { mode: 0o600 }); return {}; }
  let d;
  try { d = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { die(`${file} is not valid JSON: ${e.message}`); }
  if (!d || typeof d !== 'object' || Array.isArray(d)) die(`${file} must be an object of { "<proposal id>": { "status": "approved"|"rejected"|"deferred", "note": "…" } }`);
  for (const [id, v] of Object.entries(d)) {
    if (!v || !['approved', 'rejected', 'deferred'].includes(v.status)) die(`${file}: ${id} needs "status": "approved" | "rejected" | "deferred"`);
  }
  return d;
}

async function main() {
  const opt = args();
  const slugs = slugsFromAppJs(readFileSync(join(ROOT, 'app.js'), 'utf8'));
  if (!slugs.length) die('no topic slugs found in app.js');
  if (opt.topic && !slugs.includes(opt.topic)) die(`--topic ${opt.topic} is not a topic in app.js`);

  let dir = opt.db ? resolve(opt.db) : null;
  let tmp = null;
  const cleanup = () => { if (tmp) { rmSync(tmp, { recursive: true, force: true }); tmp = null; } };
  process.on('exit', cleanup);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { cleanup(); process.exit(130); });

  let legacyOwner = (opt['legacy-user'] || '').toLowerCase();
  let db = null;
  if (dir) {
    db = await openDb(dir);
    if (!db) die(`${dir}/opencode.db failed PRAGMA quick_check`);
  } else {
    const kc = kubeconfig(opt.kubeconfig);
    if (!legacyOwner) legacyOwner = legacyOwnerFromCluster(kc, opt.webAt);
    for (let attempt = 1; attempt <= 3 && !db; attempt += 1) {
      cleanup();
      tmp = mkdtempSync(join(tmpdir(), 'sidebar-loop-'));
      chmodSync(tmp, 0o700);
      snapshot(kc, tmp, opt.agentAt);
      db = await openDb(tmp);
      if (!db) process.stderr.write(`sidebar-loop: snapshot ${attempt} failed integrity check, retrying\n`);
    }
    if (!db) die('could not take a consistent snapshot of opencode.db in 3 attempts');
  }
  if (!legacyOwner) process.stderr.write('sidebar-loop: no LEGACY_THREADS_USER known; legacy (per-topic) sessions still map, owner shown as "legacy"\n');

  const data = readDb(db);
  db.close();
  cleanup(); // the snapshot is not needed past this point

  const index = buildSessionIndex(slugs, { legacyOwner, users: opt.users });
  const unmapped = new Map();
  const questions = [];
  for (const m of data.messages) {
    const hit = index.get(m.sessionId);
    if (!hit) { unmapped.set(m.sessionId, (unmapped.get(m.sessionId) || 0) + 1); continue; }
    if (opt.topic && hit.slug !== opt.topic) continue;
    if (opt.since != null && m.time < opt.since) continue;
    questions.push({ ...m, slug: hit.slug, owner: hit.owner === 'legacy' ? 'legacy' : 'user', ...classify(m.question) });
  }

  const out = resolve(opt.out || join(ROOT, '.sidebar-loop'));
  mkdirSync(out, { recursive: true, mode: 0o700 });
  const decisions = loadDecisions(join(out, 'decisions.json'));
  const used = [...new Set(questions.map(q => q.slug))];
  const result = buildProposals(questions, loadLessons(used), decisions);
  const report = {
    generatedAt: new Date().toISOString(),
    filters: { since: opt.since != null ? new Date(opt.since).toISOString() : null, topic: opt.topic || null },
    source: {
      sessions: data.sessions.length, userMessages: data.userMessages, withoutMetadata: data.withoutMetadata,
      unmapped: [...unmapped].map(([id, n]) => ({ id, questions: n })),
    },
    ...result,
    questions: questions.map(q => ({ id: q.id, time: new Date(q.time).toISOString(), slug: q.slug, owner: q.owner, stepLabel: q.stepLabel, highlight: q.highlight, question: q.question, kind: q.kind, term: q.term || null, quote: q.quote || null })),
  };
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  writeFileSync(join(out, 'report.md'), renderMarkdown(report), { mode: 0o600 });

  // Short summary: COUNTS only. Glossary terms are fragments of the operator's own questions, so they
  // stay in the private report files, never in terminal scrollback.
  const c = result.counts;
  const lines = [
    `sidebar-loop: ${data.sessions.length} sessions, ${c.questions} questions in scope (${data.withoutMetadata} user msgs without rh metadata skipped), ${unmapped.size} unmapped session(s)`,
    `  by kind: ${Object.entries(c.byKind).map(([k, v]) => `${k} ${v}`).join(' · ')}`,
    `  proposals: glossary ${c.proposals.glossary} · trails ${c.proposals.trail} · lesson fixes ${c.proposals.simplify} · refresh ${c.proposals.refresh} · already decided ${c.decided}`,
  ];
  for (const [slug, t] of Object.entries(result.topics).sort()) {
    const undef = t.glossary.filter(g => g.status === 'used-undefined').length;
    lines.push(`  ${slug}: ${t.questions} q${t.glossary.length ? ` · glossary ${t.glossary.length}${undef ? ` (${undef} used but undefined)` : ''}` : ''}${t.trails.length ? ` · trails ${t.trails.length}` : ''}${t.fixes.length ? ` · fixes ${t.fixes.length}` : ''}${t.research.length ? ' · refresh' : ''}${t.oldText.length ? ` · old-text ${t.oldText.length}` : ''}`);
  }
  if (unmapped.size) lines.push(`  unmapped: ${[...unmapped].map(([id, n]) => `${id} (${n})`).join(', ')}`);
  lines.push(`  (* = used in the lesson but not defined) report: ${join(out, 'report.md')}`);
  process.stdout.write(lines.join('\n') + '\n');
}

main().catch(e => { process.stderr.write(`sidebar-loop: ${e.stack || e.message}\n`); process.exit(1); });
