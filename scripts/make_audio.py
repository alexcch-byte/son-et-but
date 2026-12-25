"""Regenerate the placeholder voice clips in src/audio from the content file.

pip install piper-tts soundfile numpy   (and ffmpeg on PATH)
Voice: fr_FR-siwis-medium (.onnx and .onnx.json), from Piper or the sherpa-onnx "tts-models" release.
Usage: python scripts/make_audio.py <path-to-fr_FR-siwis-medium.onnx> [id ...]
Without ids it makes only the clips that are missing. --ipa prints pronunciations instead.
With an English voice (en_US-ljspeech-medium) and --english it makes the translations in src/audio/en.
Text inside [[ ]] is raw IPA.
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from piper import PiperVoice, SynthesisConfig

root = pathlib.Path(__file__).resolve().parent.parent
voice, only = PiperVoice.load(sys.argv[1]), set(sys.argv[2:]) - {"--ipa", "--english"}
content = lambda name: json.loads((root / f"src/content/{name}.json").read_text(encoding="utf-8"))

# Sounds on their own, as IPA.
SOUNDS = {"ou": "ˈuː", "u": "ˈyː", "oi": "ˈwaː", "on": "ˈɔ̃ː", "an": "ˈɑ̃ː", "in": "ˈɛ̃ː", "ch": "ʃˈəː", "j": "ʒˈəː"}

# Clips the voice's own French rules get wrong. Run --ipa and read the list after adding words.
FIXES = {"gr-ou-est": "sˈyʁ, sˈu, dˈɑ̃, dəvˈɑ̃, dɛʁjˈɛʁ: se mˈo dˈiz ˈu",
         "gr-verbes-er": "ʒə ʒˈu, ty ʒˈu, il ʒˈu, nu ʒwˈɔ̃, vu ʒwˈe, il ʒˈu", "g-verbes-er-2": "ty ʒˈu o ɔkˈɛ",
         "g-verbes-er-6": "il ʒˈu o balˈɔ̃", "g-hier-demain-1": "jˈɛʁ, ʒe mɑ̃ʒˈe yn pidzˈa", "g-accord-10": "la pidzˈa ɛ bˈɔn",
         "p-corps-3": "me zjˈø sɔ̃ bʁˈœ̃", "a-ecole-2": "asje twˈa", "a-nature-2": "sɑ̃ la flˈœʁ",
         "d-nombres-1": "kɔ̃bjɛ̃ də ʁɔ̃dˈɛl atˈy", "pizza": "la pidzˈa", "basketball": "lə baskɛtbˈɔl", "baseball": "lə bɛzbˈɔl"}


def spoken(w):
    text = "".join(w["graphemes"])
    return text if not w["article"] else w["article"] + text if w["article"] == "l'" else f"{w['article']} {text}"


# id -> (text, length_scale); a larger length_scale is slower
clips = {f"son-{s['id']}": (f"[[{SOUNDS[s['id']]}]].", 1.8) for u in content("sounds") for s in u["sounds"]}
clips |= {w["id"]: (f"{spoken(w)}.", 1.2) for w in content("words")}
clips |= {f"theme-{t['id']}": (f"{t['fr']}.", 1.1) for t in content("themes")}
clips |= {p["id"]: (p["fr"], 1.1) for p in content("phrases")}
for lesson in content("lessons"):
    clips |= {x["id"]: (x["fr"], 1.15) for x in lesson["sentences"] + lesson["dialogue"]["lines"] + lesson["actions"]}
grammar = content("grammar")
clips |= {u["rule"]["id"]: (u["rule"]["fr"], 1.2) for u in grammar}
clips |= {x["id"]: ((x["before"] + x["answer"] + x["after"]).rstrip(".") + ".", 1.15) for u in grammar for x in u["items"]}
clips |= {cid: (f"[[{ipa}]].", clips[cid][1]) for cid, ipa in FIXES.items()}

out = root / "src/audio"
if "--english" in sys.argv:  # Load an English voice for this: it says each translation.
    out = out / "en"
    items = content("words") + [x for l in content("lessons") for x in l["sentences"] + l["dialogue"]["lines"] + l["actions"]]
    items += [x for u in grammar for x in [u["rule"], *u["items"]]]
    clips = {x["id"]: (x["en"] if x["en"][-1] in ".!?" else x["en"].split(" (")[0] + ".", 1.1) for x in items}
out.mkdir(exist_ok=True)

if "--ipa" in sys.argv:  # Print how each clip will be said, without making audio.
    for cid, (text, _) in clips.items():
        print(cid, "".join(sum(voice.phonemize(text), [])))
    sys.exit()

for cid, (text, scale) in clips.items():
    if cid not in only if only else (out / f"{cid}.mp3").exists():
        continue
    cfg = SynthesisConfig(length_scale=scale, noise_scale=0.3, noise_w_scale=0.3)
    x = np.concatenate([c.audio_float_array for c in voice.synthesize(text, syn_config=cfg)])
    rate = voice.config.sample_rate
    loud = np.flatnonzero(np.abs(x) > 0.02 * np.abs(x).max())
    if cid.startswith("son-"):  # The voice adds a murmur after a sound said alone: fade it out.
        level = np.convolve(np.abs(x), np.ones(600) / 600, "same")
        end = np.flatnonzero(level > 0.35 * level.max())[-1]
        fade = int(0.05 * rate)
        x = x[: end + fade] * np.concatenate([np.ones(end), np.linspace(1, 0, fade)])[: len(x)]
        loud = loud[loud < len(x)]
    pad = int(0.08 * rate)
    x = x[max(0, loud[0] - pad): loud[-1] + 2 * pad]
    x = np.concatenate([x * (0.85 / np.abs(x).max()), np.zeros(pad, np.float32)])
    with tempfile.TemporaryDirectory() as d:
        sf.write(f"{d}/a.wav", x, rate)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{d}/a.wav", "-ac", "1",
                        "-b:a", "32k" if out.name == "en" else "48k", str(out / f"{cid}.mp3")], check=True)
    print(f"{cid:15s} {len(x)/rate:.2f}s  {text}")
