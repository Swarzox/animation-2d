# animation-2d — a free Claude Code plugin

Make **2D animated story videos** — YouTube Shorts (1080×1920) and long-form videos (1920×1080) — **entirely in code**.
Fully designed characters (faces that blink and talk, outfits, normal proportions, gestures), illustrated sets, captions on every
word, all timed to your narration. No image generator, no video generator, no animation software: Claude writes the scenes, the
code draws every frame, [HyperFrames](https://www.npmjs.com/package/hyperframes) renders the MP4.

Works for any narrated niche: history, biographies, true crime, psychology, science, economics, business stories.

## Install (once)

In Claude Code:

```
/plugin marketplace add Swarzox/animation-2d
/plugin install animation-2d@animation-2d
```

Needs Python 3.10+, Node 18+, ffmpeg, and an ElevenLabs API key (`ELEVENLABS_API_KEY`) for the voice
(or bring your own voice file).

## Use

1. Paste **[MASTER_PROMPT.md](MASTER_PROMPT.md)** into Claude: story ideas for your niche, then a Short script and a long script.
2. Open Claude Code in an empty folder and ask: *« Use the 2D animation skill to make my Short from script.txt »*
   (or *« … a 16:9 video »* for long-form).
3. Claude makes the voice, plans every scene on the words, draws the characters and props of your story, checks the frames
   and renders `final.mp4`.

Sets included: city street, western town, sunset, night sky, living room, campfire, theatre stage, office, old map — and Claude
draws the story-specific objects (ships, tanks, courtrooms…) in the same style.

Made by **[Make With Remi](https://www.youtube.com/@makewithremi)**. MIT licence. Caption font: Poppins (SIL Open Font License,
see `skills/animation-2d/fonts/OFL.txt`).
