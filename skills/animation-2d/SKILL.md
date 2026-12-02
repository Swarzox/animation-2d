---
name: animation-2d
description: Make a 2D animated story video (YouTube Short 1080×1920 or long-form 1920×1080) entirely in code, in a flat-vector explainer style with fully designed characters — real faces that blink and talk, outfits, normal proportions, gestures — on illustrated sets. Idea → script → ElevenLabs voice → scene plan timed on the narration → HyperFrames render. No image or video generator, no animation software. Use for history, biographies, true crime, psychology, science, business stories or any narrated explainer, when the person asks for the 2D animation style / 2D animation skill.
---

# 2D animation

Everything on screen is drawn by code: SVG characters and sets from the kit in `PLUGIN/kit/`, moved by one GSAP timeline, rendered
to MP4 by HyperFrames. You write a **scene plan** (`plan.json`); `build.py` turns it into the video page; `render.py` makes the MP4.

Needs: Python 3.10+, Node 18+, ffmpeg, an ElevenLabs API key (`ELEVENLABS_API_KEY` in the environment or in `./.env`) unless the
person brings their own voice file. `PLUGIN` below = the folder holding this SKILL.md. Work in one project folder per video.

## 1 · Idea and script
If the person has no script, use `PLUGIN/../../MASTER_PROMPT.md` (ideas, then a Short script and a long script). Only facts you are
sure of: every date, number and name must come from a source; say « about » or « estimated » when the source does. Save `script.txt`.
A Short = 40–55 s (about 120 words). Long-form = 8–10 min.

## 2 · Voice
They brought a voice file? Put it in `audio/` and get word times with any speech-to-text that outputs words (e.g. whisper
`--word_timestamps True`), saved as a list of `{"w","s","e"}`. Otherwise:
`python3 PLUGIN/tools/voice.py story script.txt` → `audio/takes/story.wav` + `audio/story.words.json` (word times, long pauses
trimmed). Default narrator voice = Brian; `--voice <id>` for another one.

## 3 · Scene plan (`plan.json`)
Read the words file first. Cut the narration into scenes of **2–4 s**, one new picture per sentence or idea (a Short has 12–20
scenes). A scene starts on a word: `"start": "@burst"` = the first « burst » after the previous scene started.

```json
{ "format": "short", "voice": "audio/takes/story.wav", "words": "audio/story.words.json", "out": "video",
  "prop_files": ["props/tank.js"],
  "scenes": [
    { "start": 0, "set": "street", "seed": 3,
      "frame": { "x": 960, "y": 600, "w": 940 },
      "move":  { "zoom": 1.08, "x": 0, "y": -20 },
      "labels": [ { "text": "JANUARY 15, 1919 · BOSTON", "style": "chip", "at": 0.3 } ],
      "cast": [ { "id": "ann", "x": 820, "scale": 1.5, "look": { "body": "female", "outfit": "dress", "hair": "bun", "hairColor": "auburn", "skin": "light" },
                  "start": { "facing": 0.3 } } ],
      "props": [ { "use": "tank", "args": { "x": 1250, "burst_at": "@burst" } } ],
      "shake": [ ["@burst", 0.6, 16] ],
      "do": [ { "who": "ann", "act": "talk", "from": "@On", "to": "@Boston>" },
              { "who": "ann", "act": "point", "at": "@tank", "dur": 1.4, "side": "R" },
              { "who": "ann", "act": "expression", "at": "@burst", "name": "surprised" } ] } ] }
```

**Times** anywhere in the plan: seconds, or `"@word"` (first match at/after the scene start), `"@word>"` (end of the word),
`"@word+0.3"`, `"@word#2"` (2nd occurrence in the whole narration), `"w37"` (word index).

**Sets** (`set`): `street` (city at dusk), `western`, `sunset`, `night`, `livingroom`, `campfire`, `stage`, `office`, `map`.
World units: the 16:9 world is x 0–1920, y 0–1080, the floor is at y ≈ 955–1040; sets extend far beyond, so any frame works.
**Frame** (`frame`): the part of the world on screen — centre `x`, `y` and width `w` (height follows the format). Short default
`{x:960, y:600, w:940}`; long default the whole 1920 × 1080. Smaller `w` = closer shot. Use close frames (w 500–700) on a face for
emotion, wide frames for places. **Move**: a slow camera push over the scene (`zoom` 1.03–1.15, optional `x`/`y` drift in px).

**Characters** (`cast[].look`, all optional): `body` male/female · `age` adult/child · `build` slim/average/broad/heavy · `height`
· `skin` porcelain/fair/light/tan/olive/brown/dark/deep · `hair` short/sidepart/quiff/curly/afro/bun/long/ponytail/bob/buzz/bald ·
`hairColor` black/espresso/brown/chestnut/auburn/ginger/blonde/platinum/grey/white · `outfit` suit/cowboy/dress/coat/casual/labcoat/
hoodie/tshirt/sweater · `colors` {top, bottom, shirt, tie, vest, accent, shoes, shoeStyle} · `hat` cowboy/fedora/tophat/bowler/cap/
beanie/none · `glasses` round/square/sunglasses · `beard` full/short/stubble/goatee · `moustache` classic/handlebar/thin ·
`accessories` [badge, bowtie, scarf, necklace, earrings, stethoscope] · `expression` (starting face) · `wrinkles`, `blush`.
Keep the same `look` (and the same `id`) for the same person in every scene so viewers recognise them. `x` = where they stand,
`scale` ≈ 1.4–1.7 in a Short. `start`: `{facing: -1..1, look: [dx, dy], expression, x}`.

**Acting** (`do`), each with `who`:
`talk` {from, to} (mouth on the words — use it when THEY speak; the narrator is not a character) · `expression` {at, name: neutral/
happy/grin/sad/worried/angry/surprised/skeptical/smug} · `point` / `pointUp` / `wave` / `raise` / `present` / `openArms` / `cheer` /
`handsOnHips` / `crossArms` / `shrug` / `think` {at, dur, side: "L"|"R", dir (point angle, degrees)} · `look` {at, dx, dy} · `turn`
{at, dir -1..1} · `tilt` {at, deg} · `nod` {at} · `hop` {at} · `walk` {from, to, dx} · `slide` {from, to, dx}.
Idle breathing and blinking are added to everyone automatically. Give every scene at least one action on a key word: a character who
only stands there reads as a slideshow.

**Labels** (text is always HTML, never inside the art): `chip` (date / place, top), `big` (a number), `stamp` (a red verdict word).
One label every few scenes at most — the captions already carry the narration. Captions are on by default (`"captions": false` to
remove them).

**Props** = the objects of THIS story (a ship, a tank, a horse, a newspaper, a wave, a courtroom bench). Write each one as a small JS
file `props/<name>.js` that defines `PROPS.<name> = function (sc, tl, t0, t1, args, C) { … }` (C = the scene's characters by id).
Draw with `S2D.layer(sc, 'back'|'front')` and `S2D.draw(layer, svgMarkup, x, y)`; animate the returned group with GSAP
`tl.fromTo(el, {…}, {…, immediateRender: false}, time)` (x, y, scale, rotation, opacity only). In `args`, the keys `at`, `from`, `to`,
`until` and any key ending in `_at` accept narration anchors (`"burst_at": "@burst"` arrives in the prop as seconds); other keys are passed as is. Match the style: flat fills, one
darker side (`S2D.color.shade(color, -0.18)`), outline `S2D.STROKE`, no text. See `PLUGIN/example/props/crates.js`.
A prop can also be a whole place the kit does not have (a harbour, a courtroom): draw it full-frame on the `back` layer.

Rules of the renderer (break them and frames come out wrong): one timeline, no `Math.random` / `Date.now` (use `S2D.rng(seed)`),
no infinite repeats, never animate width/height/top/left.

## 4 · Build, look, render
```
python3 PLUGIN/tools/build.py plan.json                       # → video/index.html
npx --yes hyperframes snapshot video --at 2,8,15,22,30,40 --no-end --output snap --json
```
Open the PNGs and look at each one at full size: faces visible, nobody cut by the frame edge, no character standing inside a
prop, labels not covering a face, the action matching the sentence. Fix the plan and rebuild until every snapshot is right.
Then `python3 PLUGIN/tools/render.py video [--music bed.mp3]` → `final.mp4` (clean voice, optional music bed ducked under it,
-14 LUFS). Long-form: `"format": "long"` and nothing else changes.
