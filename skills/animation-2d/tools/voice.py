#!/usr/bin/env python3
"""voice.py — the narration of a Short with ElevenLabs, plus the time of every word (the shots and captions are cut on them).
Run it from the project folder:
  python3 voice.py <name> <script.txt> [--voice VOICE_ID] [--model MODEL] [--cap 0.35] [--tempo 1.0]
→ audio/takes/<name>.mp3 (as generated) · audio/takes/<name>.wav (pauses longer than --cap shortened, then sped up by --tempo,
  pitch kept) · audio/<name>.words.json  [{"w": word, "s": start, "e": end}] in seconds of the .wav
Key: ELEVENLABS_API_KEY from the environment, or a line ELEVENLABS_API_KEY=... in ./.env (never printed).
Default voice: Brian (a premade ElevenLabs voice every account has). Any voice id from your ElevenLabs library works."""
import argparse, base64, json, os, re, subprocess, sys, urllib.error, urllib.request, wave

ap = argparse.ArgumentParser()
ap.add_argument("name"); ap.add_argument("script")
ap.add_argument("--voice", default="nPczCjzI2devNBz1zQrb"); ap.add_argument("--model", default="eleven_multilingual_v2")
ap.add_argument("--cap", type=float, default=0.35, help="longest pause kept, seconds"); ap.add_argument("--tempo", type=float, default=1.0)
ap.add_argument("--lang", default="en")
a = ap.parse_args()


def key():
    k = os.environ.get("ELEVENLABS_API_KEY")
    if not k and os.path.exists(".env"):
        for line in open(".env", encoding="utf-8"):
            line = line.strip().removeprefix("export ")
            if line.startswith("ELEVENLABS_API_KEY="): k = line.split("=", 1)[1].strip().strip('"').strip("'")
    if not k: sys.exit("ELEVENLABS_API_KEY is not set (environment or ./.env)")
    return k


os.makedirs("audio/takes", exist_ok=True)
text = open(a.script, encoding="utf-8").read().strip()
mp3, wav = f"audio/takes/{a.name}.mp3", f"audio/takes/{a.name}.wav"
body = {"text": text, "model_id": a.model, "language_code": a.lang}
req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{a.voice}/with-timestamps?output_format=mp3_44100_128",
                             data=json.dumps(body).encode(), method="POST", headers={"xi-api-key": key(), "Content-Type": "application/json"})
try:
    with urllib.request.urlopen(req, timeout=600) as r: d = json.loads(r.read()); cost = r.headers.get("character-cost")
except urllib.error.HTTPError as e:
    sys.exit(f"ElevenLabs HTTP {e.code}: {e.read()[:500].decode('utf-8', 'replace')}")
open(mp3, "wb").write(base64.b64decode(d["audio_base64"]))
al = d.get("normalized_alignment") or d.get("alignment")
json.dump({"voice": a.voice, "model": a.model, "text": text, "alignment": al}, open(f"audio/takes/{a.name}.el.json", "w"), ensure_ascii=False)

# words from the character timings
words, cur = [], None
for c, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
    if c.isspace():
        if cur: words.append(cur); cur = None
        continue
    if cur is None: cur = {"w": "", "s": s, "e": e}
    cur["w"] += c; cur["e"] = e
if cur: words.append(cur)

# tighten: every pause longer than --cap is shortened to --cap (only silences are cut, never inside a word), then --tempo
raw = f"audio/takes/{a.name}_raw.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-ac", "1", "-ar", "44100", raw], check=True)
log = subprocess.run(["ffmpeg", "-v", "info", "-i", raw, "-af", "silencedetect=noise=-38dB:d=0.3", "-f", "null", "-"], capture_output=True, text=True).stderr
starts = [float(x) for x in re.findall(r"silence_start: ([0-9.]+)", log)]; ends = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", log)]
w = wave.open(raw); sr = w.getframerate(); n = w.getnframes(); pcm = w.readframes(n); w.close()
dur = n / sr
cuts = []
for s, e in zip(starts, ends):
    if s < 0.05 or e > dur - 0.05 or e - s <= a.cap: continue
    m = (s + e) / 2; cuts.append((m - (e - s - a.cap) / 2, m + (e - s - a.cap) / 2))
keep, t = [], 0.0
for c0, c1 in cuts: keep.append((t, c0)); t = c1
keep.append((t, dur))
out = b"".join(pcm[int(k0 * sr) * 2:int(k1 * sr) * 2] for k0, k1 in keep)
cut = f"audio/takes/{a.name}_cut.wav"
w = wave.open(cut, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(out); w.close()
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", cut, "-af", f"atempo={a.tempo}", wav], check=True)
for f in (raw, cut): os.remove(f)


def remap(t):
    gone = sum(min(c1, max(t, c0)) - c0 for c0, c1 in cuts if t > c0)
    return (t - gone) / a.tempo


for x in words: x["s"] = round(remap(x["s"]), 3); x["e"] = round(remap(x["e"]), 3)
json.dump(words, open(f"audio/{a.name}.words.json", "w"), ensure_ascii=False)
final = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav], capture_output=True, text=True).stdout)
print(json.dumps({"voice": wav, "seconds": round(final, 2), "words": len(words), "pauses_shortened": len(cuts), "credits": cost}))
