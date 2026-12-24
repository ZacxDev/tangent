#!/usr/bin/env node
// Build-time narration pipeline: lessons -> baked voice D clips -> QA -> word timings -> Opus -> manifest.
// The app never runs any of this; it only reads narration/manifest.json and narration/out/.
//
//   node narration/pipeline.mjs plan     [--only a,b]          lines, spoken text, keys; what is stale
//   node narration/pipeline.mjs run      [--only a,b] [--retries 2] [--dry-run]
//        bake every stale line (the bake runner's ad/bake.mjs on a GPU node), whisper-QA every clip,
//        re-bake failures with the next seed up to --retries times, then align + encode + manifest.
//   node narration/pipeline.mjs finalize [--only a,b]          align + encode + manifest from the work dir
//   node narration/pipeline.mjs recover --raw <dir> [--seed n] [--only a,b]
//        finish a bake whose post-processing stopped at a refused clip (bake.mjs prints the raw dir)
//
// Env: RH_NARRATION_WORK (default /tmp/rh-narration-work) — WAVs, ASR json, bake logs (not committed).
//      RH_BAKE_RUNNER_DIR (required for run/recover) — the external Qwen3-TTS bake runner: a directory
//        holding ad/bake.mjs (see narration/lib/bake-config.mjs for the contract). Not part of this repo.
//      RH_BAKE_KUBECONFIG + RH_BAKE_NODE (required for run) — the cluster and the GPU node the bake pod is
//        pinned to. No defaults: plan/finalize and the shipped audio need none of these.
//
// Content-hash keyed end to end: a line is up to date when narration/manifest.json holds an entry whose
// clipKey equals clipKey(voice@entry.seed, spokenText(current on-page text)) and whose files exist. Only
// the other lines are baked, so editing one word re-bakes one clip.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { narrationLines, ROOT } from './lib/lines.mjs';
import { spokenText, tokenize } from './lib/speak.mjs';
import { clipKey, loadVoice, VOICE_FILE } from './lib/clipkey.mjs';
import { align, onlySubstitutions, score, verdict } from './lib/align.mjs';
import { bakeRunner, bakeTarget } from './lib/bake-config.mjs';

const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = (name, dflt) => { const i = argv.indexOf(name); return i > -1 ? argv[i + 1] : dflt; };
const only = opt('--only') ? opt('--only').split(',') : null;
const RETRIES = Number(opt('--retries', '2'));
const DRY = argv.includes('--dry-run');
const WORK = process.env.RH_NARRATION_WORK || '/tmp/rh-narration-work';
const MANIFEST = join(ROOT, 'narration', 'manifest.json');
const OUT = join(ROOT, 'narration', 'out');
const QA_REPORT = join(ROOT, 'narration', 'qa-report.json');
const CLIPS = join(WORK, 'clips');
const ASR = join(WORK, 'asr');
const ASR_PROMPTED = join(WORK, 'asr-prompted');
export const OPUS_KBPS = 28;
export const MIN_CLIP_BYTES = 1000; // as the bake runner: a smaller file is a header or a placeholder, not a clip
// Words per bake.mjs run (= per GPU pod): the bake runner caps one `kubectl exec` at 45 min (2700 s), and an
// exec that times out copies NOTHING back. Measured on the pilot (RTX 5080, shared with live STT): 0.605 and
// 0.654 s of synthesis per word, plus ~150 s of pip install + model download/load per pod. 3000 words is
// <= ~2110 s, ~78% of the cap. MEASURED in the full bake (2026-12-13, GPU shared with live STT): pod 1 0.658 s/word
// (2118 s wall), pod 2 0.706 s/word (2278 s wall, 84% of the cap) — contention moves it, so back to 2600 words:
// <= ~2250 s even at 0.8 s/word. A timed-out exec loses its whole chunk.
const WORDS_PER_BAKE = 2600;

const voice = loadVoice();
const seedOf = attempt => voice.design.seed + attempt;
const readJSON = (f, d) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : d);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const words = t => t.split(/\s+/).filter(Boolean).length;

function lines() {
  return narrationLines({ only }).map(l => ({ ...l, spoken: spokenText(l.text), words: words(l.text) }));
}

function upToDate(line, manifest) {
  const e = manifest.clips?.[line.id];
  return Boolean(e && e.clipKey === clipKey(voice, line.spoken, e.seed) && existsSync(join(ROOT, e.audio)) && existsSync(join(ROOT, e.timing)));
}

/** A seed within the retry budget that has not been tried yet (no clip, not refused by post-processing). */
function untriedSeed(line) {
  const refused = new Set(readJSON(join(WORK, 'refused.json'), []));
  for (let a = 0; a <= RETRIES; a++) {
    const key = clipKey(voice, line.spoken, seedOf(a));
    if (!existsSync(wavFor(key)) && !refused.has(key)) return true;
  }
  return false;
}

/**
 * What `run` still has to do for a line. RESUMABLE: an up-to-date clip that passed QA is done; one shipped
 * with a FAILING verdict (a batch run with --retries 0, or a crash before its re-bakes) is picked up again
 * while its retry budget has an untried seed. Everything already baked/transcribed is a cache hit.
 */
function needsWork(line, manifest) {
  if (!upToDate(line, manifest)) return true;
  return manifest.clips[line.id].qa?.pass === false && untriedSeed(line);
}

/** A copy of voice D with another clone seed (same reference clip, same everything else). */
function seedVoice(seed) {
  const dir = join(WORK, 'voices');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `narrator-d.seed-${seed}.json`);
  const def = JSON.parse(readFileSync(VOICE_FILE, 'utf8'));
  def.design.seed = seed;
  def.refClip.path = join(dirname(VOICE_FILE), def.refClip.path);
  def.note = `${def.note} [rabbit-hole-explorer re-bake variant: clone seed ${seed}; the reference clip was designed with seed 1234]`;
  writeFileSync(file, JSON.stringify(def, null, 1));
  return file;
}

function chunks(list) {
  const out = [];
  let cur = [], n = 0;
  for (const l of list) {
    if (cur.length && n + l.words > WORDS_PER_BAKE) { out.push(cur); cur = []; n = 0; }
    cur.push(l); n += l.words;
  }
  if (cur.length) out.push(cur);
  return out;
}

function nixChannel() {
  if (process.env.NIX_CHANNEL) return process.env.NIX_CHANNEL;
  const m = /(?:^|:)nixpkgs=([^:]+)/.exec(process.env.NIX_PATH || '');
  if (!m) throw new Error('set NIX_CHANNEL (no nixpkgs= in NIX_PATH) — bake.mjs resolves its ffmpeg from it');
  return m[1];
}

function nsGone(kc, ns) {
  for (let i = 0; i < 120; i++) {
    if (spawnSync('kubectl', ['--kubeconfig', kc, 'get', 'ns', ns], { stdio: 'ignore' }).status !== 0) return;
    execFileSync('sleep', ['5']);
  }
  throw new Error(`namespace ${ns} still present after 10 min`);
}

/** Bake `list` at `seed` with the bake runner's unmodified bake.mjs, one GPU pod per chunk. Returns stats. */
function bake(list, seed, attempt) {
  const { kc, node } = bakeTarget(process.env);
  const runner = bakeRunner(process.env);
  const vfile = seedVoice(seed);
  const stats = [];
  chunks(list).forEach((chunk, ci) => {
    const spec = join(WORK, 'specs', `attempt-${attempt}-chunk-${ci}.json`);
    mkdirSync(dirname(spec), { recursive: true });
    writeFileSync(spec, JSON.stringify({ note: 'rabbit-hole-explorer narration (scratch spec, generated by narration/pipeline.mjs)', ad: { voiceover: {
      provider: 'qwen3-designed', voice: vfile, requireApproval: false,
      lines: chunk.map((l, i) => ({ anchor: 'intro', offsetSec: i, text: l.spoken })),
    } } }, null, 1));
    const ns = `tour-bake-rh-narr-${attempt}-${ci}-${process.pid}`;
    const logFile = join(WORK, 'logs', `${ns}.log`);
    mkdirSync(dirname(logFile), { recursive: true });
    log(`bake attempt ${attempt} (seed ${seed}) chunk ${ci + 1}: ${chunk.length} lines, ${chunk.reduce((s, l) => s + l.words, 0)} words -> ${ns}`);
    if (DRY) return;
    const env = { ...process.env, BAKE_CPU_REQUEST: '300m', NIX_CHANNEL: nixChannel() };
    delete env.LD_LIBRARY_PATH;
    const t0 = Date.now();
    const r = spawnSync('node', [runner.script, '--clips', CLIPS, '--spec', spec, '--target', 'kube', '--kubeconfig', kc, '--node', node, '--namespace', ns],
      { cwd: runner.dir, env, encoding: 'utf8', maxBuffer: 1 << 28 });
    writeFileSync(logFile, `${r.stdout}\n--- stderr ---\n${r.stderr}`);
    const wallS = (Date.now() - t0) / 1000;
    const synth = [...r.stdout.matchAll(/"synth_s": ([\d.]+), "audio_s": ([\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
    stats.push({ attempt, seed, chunk: ci, ns, lines: chunk.length, words: chunk.reduce((s, l) => s + l.words, 0), wallS, synthS: synth.reduce((s, x) => s + x[0], 0), rawAudioS: synth.reduce((s, x) => s + x[1], 0), exit: r.status });
    log(`  exit ${r.status}, wall ${wallS.toFixed(0)} s, synth ${stats.at(-1).synthS.toFixed(0)} s for ${stats.at(-1).rawAudioS.toFixed(0)} s audio`);
    // Recorded per pod, at once: a later crash must not lose the GPU accounting of the pods before it.
    writeFileSync(join(WORK, 'bake-stats.json'), JSON.stringify([...readJSON(join(WORK, 'bake-stats.json'), []), stats.at(-1)], null, 1));
    nsGone(kc, ns);
    if (r.status !== 0) {
      // The runner's finishClips stops at the FIRST clip whose post-processed loudness is off target (it
      // refuses, rightly), leaving the rest of the chunk's raw model output unprocessed. That raw output
      // is still on disk: finish it clip by clip with the runner's OWN finishClips (same recipe), and let a
      // refused clip fall through to the next seed like a QA failure.
      const raw = /raw model output \(before post-processing\): (\S+)/.exec(r.stdout)?.[1];
      if (!raw || !/— refusing/.test(r.stderr)) throw new Error(`bake.mjs failed (see ${logFile}): ${r.stderr.slice(-800)}`);
      stats.at(-1).refused = recoverPostProcess(chunk, seed, raw);
    }
    const refused = new Set(stats.at(-1).refused || []);
    for (const l of chunk) {
      const key = clipKey(voice, l.spoken, seed);
      if (!refused.has(key) && !existsSync(wavFor(key))) throw new Error(`no clip at ${wavFor(key)} after the bake: narration/lib/clipkey.mjs disagrees with the runner's clipKey (or bake.mjs skipped the line)`);
    }
  });
  return stats;
}

const wavFor = key => join(CLIPS, `${key}.wav`);

/** Post-process each not-yet-finished raw clip of `chunk` alone with the runner's finishClips; returns the refused keys. */
function recoverPostProcess(chunk, seed, rawOut) {
  const runner = bakeRunner(process.env);
  const ffmpeg = join(execFileSync('nix', ['build', '--no-link', '--print-out-paths', `path:${nixChannel()}#ffmpeg-headless.bin`], { encoding: 'utf8' }).trim().split('\n')[0], 'bin', 'ffmpeg');
  const ffmpegVersion = execFileSync(ffmpeg, ['-version'], { encoding: 'utf8' }).split('\n')[0];
  const refused = [];
  const script = `import { finishClips } from ${JSON.stringify(runner.script)};
    const [n, rawOut, clipsDir, loudness, ffmpeg, ffmpegVersion] = JSON.parse(process.argv[1]);
    finishClips({ need: [n], rawOut, clipsDir, who: 'qwen3-designed/narrator-d', loudness, ffmpeg, ffmpegVersion });`;
  const rawFiles = new Set(readdirSync(rawOut, { recursive: true }).map(f => String(f).split('/').pop()));
  for (const l of chunk) {
    const key = clipKey(voice, l.spoken, seed);
    if (existsSync(wavFor(key))) continue;
    if (!rawFiles.has(`${key}.wav`)) throw new Error(`raw output ${rawOut} has no ${key}.wav: narration/lib/clipkey.mjs disagrees with the runner's clipKey`);
    const r = spawnSync('node', ['--input-type=module', '-e', script, JSON.stringify([{ key, text: l.spoken, synthText: l.spoken }, rawOut, CLIPS, voice.loudness, ffmpeg, ffmpegVersion])], { encoding: 'utf8', cwd: runner.dir });
    if (r.status !== 0) { refused.push(key); log(`  post-processing refused ${l.id} (${key.slice(0, 12)}): ${(r.stderr.match(/Error: (.*)/) || [])[1] || r.stderr.slice(-200)}`); }
  }
  log(`  recovered the chunk's raw output: ${chunk.length - refused.length} of ${chunk.length} clips finished, ${refused.length} refused (next seed)`);
  const file = join(WORK, 'refused.json');
  writeFileSync(file, JSON.stringify([...new Set([...readJSON(file, []), ...refused])], null, 1));
  return refused;
}

function whisper(jobs, outDir, label) {
  if (!jobs.length) return;
  const jobsFile = join(WORK, `asr-jobs-${label}.json`);
  writeFileSync(jobsFile, JSON.stringify(jobs));
  const t0 = Date.now();
  execFileSync('nix-shell', ['-p', 'python3.withPackages(p:[p.faster-whisper])', 'ffmpeg', '--run',
    `python3 ${join(ROOT, 'narration', 'whisper_words.py')} ${jobsFile} ${outDir}`], { stdio: 'inherit' });
  log(`whisper (${label}): ${jobs.length} clips in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

/** Whisper every clip of `list` at `seed` (cached per key), then a prompted second opinion where only substitutions failed. */
function transcribe(list, seed) {
  // A line with no clip at this seed was refused by post-processing; it goes on to the next seed.
  const jobs = list.map(l => ({ key: clipKey(voice, l.spoken, seed), wav: wavFor(clipKey(voice, l.spoken, seed)), line: l })).filter(j => existsSync(j.wav));
  for (const j of jobs) {
    if (statSync(j.wav).size < MIN_CLIP_BYTES) throw new Error(`${j.wav}: ${statSync(j.wav).size} bytes is not a clip (under ${MIN_CLIP_BYTES})`);
  }
  whisper(jobs.map(({ key, wav }) => ({ key, wav })), ASR, `${seed}`);
  const second = jobs.filter(j => onlySubstitutions(score(j.line.text, asrOf(j.key))));
  // ASCII quotes in the prompt: with curly ones whisper's tokenizer emitted mojibake ("Ben†s").
  const ascii = t => t.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  whisper(second.map(({ key, wav, line }) => ({ key, wav, prompt: ascii(line.spoken) })), ASR_PROMPTED, `${seed}-prompted`);
}

function asrOf(key, dir = ASR) {
  const f = join(dir, `${key}.json`);
  return existsSync(f) ? readJSON(f).words : null;
}

/** Every attempt of a line that has a transcript, best first: passing, then highest rate, then earliest. */
function attemptsOf(line) {
  const out = [];
  for (let a = 0; a <= 10; a++) {
    const seed = seedOf(a), key = clipKey(voice, line.spoken, seed), asr = asrOf(key);
    if (!asr || !existsSync(wavFor(key))) continue;
    const prompted = asrOf(key, ASR_PROMPTED);
    const s = verdict(line.text, asr, prompted);
    // Timing from whichever transcript matched more of the line (the prompted one spells names right).
    const timingAsr = prompted && s.promptedRate > s.rate ? prompted : asr;
    out.push({ attempt: a, seed, key, asr: timingAsr, score: s, pass: s.pass });
  }
  return out.sort((x, y) => (y.pass - x.pass) || (y.score.rate - x.score.rate) || (x.attempt - y.attempt));
}

function wavDuration(file) {
  const buf = readFileSync(file);
  let at = 12, byteRate = 0;
  while (at + 8 <= buf.length) {
    const id = buf.toString('ascii', at, at + 4), size = buf.readUInt32LE(at + 4);
    if (id === 'fmt ') byteRate = buf.readUInt32LE(at + 16);
    if (id === 'data') return Math.min(size, buf.length - at - 8) / byteRate;
    at += 8 + size + (size & 1);
  }
  throw new Error(`${file}: no data chunk`);
}

function finalize(all) {
  const manifest = readJSON(MANIFEST, {});
  const clips = { ...(manifest.clips || {}) };
  const report = readJSON(QA_REPORT, { lines: {} });
  const slugs = new Set(manifest.topics || []);
  const failing = [];
  for (const line of all) {
    // A clip that passed is final; a failing one is re-judged, since a later seed may have passed since.
    if (upToDate(line, { clips }) && clips[line.id].qa?.pass !== false) continue;
    const [best, ...rest] = attemptsOf(line);
    if (!best) throw new Error(`${line.id}: no baked + transcribed clip — run \`pipeline.mjs run\` first`);
    const duration = wavDuration(wavFor(best.key));
    const timing = { text: line.text, spoken: line.spoken, words: align(line.text, best.asr, duration), duration: Math.round(duration * 1000) / 1000, clipKey: best.key, seed: best.seed };
    const base = join(OUT, line.slug, line.id);
    mkdirSync(dirname(base), { recursive: true });
    writeFileSync(`${base}.json`, JSON.stringify(timing));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wavFor(best.key), '-ac', '1', '-c:a', 'libopus', '-b:a', `${OPUS_KBPS}k`, '-application', 'voip', '-frame_duration', '20', '-map_metadata', '-1',
      // bitexact: no random Matroska UIDs, so re-encoding an unchanged clip yields the same bytes (no git churn).
      '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'webm', `${base}.webm`]);
    clips[line.id] = { audio: relative(ROOT, `${base}.webm`), timing: relative(ROOT, `${base}.json`), clipKey: best.key, seed: best.seed, duration: timing.duration, qa: { pass: best.pass, rate: Math.round(best.score.rate * 1000) / 1000 } };
    report.lines[line.id] = { pass: best.pass, rate: best.score.rate, by: best.score.by, attempts: [best, ...rest].map(a => ({ seed: a.seed, pass: a.pass, by: a.score.by, rate: Math.round(a.score.rate * 1000) / 1000, promptedRate: a.score.promptedRate == null ? undefined : Math.round(a.score.promptedRate * 1000) / 1000, dropped: a.score.dropped, repeated: a.score.repeated, diffs: a.score.diffs, promptedDiffs: a.score.promptedDiffs })), text: line.text };
    slugs.add(line.slug);
  }
  for (const [id, r] of Object.entries(report.lines)) if (!r.pass) failing.push(id);
  const sorted = Object.fromEntries(Object.keys(clips).sort().map(k => [k, clips[k]]));
  writeFileSync(MANIFEST, `${JSON.stringify({
    note: 'Narration clips (voice D, Qwen3-TTS) — generated by narration/pipeline.mjs; checked by tests/validate-narration.mjs. topics = the lessons whose every narration id must have an up-to-date clip.',
    voice: relative(ROOT, VOICE_FILE), format: `audio/webm; codecs=opus, ${OPUS_KBPS} kbps mono`,
    topics: [...slugs].sort(), clips: sorted,
  }, null, 1)}\n`);
  report.summary = { lines: Object.keys(report.lines).length, pass: Object.values(report.lines).filter(r => r.pass).length, failing, minRate: 0.97, rule: 'unprompted faster-whisper small: no dropped content word, no repeated word, and rate >= 0.97 of comparison words heard — where only substitutions fell short, a transcript prompted with the line may supply the rate' };
  writeFileSync(QA_REPORT, `${JSON.stringify(report, null, 1)}\n`);
  log(`finalized: manifest ${Object.keys(sorted).length} clips; QA ${report.summary.pass}/${report.summary.lines} pass; failing: ${failing.join(', ') || 'none'}`);
}

function plan() {
  const all = lines();
  const manifest = readJSON(MANIFEST, {});
  const stale = all.filter(l => needsWork(l, manifest));
  const w = all.reduce((s, l) => s + l.words, 0), sw = stale.reduce((s, l) => s + l.words, 0);
  log(`${all.length} lines, ${w} words; ${stale.length} lines (${sw} words) need a clip; ${chunks(stale).length} bake run(s) at <= ${WORDS_PER_BAKE} words`);
  for (const t of new Set(all.map(l => l.text))) if (!tokenize(t).length) throw new Error(`a narration line has no words: ${JSON.stringify(t)}`);
  return { all, stale };
}

if (cmd === 'plan') plan();
else if (cmd === 'run') {
  const { all, stale } = plan();
  let todo = stale;
  for (let attempt = 0; attempt <= RETRIES && todo.length; attempt++) {
    const seed = seedOf(attempt);
    // Seeded synthesis is deterministic: a clip post-processing refused at this seed is not re-baked at it.
    const refused = new Set(readJSON(join(WORK, 'refused.json'), []));
    const need = todo.filter(l => !existsSync(wavFor(clipKey(voice, l.spoken, seed))) && !refused.has(clipKey(voice, l.spoken, seed)));
    if (need.length) bake(need, seed, attempt);
    if (DRY) break;
    transcribe(todo, seed);
    todo = todo.filter(l => !attemptsOf(l).some(a => a.pass));
    log(`after attempt ${attempt} (seed ${seed}): ${todo.length} line(s) still failing QA`);
  }
  if (!DRY) finalize(all);
} else if (cmd === 'finalize') finalize(lines());
else if (cmd === 'recover') recoverPostProcess(plan().stale, Number(opt('--seed', String(voice.design.seed))), opt('--raw'));
else { console.error('usage: pipeline.mjs plan|run|finalize [--only a,b] [--retries n] [--dry-run]'); process.exit(2); }
