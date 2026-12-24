// Where re-baking narration runs. Only `narration/pipeline.mjs run` / `recover` need this; the shipped
// audio (narration/out/ + manifest.json) plays and validates without any of it.
//
// The bake itself is an external Qwen3-TTS bake runner (not part of this repo): a directory holding
// `ad/bake.mjs`, which takes `--clips <dir> --spec <json> --target kube --kubeconfig <file> --node <name>
// --namespace <ns>`, runs the synthesis in a GPU pod pinned to that node and writes each clip as
// `<clipKey>.wav`, and exports `finishClips` (its loudness post-processing). Nothing has a default:
// a guessed cluster, node or path would bake on the wrong machine, or not at all.
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The cluster + GPU node to bake on: RH_BAKE_KUBECONFIG (an existing kubeconfig) and RH_BAKE_NODE. */
export function bakeTarget(env) {
  const kc = env.RH_BAKE_KUBECONFIG, node = env.RH_BAKE_NODE;
  if (!kc || !node) {
    const missing = [!kc && 'RH_BAKE_KUBECONFIG', !node && 'RH_BAKE_NODE'].filter(Boolean).join(' and ');
    throw new Error(`re-baking narration needs a GPU node: set RH_BAKE_KUBECONFIG (a kubeconfig) and RH_BAKE_NODE (the node to pin the bake pod to); missing: ${missing}. The shipped audio needs neither.`);
  }
  // An empty or wrong path must not fall through to kubectl's default (~/.kube/config): a different cluster.
  if (!existsSync(kc) || !statSync(kc).isFile()) throw new Error(`RH_BAKE_KUBECONFIG=${kc} is not an existing file`);
  return { kc, node };
}

/** The bake runner: RH_BAKE_RUNNER_DIR, a directory holding ad/bake.mjs. */
export function bakeRunner(env) {
  const dir = env.RH_BAKE_RUNNER_DIR;
  if (!dir) throw new Error('re-baking narration needs a Qwen3-TTS bake runner: set RH_BAKE_RUNNER_DIR to its directory (the one holding ad/bake.mjs). The shipped audio needs none.');
  const script = join(dir, 'ad', 'bake.mjs');
  if (!existsSync(script)) throw new Error(`RH_BAKE_RUNNER_DIR=${dir} has no ad/bake.mjs`);
  return { dir, script };
}
