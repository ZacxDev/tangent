// Every narration line of the app, with the EXACT text the page shows for it.
//
// The ids and their source fields come from tests/validate-lessons.mjs `narrationBlocks` (one rule,
// one place: the validator already owns the id scheme documented in lesson-data.js). The on-page
// text is produced by running the ENGINE's own `plainEmphasis` (lesson-engine.js, with app.js's own
// `escapeHTML`) and taking the textContent of its HTML — so narrated text == on-page text by
// construction, not by a re-implementation of the marker stripping. The e2e suite additionally
// asserts it against the real DOM.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadLessons, narrationBlocks } from '../../tests/validate-lessons.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function enginePlainEmphasis() {
  const app = readFileSync(join(ROOT, 'app.js'), 'utf8');
  const escape = /function escapeHTML\(value\) \{[\s\S]*?\n\}/.exec(app);
  if (!escape) throw new Error('could not find function escapeHTML in app.js');
  const context = vm.createContext({ window: {}, document: undefined });
  vm.runInContext(`${escape[0]}\n${readFileSync(join(ROOT, 'lesson-engine.js'), 'utf8')}\n;this.__plain = plainEmphasis;`, context, { filename: 'lesson-engine.js' });
  return context.__plain;
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
/** textContent of the small HTML plainEmphasis emits: its own tags (<strong>, <em>, and the glossary
 *  term <button>, whose content is only the term's display text) + the five escapes. plainEmphasis
 *  escapes the authored text before adding tags, so every '<' in its output starts one of its tags. */
export function htmlText(html) {
  return html.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, m => ENTITIES[m]);
}

/** [{ id, slug, text }] in lesson-file order (sorted slugs), text = the on-page textContent. */
export function narrationLines({ only = null } = {}) {
  const files = readdirSync(join(ROOT, 'lessons')).filter(f => f.endsWith('.js')).sort()
    .filter(f => !only || only.includes(f.replace(/\.js$/, '')));
  const data = loadLessons(files);
  const plain = enginePlainEmphasis();
  const out = [];
  for (const [slug, lesson] of Object.entries(data)) {
    for (const [id, authored] of narrationBlocks(slug, lesson)) {
      if (typeof authored !== 'string' || !authored.trim()) continue;
      out.push({ id, slug, text: htmlText(plain(authored)) });
    }
  }
  return out;
}
