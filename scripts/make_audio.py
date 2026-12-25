"""Regenerate the placeholder voice clips in src/audio from the content file.

pip install piper-tts soundfile numpy   (and ffmpeg on PATH)
Voice: fr_FR-siwis-medium (.onnx and .onnx.json), from Piper or the sherpa-onnx "tts-models" release.
Usage: python scripts/make_audio.py <path-to-fr_FR-siwis-medium.onnx> [id ...]
Text inside [[ ]] is raw IPA.
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from piper import PiperVoice, SynthesisConfig

root = pathlib.Path(__file__).resolve().parent.parent
voice, only = PiperVoice.load(sys.argv[1]), set(sys.argv[2:])
unit = json.loads((root / "src/content/sounds-ou-u.json").read_text(encoding="utf-8"))

# id -> (text, length_scale); a larger length_scale is slower
clips = {f"son-{s['id']}": ({"ou": "[[ˈuː]].", "u": "[[ˈyː]]."}[s["id"]], 1.8) for s in unit["sounds"]}
clips |= {w["id"]: (f"{w['article']} {''.join(w['graphemes'])}.", 1.2) for w in unit["words"]}
clips |= {p["id"]: (p["fr"], 1.1) for p in unit["phrases"]}

for cid, (text, scale) in clips.items():
    if only and cid not in only:
        continue
    cfg = SynthesisConfig(length_scale=scale, noise_scale=0.3, noise_w_scale=0.3)
    x = np.concatenate([c.audio_float_array for c in voice.synthesize(text, syn_config=cfg)])
    rate = voice.config.sample_rate
    loud = np.flatnonzero(np.abs(x) > 0.02 * np.abs(x).max())
    pad = int(0.08 * rate)
    x = x[max(0, loud[0] - pad): loud[-1] + 2 * pad]
    x = np.concatenate([x * (0.85 / np.abs(x).max()), np.zeros(pad, np.float32)])
    with tempfile.TemporaryDirectory() as d:
        sf.write(f"{d}/a.wav", x, rate)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{d}/a.wav", "-ac", "1",
                        "-b:a", "48k", str(root / f"src/audio/{cid}.mp3")], check=True)
    print(f"{cid:15s} {len(x)/rate:.2f}s  {text}")
