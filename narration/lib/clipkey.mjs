// The clip key, COPIED from the Qwen3-TTS bake runner's tts.mjs (`clipKey`, `respell`, qwen3-designed
// branch) so the validator can recompute it without the runner. It is sha256 over
// every synthesis input — models + revisions, reference clip sha256 + text, seed, language, loudness
// recipe, and the (respelled) text — so ANY change to the spoken text moves the key and the old clip
// reads as stale. The bake (narration/pipeline.mjs) proves this copy agrees with the runner's: bake.mjs
// writes each clip as <its own key>.wav and the pipeline refuses a line whose file is not at THIS key.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VOICE_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'voices', 'narrator-d.json');
export const sha256 = buf => createHash('sha256').update(buf).digest('hex');

export function loadVoice(file = VOICE_FILE) {
  const def = JSON.parse(readFileSync(file, 'utf8'));
  const ref = resolve(dirname(file), def.refClip.path);
  const got = sha256(readFileSync(ref));
  if (got !== def.refClip.sha256) throw new Error(`voice ${file}: reference clip sha256 ${got}, definition pins ${def.refClip.sha256}`);
  return def;
}

export function respell(text, respellings = {}) {
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Object.keys(respellings).sort((a, b) => b.length - a.length)
    .reduce((t, k) => t.replace(new RegExp(`\\b${esc(k)}\\b`, 'g'), respellings[k]), text);
}

/** The runner's clipKey for provider qwen3-designed, with the voice's seed overridden by `seed` (re-bakes). */
export function clipKey(voice, text, seed = voice.design.seed) {
  const m = voice.models;
  return sha256(JSON.stringify({
    provider: 'qwen3-designed',
    models: [m.design, m.designRevision, m.base, m.baseRevision, m.package ?? null],
    ref: voice.refClip.sha256,
    refText: voice.design.refText,
    seed,
    language: voice.cloneLanguage ?? voice.design?.language ?? null,
    loudness: voice.loudness,
    text: respell(text, voice.respellings),
  }));
}
