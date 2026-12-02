#!/usr/bin/env python3
"""build.py — turn a scene plan (plan.json) into a HyperFrames composition drawn with the 2D kit.
  python3 PLUGIN/tools/build.py [plan.json]      → <out>/index.html (+ lib/, props/, fonts/, the voice), ready to snapshot / render

Times in the plan can be seconds (12.4) or anchors on the narration:
  "@burst"      the first word « burst » at or after the start of the current scene (case and punctuation ignored)
  "@burst+0.3"  the same, plus 0.3 s      ·   "@burst>"  the END of that word      ·   "@burst#2" its 2nd occurrence in the whole narration
  "w37"         word number 37 (0-based)  ·   "w37>" its end
See SKILL.md for the plan format."""
import html, json, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__)); SKILL = os.path.dirname(HERE)
plan_path = sys.argv[1] if len(sys.argv) > 1 else "plan.json"
P = json.load(open(plan_path)); BASE = os.path.dirname(os.path.abspath(plan_path))
fmt = P.get("format", "short"); W, H = (1080, 1920) if fmt == "short" else (1920, 1080)
OUT = os.path.join(BASE, P.get("out", "video")); os.makedirs(os.path.join(OUT, "lib"), exist_ok=True)
WORDS = json.load(open(os.path.join(BASE, P["words"])))
WORDS = WORDS["words"] if isinstance(WORDS, dict) else WORDS
voice = os.path.join(BASE, P["voice"])
try:
    audio_dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", voice], capture_output=True, text=True).stdout)
except ValueError:
    audio_dur = WORDS[-1]["e"]
DUR = round(max(audio_dur, WORDS[-1]["e"]) + float(P.get("tail", 0.5)), 2)
norm = lambda s: re.sub(r"[^a-z0-9']", "", s.lower())


def T(v, scene_t0=0.0):
    """a time: seconds or an anchor on the narration (see the docstring)"""
    if isinstance(v, (int, float)): return float(v)
    s = str(v).strip(); off = 0.0
    m = re.match(r"^(.*?)([+-]\d+(?:\.\d+)?)$", s)
    if m and not s.startswith(("+", "-")): s, off = m.group(1), float(m.group(2))
    end = s.endswith(">"); s = s.rstrip(">")
    if re.fullmatch(r"w\d+", s):
        w = WORDS[int(s[1:])]
    elif s.startswith("@"):
        target, nth = s[1:], None
        if "#" in target: target, nth = target.split("#"); nth = int(nth)
        target = norm(target); hits = [w for w in WORDS if norm(w["w"]) == target]
        if not hits: sys.exit(f"build.py: no word « {target} » in the narration")
        if nth: w = hits[min(nth, len(hits)) - 1]
        else: w = next((w for w in hits if w["s"] >= scene_t0 - 0.05), hits[-1])
    else:
        sys.exit(f"build.py: cannot read the time {v!r}")
    return round((w["e"] if end else w["s"]) + off, 3)


TIME_KEYS = {"at", "from", "to", "until"}
def resolve(obj, t0):
    if isinstance(obj, dict): return {k: (T(v, t0) if (k in TIME_KEYS or k.endswith("_at")) and isinstance(v, (str, int, float)) else resolve(v, t0)) for k, v in obj.items()}
    if isinstance(obj, list): return [resolve(x, t0) for x in obj]
    return obj


scenes = P["scenes"]
starts = []
for i, s in enumerate(scenes): starts.append(0.0 if i == 0 else T(s["start"], starts[-1] + 0.01))
if any(b <= a for a, b in zip(starts, starts[1:])): sys.exit(f"build.py: scene starts must go forward in time: {starts}")
ends = starts[1:] + [DUR]
SAFE = {"talk", "idle", "blinks", "blink", "expression", "look", "turn", "tilt", "nod", "hop", "walk", "slide", "rest", "gesture",
        "point", "pointUp", "wave", "raise", "present", "openArms", "cheer", "handsOnHips", "crossArms", "shrug", "think"}
J = json.dumps
divs, js, overlays, ov_js = [], [], [], []

for i, (s, t0, t1) in enumerate(zip(scenes, starts, ends)):
    s = resolve(s, t0)
    fr = s.get("frame") or {}
    vw = float(fr.get("w", 940 if fmt == "short" else 1920)); vh = vw * H / W
    cx, cy = float(fr.get("x", 960)), float(fr.get("y", 600 if fmt == "short" else 540))
    view = [round(cx - vw / 2, 1), round(cy - vh / 2, 1), round(vw, 1), round(vh, 1)]
    mv = s.get("move") or {}
    divs.append(f'<div id="s{i}" class="scene clip" data-start="{t0:.3f}" data-duration="{t1 - t0:.3f}" data-track-index="1"><div class="cam" id="cam{i}"></div></div>')
    b = [f"var t0={t0:.3f},t1={t1:.3f};",
         f"var sc=S2D.makeScene(document.getElementById('cam{i}'),{{set:{J(s.get('set', 'street'))},seed:{J(s.get('seed', i + 1))},view:{J(view)},width:{W},height:{H},vignette:{J(s.get('vignette', True))}}});",
         "sc.animate(tl,t0,t1);var C={};"]
    for k, c in enumerate(s.get("cast", [])):
        b.append(f"C[{J(c['id'])}]=sc.add(S2D.makeCharacter({J(dict(c.get('look', {}), seed=c.get('look', {}).get('seed', c['id'])))}),{float(c.get('x', 960))},{float(c.get('scale', 1.45 if fmt == 'short' else 1.0))});")
        if c.get("start"): b.append(f"C[{J(c['id'])}].setStart({J(c['start'])});")
        b.append(f"C[{J(c['id'])}].idle(tl,t0,t1,{{seed:{J(f'i{i}{k}')}}});C[{J(c['id'])}].blinks(tl,t0,t1,{{seed:{J(f'b{i}{k}')}}});")
    for a in s.get("do", []):
        who, act = a.get("who"), a.get("act")
        if act not in SAFE: sys.exit(f"build.py: scene {i}: unknown action {act!r} (use one of {sorted(SAFE)})")
        o = {k: v for k, v in a.items() if k not in ("who", "act", "at", "from", "to", "dur", "name", "dir", "deg")}
        if act in ("talk", "walk", "slide", "idle", "blinks"):
            ta, tb = a.get("from", t0), a.get("to", t1)
            if act == "slide": b.append(f"C[{J(who)}].slide(tl,{ta},{tb},{J(a.get('dx', 0))},{J(a.get('ease', 'power1.inOut'))});")
            else: b.append(f"C[{J(who)}].{act}(tl,{ta},{tb},{J(o)});")
        elif act == "expression": b.append(f"C[{J(who)}].expression(tl,{a['at']},{J(a['name'])},{J(a.get('dur', 0.25))});")
        elif act == "look": b.append(f"C[{J(who)}].look(tl,{a['at']},{J(a.get('dx', 0))},{J(a.get('dy', 0))},{J(a.get('dur', 0.3))});")
        elif act == "turn": b.append(f"C[{J(who)}].turn(tl,{a['at']},{J(a.get('dir', 0))},{J(a.get('dur', 0.35))});")
        elif act == "tilt": b.append(f"C[{J(who)}].tilt(tl,{a['at']},{J(a.get('deg', 6))},{J(a.get('dur', 0.35))});")
        elif act in ("nod", "hop", "blink"):
            extra = J(o) if act == "nod" else (J(a.get("height", 26)) if act == "hop" else "")
            b.append(f"C[{J(who)}].{act}(tl,{a['at']}{',' + extra if extra else ''});")
        elif act == "rest": b.append(f"C[{J(who)}].rest(tl,{a['at']},{J(a.get('dur', 0.4))});")
        elif act == "gesture": b.append(f"C[{J(who)}].gesture(tl,{J(a['name'])},{a['at']},{J(a.get('dur', 1.2))},{J(o)});")
        else: b.append(f"C[{J(who)}].{act}(tl,{a['at']},{J(a.get('dur', 1.2))},{J(o)});")
    for pr in s.get("props", []):
        b.append(f"if(!PROPS[{J(pr['use'])}])throw new Error('prop {pr['use']} is not defined');PROPS[{J(pr['use'])}](sc,tl,t0,t1,{J(pr.get('args', {}))},C);")
    z = float(mv.get("zoom", 1.06)); px, py = float(mv.get("x", 0)), float(mv.get("y", 0))
    b.append(f"tl.fromTo('#cam{i}',{{scale:1,x:0,y:0}},{{scale:{z},x:{px},y:{py},duration:t1-t0,ease:{J(mv.get('ease', 'sine.inOut'))},immediateRender:false}},t0);")
    for sh in s.get("shake", []):   # [at, duration, strength px]
        at, d, amp = T(sh[0], t0), float(sh[1]), float(sh[2]) if len(sh) > 2 else 14.0
        b.append(f"tl.fromTo('#s{i}',{{x:0}},{{x:{amp},duration:{d / 8:.3f},ease:'none',repeat:7,yoyo:true,immediateRender:false}},{at});tl.set('#s{i}',{{x:0}},{at + d:.3f});")
    js.append("(function(){" + "".join(b) + "})();")
    for k, lb in enumerate(s.get("labels", [])):
        la, lt = float(lb.get("at", t0)), float(lb.get("until", t1))
        kind = lb.get("style", "chip"); lid = f"l{i}_{k}"
        overlays.append(f'<div id="{lid}" class="clip lab {kind}" data-start="{la:.3f}" data-duration="{max(0.2, lt - la):.3f}" data-track-index="3"><span>{html.escape(lb["text"])}</span></div>')
        ov_js.append(f"tl.fromTo('#{lid} span',{{opacity:0,scale:0.6,y:20}},{{opacity:1,scale:1,y:0,duration:0.35,ease:'back.out(2.4)',immediateRender:false}},{la:.3f});")

# captions: 1–3 words per line, the word being said in colour
cap = []
if P.get("captions", True):
    groups, cur = [], []
    for w in WORDS:
        cur.append(w)
        if len(cur) == 3 or re.search(r"[.,;:!?]$", w["w"]) or len(" ".join(x["w"] for x in cur)) > 16: groups.append(cur); cur = []
    if cur: groups.append(cur)
    for g, grp in enumerate(groups):
        a = grp[0]["s"]; e = groups[g + 1][0]["s"] if g + 1 < len(groups) else DUR
        spans = "".join(f'<b id="c{g}_{k}">{html.escape(w["w"].upper())}</b> ' for k, w in enumerate(grp))
        cap.append(f'<div class="clip cap" id="c{g}" data-start="{a:.3f}" data-duration="{max(0.1, e - a):.3f}" data-track-index="4"><div>{spans.strip()}</div></div>')
        ov_js.append(f"tl.fromTo('#c{g} div',{{scale:0.86,y:10}},{{scale:1,y:0,duration:0.16,ease:'back.out(3)',immediateRender:false}},{a:.3f});")
        for k, w in enumerate(grp):
            ov_js.append(f"tl.fromTo('#c{g}_{k}',{{color:'#ffffff'}},{{color:'#ffd23f',duration:0.05,immediateRender:false}},{w['s']:.3f});")
            if k < len(grp) - 1: ov_js.append(f"tl.to('#c{g}_{k}',{{color:'#ffffff',duration:0.05}},{grp[k + 1]['s']:.3f});")

# copy the kit, the props, the font and the voice next to the page
for f in ("chars2d.js", "sets2d.js", "props2d.js"): shutil.copy(os.path.join(SKILL, "kit", f), os.path.join(OUT, "lib", f))
os.makedirs(os.path.join(OUT, "fonts"), exist_ok=True); shutil.copy(os.path.join(SKILL, "fonts", "Poppins-800.woff2"), os.path.join(OUT, "fonts"))
prop_tags = []
for pf in P.get("prop_files", []):
    os.makedirs(os.path.join(OUT, "props"), exist_ok=True); shutil.copy(os.path.join(BASE, pf), os.path.join(OUT, "props", os.path.basename(pf)))
    prop_tags.append(f'<script src="props/{os.path.basename(pf)}"></script>')
shutil.copy(voice, os.path.join(OUT, "voice" + os.path.splitext(voice)[1]))
cap_y = P.get("caption_y", 1340 if fmt == "short" else 900)
csize = 74 if fmt == "short" else 58
page = f"""<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width={W}, height={H}">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<script src="lib/chars2d.js"></script><script src="lib/sets2d.js"></script><script src="lib/props2d.js"></script>
{''.join(prop_tags)}
<style>
@font-face{{font-family:CAP;src:url(fonts/Poppins-800.woff2) format("woff2");font-weight:800}}
html,body{{margin:0;background:#120c18}}
#root{{position:relative;width:{W}px;height:{H}px;overflow:hidden;background:#120c18}}
.scene{{position:absolute;inset:0;overflow:hidden}}
.cam{{position:absolute;inset:0;transform-origin:50% 60%}}
.cap{{position:absolute;left:0;right:0;top:{cap_y}px;text-align:center;z-index:20;pointer-events:none}}
.cap div{{display:inline-block;padding:0 40px;font:800 {csize}px/1.08 CAP,sans-serif;color:#fff;letter-spacing:.5px;
  -webkit-text-stroke:{12 if fmt == 'short' else 9}px #1a1222;paint-order:stroke fill;text-shadow:0 8px 0 rgba(0,0,0,.35)}}
.cap b{{font-weight:800}}
.lab{{position:absolute;left:0;right:0;text-align:center;z-index:15;pointer-events:none}}
.lab span{{display:inline-block;font:800 {44 if fmt == 'short' else 36}px/1 CAP,sans-serif;letter-spacing:1px;opacity:0}}
.lab.chip{{top:{210 if fmt == 'short' else 70}px}} .lab.chip span{{background:#fff6e4;color:#2a2230;padding:16px 26px;border-radius:14px;border:5px solid #2a2230;box-shadow:0 8px 0 #2a2230}}
.lab.big{{top:{560 if fmt == 'short' else 300}px}} .lab.big span{{font-size:{120 if fmt == 'short' else 110}px;color:#fff;-webkit-text-stroke:14px #2a2230;paint-order:stroke fill}}
.lab.stamp{{top:{420 if fmt == 'short' else 220}px}} .lab.stamp span{{color:#e8352b;border:8px solid #e8352b;padding:10px 24px;border-radius:12px;transform:rotate(-6deg);background:rgba(255,246,228,.92);font-size:{64 if fmt == 'short' else 54}px}}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-width="{W}" data-height="{H}" data-duration="{DUR}" data-fps="30">
{chr(10).join(divs)}
{chr(10).join(overlays)}
{chr(10).join(cap)}
<audio id="vo" class="clip" data-start="0" data-duration="{DUR}" data-track-index="9" src="voice{os.path.splitext(voice)[1]}"></audio>
</div>
<script>
(function(){{var tl=gsap.timeline({{paused:true}});
{chr(10).join(js)}
{chr(10).join(ov_js)}
S2D.commit(tl);window.__timelines={{main:tl}};}})();
</script></body></html>"""
open(os.path.join(OUT, "index.html"), "w").write(page)
print(json.dumps({"out": os.path.relpath(OUT), "format": fmt, "size": f"{W}x{H}", "seconds": DUR, "scenes": len(scenes),
                  "scene_starts": [round(t, 2) for t in starts], "captions": len(cap)}))
