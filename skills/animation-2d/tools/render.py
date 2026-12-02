#!/usr/bin/env python3
"""render.py — render the composition to an MP4 with HyperFrames, then lay the clean voice (and an optional music bed) on it.
  python3 PLUGIN/tools/render.py [video_dir] [--music bed.mp3] [--out final.mp4]
HyperFrames' own audio comes out a few dB hot, so the sound is always rebuilt here: voice + bed ducked ~15 dB under it, loudness -14 LUFS."""
import argparse, glob, os, subprocess, sys
ap = argparse.ArgumentParser(); ap.add_argument("dir", nargs="?", default="video"); ap.add_argument("--music"); ap.add_argument("--out", default="final.mp4")
a = ap.parse_args(); d = os.path.abspath(a.dir)
raw = os.path.join(os.path.dirname(d), "raw_render.mp4")
r = subprocess.run(["npx", "--yes", "hyperframes@0.9.98", "render", ".", "-o", raw], cwd=d, env=dict(os.environ, HF_SEGMENTED_CAPTURE="true"))
if r.returncode or not os.path.exists(raw): sys.exit("render failed")
voice = (glob.glob(os.path.join(d, "voice.*")) or [None])[0]
ins = ["-i", raw, "-i", voice]; fc = "[1:a]aresample=48000,aformat=channel_layouts=stereo[v];"
if a.music:
    ins += ["-stream_loop", "-1", "-i", a.music]
    fc += "[2:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-33:TP=-9[m];[v]asplit[v1][k];[m][k]sidechaincompress=threshold=0.05:ratio=3:attack=20:release=400[md];[v1][md]amix=inputs=2:duration=first:normalize=0,"
else:
    fc += "[v]"
fc += "loudnorm=I=-14:TP=-1.5:LRA=11[o]"
out = os.path.join(os.path.dirname(d), a.out)
subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", fc, "-map", "0:v", "-map", "[o]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], check=True)
os.remove(raw); print(out)
