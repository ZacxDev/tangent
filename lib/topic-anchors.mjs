// The subject-heading -> topic crosswalk (claudedocs/book-mapping-design.md §4 step 2, §7 P2):
// lib/topic-anchors.json maps every built-in topic to the Library of Congress Subject Headings
// (LCSH) a book about it carries, or says explicitly that none fits and why.
//
// tools/export-study.mjs reads it through loadAnchors and copies each topic's entry into the study
// index as `anchors`; server/booklinks.go scores books against it. This module is the ONE place
// the file's rules live:
//   - every built-in topic (app.js `topics`) has exactly one entry: {lcsh: [...]} or {none: reason};
//   - a slug that is not a built-in topic is refused (a renamed topic must move its entry);
//   - an anchor is {id, label, role}: id an LCSH subject id (sh + 8-10 digits), label its preferred
//     label as id.loc.gov gives it, role core | related (a related one records why); no id twice.
// Anchors are listed explicitly: LCSH broader terms are never walked (design §8).
//
// Each anchor was checked against id.loc.gov; lib/topic-anchors.verification.json records the
// answer (checkVerification compares it offline; tools/check-anchors.mjs --online re-asks).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ANCHORS_FILE = 'lib/topic-anchors.json';
export const VERIFICATION_FILE = 'lib/topic-anchors.verification.json';
export const LCSH_ID = /^sh[0-9]{8,10}$/;
// An anchor's role: 'core' — a book under the heading is usually about the topic; 'related' — the
// heading is broader or narrower (it counts for less, cannot make a link strong alone, and is never
// searched; server/booklinks.go, bookdiscover.go). A related anchor records why, under a dated key
// naming who judged it ('muse_ember_2026-12-26': the cross-check's one-line reason).
export const ROLES = ['core', 'related'];
const REASON_KEY = /^[a-z_]+_\d{4}-\d{2}-\d{2}$/;

export function readAnchors(root) {
  return JSON.parse(readFileSync(join(root, ANCHORS_FILE), 'utf8'));
}

// validateAnchors returns the list of problems (empty = valid) for `data` against the built-in
// topic slugs.
export function validateAnchors(data, slugs) {
  const problems = [];
  if (!data || typeof data !== 'object' || data.schema !== 1 || !data.topics || typeof data.topics !== 'object' || Array.isArray(data.topics)) {
    return ['not a schema 1 crosswalk ({schema: 1, topics: {slug: entry}})'];
  }
  const known = new Set(slugs);
  for (const slug of Object.keys(data.topics)) {
    if (!known.has(slug)) problems.push(`${slug}: not a built-in topic`);
  }
  for (const slug of slugs) {
    const e = data.topics[slug];
    if (!e || typeof e !== 'object' || Array.isArray(e)) {
      problems.push(`${slug}: no entry (give lcsh anchors or none with a reason)`);
      continue;
    }
    const extra = Object.keys(e).filter(k => k !== 'lcsh' && k !== 'none' && k !== 'note');
    if (extra.length) problems.push(`${slug}: unknown field(s) ${extra.join(', ')}`);
    const hasNone = typeof e.none === 'string' && e.none.trim().length > 0;
    const hasLCSH = Array.isArray(e.lcsh) && e.lcsh.length > 0;
    if (hasNone === hasLCSH) {
      problems.push(`${slug}: give exactly one of a non-empty lcsh list or none with a reason`);
      continue;
    }
    if ('none' in e && !hasNone) problems.push(`${slug}: none needs a reason`);
    if ('lcsh' in e && !hasLCSH && !hasNone) problems.push(`${slug}: lcsh is empty`);
    const seen = new Set();
    for (const a of e.lcsh || []) {
      if (!a || typeof a !== 'object' || !LCSH_ID.test(a.id ?? '')) {
        problems.push(`${slug}: ${JSON.stringify(a?.id ?? a)} is not an LCSH subject id`);
        continue;
      }
      if (typeof a.label !== 'string' || !a.label.trim() || a.label.length > 200) problems.push(`${slug}: ${a.id} has no usable label`);
      if (!ROLES.includes(a.role)) problems.push(`${slug}: ${a.id} needs a role (core or related)`);
      const reasons = Object.keys(a).filter(k => REASON_KEY.test(k));
      if (a.role === 'related' && !reasons.some(k => typeof a[k] === 'string' && a[k].trim())) problems.push(`${slug}: ${a.id} is related but records no reason (${'muse_ember_<date>'})`);
      if (Object.keys(a).some(k => k !== 'id' && k !== 'label' && k !== 'role' && !REASON_KEY.test(k))) problems.push(`${slug}: ${a.id} has fields other than id, label, role and a dated reason`);
      if (seen.has(a.id)) problems.push(`${slug}: ${a.id} listed twice`);
      seen.add(a.id);
    }
  }
  return problems;
}

// loadAnchors reads and validates the crosswalk; throws listing every problem.
export function loadAnchors(root, slugs) {
  const data = readAnchors(root);
  const problems = validateAnchors(data, slugs);
  if (problems.length) throw new Error(`${ANCHORS_FILE}: ${problems.join('; ')}`);
  return data.topics;
}

// The entry as the study index carries it: {lcsh: [{id, label}]} or {none: reason} (no notes).
export function indexEntry(entry) {
  return entry.lcsh?.length ? { lcsh: entry.lcsh.map(({ id, label, role }) => ({ id, label, role })) } : { none: entry.none };
}

// checkVerification compares every anchor with its recorded id.loc.gov answer: a label lookup
// that answered 302 to THIS id, whose preferred label (X-PrefLabel) is THIS label. (The lookup may
// have been made with a variant label: id.loc.gov redirects those to the preferred heading.)
// Returns problems (empty = ok).
export function checkVerification(data, verification) {
  const problems = [];
  const byId = new Map();
  for (const r of verification?.lookups || []) {
    const id = (r?.uri || '').split('/').at(-1);
    if (r?.status === 302 && LCSH_ID.test(id)) byId.set(id, r);
  }
  for (const [slug, e] of Object.entries(data.topics || {})) {
    for (const a of e.lcsh || []) {
      const r = byId.get(a.id);
      if (!r) { problems.push(`${slug}: ${a.id} "${a.label}" has no recorded id.loc.gov lookup resolving to it`); continue; }
      if (r.preflabel !== a.label) problems.push(`${slug}: ${a.id} is "${r.preflabel}" on id.loc.gov, not "${a.label}"`);
    }
  }
  return problems;
}
