#!/usr/bin/env node
// Apply a module export (GET /api/modules/{slug}/export, server/module_export.go) to a repo checkout:
// how a user module built in the studio becomes a base topic. Zero dependencies.
//
//   node tools/import-module.mjs <export.zip | export-dir> [--repo <root>] [--category <C>] [--collection <C>]...
//
//   --repo        the checkout to write into (default: this one)
//   --category    replaces TODO-category in the app.js line
//   --collection  replaces TODO-collection (repeat for several collections)
//
// Steps: read the export (exactly the expected entries, nothing else) → refuse, writing nothing, if
// the slug already exists anywhere in the repo (app.js topic, lesson, report, research note,
// index.html tag, infographic entry) → write lessons/, reports/, research_notes/modules/ → insert the
// app.js / index.html / infographic-data.js snippets → run tests/validate-lessons.mjs in that repo and
// print its result → print the TODOs left (category/collection markers, infographic image, narration).
//
// The infographic entry IS inserted (tests/validate-lessons.mjs requires every topic to have one);
// its image is not generated — that stays a manual step, printed as a TODO.
//
// Exit codes: 0 imported and valid · 1 imported but the validator failed · 2 refused / bad input.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import vm from 'node:vm';

const HERE_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const TODO_CATEGORY = 'TODO-category';
export const TODO_COLLECTION = 'TODO-collection';

export class ImportError extends Error {}

/** The entries an export of `slug` holds — the same list as server/module_export.go moduleExportEntries. */
export function exportEntries(slug) {
  return [
    'EXPORT.md',
    `lessons/${slug}.js`,
    `reports/${slug}.md`,
    `research_notes/modules/${slug}.md`,
    'snippets/app.js.txt',
    'snippets/index.html.txt',
    'snippets/infographic-data.js.txt',
  ];
}

/* ---------- reading the export ---------- */

/** Minimal zip reader (stored + deflate, no zip64, no encryption): Map name → Buffer. */
export function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new ImportError('not a zip file (no end-of-central-directory record)');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = new Map();
  for (let n = 0; n < count; n += 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new ImportError('corrupt zip central directory');
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    p += 46 + nameLen + extraLen + commentLen;
    if (flags & 1) throw new ImportError(`${name}: encrypted zip entries are not supported`);
    if (csize === 0xffffffff || usize === 0xffffffff || local === 0xffffffff) throw new ImportError(`${name}: zip64 is not supported`);
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new ImportError(`${name}: corrupt local header`);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    let data;
    if (method === 0) data = Buffer.from(raw);
    else if (method === 8) data = inflateRawSync(raw);
    else throw new ImportError(`${name}: unsupported compression method ${method}`);
    if (data.length !== usize) throw new ImportError(`${name}: size mismatch after decompression`);
    if (out.has(name)) throw new ImportError(`${name}: duplicate entry`);
    out.set(name, data);
  }
  return out;
}

function readDirTree(dir, prefix = '', out = new Map()) {
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) readDirTree(dir, rel, out);
    else if (entry.isFile()) out.set(rel, readFileSync(join(dir, rel)));
  }
  return out;
}

/**
 * Reads an export (zip file or unpacked directory) and checks it is EXACTLY one module's entries.
 * Returns { slug, files: Map name → string }.
 */
export function readExport(source) {
  if (!existsSync(source)) throw new ImportError(`${source} does not exist`);
  const raw = statSync(source).isDirectory() ? readDirTree(source) : readZip(readFileSync(source));
  const lessons = [...raw.keys()].filter(name => /^lessons\/[^/]+\.js$/.test(name));
  if (lessons.length !== 1) throw new ImportError(`expected exactly one lessons/<slug>.js in the export, found ${lessons.length}`);
  const slug = lessons[0].slice('lessons/'.length, -'.js'.length);
  if (!SLUG_RE.test(slug)) throw new ImportError(`"${slug}" is not a valid topic slug`);
  const want = exportEntries(slug);
  const unexpected = [...raw.keys()].filter(name => !want.includes(name));
  const missing = want.filter(name => !raw.has(name));
  if (unexpected.length || missing.length) {
    throw new ImportError(`not a module export for "${slug}"${missing.length ? `; missing: ${missing.join(', ')}` : ''}${unexpected.length ? `; unexpected: ${unexpected.join(', ')}` : ''}`);
  }
  const files = new Map([...raw].map(([name, buf]) => [name, buf.toString('utf8')]));
  return { slug, files };
}

/** A snippet's payload: the file minus its leading comment lines (// … or <!-- … -->). */
export function snippetPayload(text) {
  const lines = text.split('\n');
  let i = 0;
  while (i < lines.length && /^\s*(\/\/|<!--)/.test(lines[i])) i += 1;
  const payload = lines.slice(i).join('\n').replace(/\s+$/, '');
  if (!payload) throw new ImportError('a snippet has no content after its comment lines');
  return payload;
}

/* ---------- the repo ---------- */

const jsSingle = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

function topicSlugs(app) {
  const block = /const topics = \[([\s\S]*?)\n\];/.exec(app);
  if (!block) throw new ImportError('could not find `const topics = [...]` in app.js');
  return [...block[1].matchAll(/slug:\s*'([^']+)'/g)].map(match => match[1]);
}

function infographicSlugs(source) {
  const sandbox = { window: {} };
  vm.runInNewContext(source, sandbox);
  return Object.keys(sandbox.window.infographicData || {});
}

/** Every reason `slug` cannot be imported into `root` (empty = free). */
export function collisions(root, slug) {
  const problems = [];
  const app = readFileSync(join(root, 'app.js'), 'utf8');
  if (topicSlugs(app).includes(slug)) problems.push(`app.js already has a topic "${slug}"`);
  for (const rel of [`lessons/${slug}.js`, `reports/${slug}.md`]) if (existsSync(join(root, rel))) problems.push(`${rel} already exists`);
  const notes = join(root, 'research_notes');
  if (existsSync(notes)) {
    for (const dir of readdirSync(notes, { withFileTypes: true }).filter(d => d.isDirectory())) {
      if (existsSync(join(notes, dir.name, `${slug}.md`))) problems.push(`research_notes/${dir.name}/${slug}.md already exists`);
    }
  }
  if (readFileSync(join(root, 'index.html'), 'utf8').includes(`src="lessons/${slug}.js"`)) problems.push(`index.html already loads lessons/${slug}.js`);
  if (infographicSlugs(readFileSync(join(root, 'infographic-data.js'), 'utf8')).includes(slug)) problems.push(`infographic-data.js already has an entry "${slug}"`);
  return problems;
}

/** app.js with `line` appended as the last entry of `const topics = [`. */
export function insertTopic(app, line) {
  const start = app.indexOf('const topics = [');
  const end = start < 0 ? -1 : app.indexOf('\n];', start);
  if (end < 0) throw new ImportError('could not find the end of `const topics = [...]` in app.js');
  return `${app.slice(0, end)}\n${line}${app.slice(end)}`;
}

/** index.html with `tag` on the line after the last lessons/*.js script tag. */
export function insertScript(html, tag) {
  const re = /^[ \t]*<script src="lessons\/[^"]+"[^>]*><\/script>[ \t]*$/gm;
  let last = null;
  for (const match of html.matchAll(re)) last = match;
  if (!last) throw new ImportError('index.html has no lessons/*.js script tag to insert after');
  const at = last.index + last[0].length;
  return `${html.slice(0, at)}\n${tag}${html.slice(at)}`;
}

/** infographic-data.js with `entry` as the last entry of `window.infographicData = {`. */
export function insertInfographic(source, entry) {
  const end = source.lastIndexOf('\n};');
  if (!source.includes('window.infographicData = {') || end < 0) throw new ImportError('could not find `window.infographicData = { ... };` in infographic-data.js');
  return `${source.slice(0, end)}\n${entry}${source.slice(end)}`;
}

/** The app.js line with the category/collection markers replaced where given. */
export function topicLine(snippet, { category, collections = [] } = {}) {
  let line = snippetPayload(snippet);
  if (category) line = line.replace(`'${TODO_CATEGORY}'`, jsSingle(category));
  if (collections.length) line = line.replace(`['${TODO_COLLECTION}']`, `[${collections.map(jsSingle).join(', ')}]`);
  return line;
}

/**
 * Applies `exp` (readExport's result) to `root`. Throws ImportError, writing nothing, on any collision.
 * Returns { slug, written: string[], todos: string[] }.
 */
export function applyExport(root, exp, { category, collections = [] } = {}) {
  const { slug, files } = exp;
  const problems = collisions(root, slug);
  if (problems.length) throw new ImportError(`refusing to import "${slug}": ${problems.join('; ')}`);
  // Build every shared-file edit first, so a malformed repo file refuses before anything is written.
  const line = topicLine(files.get('snippets/app.js.txt'), { category, collections });
  if (!line.includes(`slug: '${slug}'`)) throw new ImportError(`snippets/app.js.txt does not describe "${slug}"`);
  const tag = snippetPayload(files.get('snippets/index.html.txt'));
  if (tag.trim() !== `<script src="lessons/${slug}.js" defer></script>`) throw new ImportError('snippets/index.html.txt is not the lesson script tag');
  const entry = snippetPayload(files.get('snippets/infographic-data.js.txt'));
  const edits = {
    'app.js': insertTopic(readFileSync(join(root, 'app.js'), 'utf8'), line),
    'index.html': insertScript(readFileSync(join(root, 'index.html'), 'utf8'), tag),
    'infographic-data.js': insertInfographic(readFileSync(join(root, 'infographic-data.js'), 'utf8'), entry),
  };
  if (!infographicSlugs(edits['infographic-data.js']).includes(slug)) throw new ImportError('the infographic snippet did not add an entry for the slug');
  const written = [];
  for (const rel of [`lessons/${slug}.js`, `reports/${slug}.md`, `research_notes/modules/${slug}.md`]) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), files.get(rel), { flag: 'wx' }); // wx: never overwrite
    written.push(rel);
  }
  for (const [rel, content] of Object.entries(edits)) {
    writeFileSync(join(root, rel), content);
    written.push(rel);
  }
  const todos = [];
  if (line.includes(TODO_CATEGORY) || line.includes(TODO_COLLECTION)) todos.push(`app.js: set the category/collections of "${slug}" (replace ${TODO_CATEGORY} / ${TODO_COLLECTION}), or re-run with --category/--collection on a clean tree`);
  if (/related:\s*\[\]/.test(line)) todos.push(`app.js: fill related: [] for "${slug}" with 2-4 existing topic slugs`);
  todos.push(`infographic-data.js: review the derived entry for "${slug}"; optionally generate assets/infographics/${slug}-1.jpg from its prompt`);
  todos.push(`narration: not baked for "${slug}" (optional; see tests/validate-narration.mjs)`);
  return { slug, written, todos };
}

/** Runs tests/validate-lessons.mjs of `root` (its own copy, against its own files). */
export function runValidator(root) {
  const r = spawnSync(process.execPath, [join(root, 'tests', 'validate-lessons.mjs')], { cwd: root, encoding: 'utf8' });
  return { ok: r.status === 0, status: r.status, output: `${r.stdout || ''}${r.stderr || ''}` };
}

/* ---------- CLI ---------- */

function parseArgs(argv) {
  const opts = { repo: HERE_ROOT, collections: [], source: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new ImportError(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--repo') opts.repo = resolve(next());
    else if (a === '--category') opts.category = next();
    else if (a === '--collection') opts.collections.push(next());
    else if (a.startsWith('--')) throw new ImportError(`unknown option ${a}`);
    else if (opts.source) throw new ImportError('give exactly one export (zip or directory)');
    else opts.source = a;
  }
  if (!opts.source) throw new ImportError('usage: node tools/import-module.mjs <export.zip|dir> [--repo <root>] [--category <C>] [--collection <C>]...');
  return opts;
}

export function main(argv = process.argv.slice(2), log = console.log) {
  let result;
  let opts;
  try {
    opts = parseArgs(argv);
    for (const f of ['app.js', 'index.html', 'infographic-data.js', 'tests/validate-lessons.mjs']) {
      if (!existsSync(join(opts.repo, f))) throw new ImportError(`${opts.repo} is not a Tangent checkout (no ${f})`);
    }
    result = applyExport(opts.repo, readExport(opts.source), opts);
  } catch (error) {
    if (!(error instanceof ImportError)) throw error;
    log(`REFUSED ${error.message}`);
    return 2;
  }
  log(`imported "${result.slug}" into ${opts.repo}:`);
  for (const rel of result.written) log(`  wrote ${rel}`);
  const v = runValidator(opts.repo);
  log(`\n== node tests/validate-lessons.mjs (exit ${v.status})`);
  log(v.output.trimEnd());
  log(`\nTODO:`);
  for (const todo of result.todos) log(`  - ${todo}`);
  log(v.ok ? '\nOK: the topic validates. Review the diff, then open a PR.' : '\nFAIL: the validator found problems (above); the files are written so you can fix them.');
  return v.ok ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) process.exitCode = main();
