#!/usr/bin/env python3
"""Word timestamps for baked narration clips (adapted from the bake runner's word-timing script).

    whisper_words.py <jobs.json> <out-dir>

jobs.json = [{"key": "<clip key>", "wav": "<path>", "prompt"?: "<line text>"}]. Writes <out-dir>/<key>.json =
{"model", "words": [{"w", "start", "end", "p"}]} for every job whose output does not exist yet.
A job with a "prompt" is decoded with it as the initial prompt (the SECOND-OPINION pass, see below).

faster-whisper "small" on the CPU (int8), as the runner. 🔴 NO initial prompt: this transcript is the QA
verdict on what the voice actually SAID, and a prompt with the expected line biases the decoder towards
hearing it (the runner prompts because it only wants timing). The same pass supplies the timing; the words
SHOWN are always the page's own (narration/lib/align.mjs). A prompted second opinion is run only for clips
whose unprompted transcript differs from the line by SUBSTITUTIONS alone (homophones and spellings:
"cell"/"sell", "licence"/"license", a name); align.mjs never lets it clear a dropped or repeated word.

Run (NixOS): nix-shell -p 'python3.withPackages(p:[p.faster-whisper])' ffmpeg --run 'python3 narration/whisper_words.py …'
"""
import json
import os
import subprocess
import sys
import time

import numpy as np
from faster_whisper import WhisperModel

MODEL = "small"


def main(jobs_file, out_dir):
    jobs = [j for j in json.load(open(jobs_file)) if not os.path.exists(os.path.join(out_dir, j["key"] + ".json"))]
    os.makedirs(out_dir, exist_ok=True)
    if not jobs:
        print("whisper: nothing to do", flush=True)
        return 0
    model = WhisperModel(MODEL, device="cpu", compute_type="int8")
    t0 = time.time()
    audio_s = 0.0
    for i, job in enumerate(jobs):
        pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", job["wav"], "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                             check=True, capture_output=True).stdout
        audio = np.frombuffer(pcm, dtype=np.float32)
        audio_s += len(audio) / 16000
        segs, _ = model.transcribe(audio, language="en", word_timestamps=True, beam_size=5, vad_filter=False,
                                   condition_on_previous_text=False, initial_prompt=job.get("prompt"))
        words = [{"w": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3), "p": round(w.probability, 3)}
                 for s in segs for w in (s.words or [])]
        tmp = os.path.join(out_dir, job["key"] + ".json.tmp")
        json.dump({"model": f"faster-whisper {MODEL} int8 cpu, {'prompted' if job.get('prompt') else 'no prompt'}", "words": words}, open(tmp, "w"))
        os.replace(tmp, os.path.join(out_dir, job["key"] + ".json"))
        if (i + 1) % 25 == 0 or i + 1 == len(jobs):
            print(f"whisper: {i + 1}/{len(jobs)} clips, {audio_s:.0f} s audio in {time.time() - t0:.0f} s", flush=True)
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("usage: whisper_words.py <jobs.json> <out-dir>")
    sys.exit(main(*sys.argv[1:]))
