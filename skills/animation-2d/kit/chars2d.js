/* style2d / chars2d.js
 * Flat-vector explainer characters (SVG) with a seek-safe GSAP rig, for HyperFrames.
 *
 * Load order:  gsap.min.js  ->  chars2d.js  ->  sets2d.js
 *
 *   var c = S2D.makeCharacter({ outfit: 'suit', hair: 'sidepart', skin: 'tan', seed: 'boss' });
 *   scene.add(c, 640, 0.95);                 // sets2d.js scene helper; or: group.appendChild(c.el); c.place(x, y, s)
 *   c.idle(tl, 0, 4); c.blinks(tl, 0, 4);
 *   c.talk(tl, 0.4, 2.1); c.point(tl, 1.0, 1.6, { side: 'R' });
 *   S2D.commit(tl);                          // REQUIRED once, after every call: emits the queued keys
 *   window.__timelines = { main: tl };
 *
 * How it stays seek-safe: every helper only queues keys on named channels (one property of one
 * SVG group). commit() sorts each channel by time and emits fromTo(..., {immediateRender:false})
 * tweens whose from-value is the previous key's value. Calls can be made in any order, nothing
 * reads the DOM at tween time, every repeat is finite, and all randomness is seeded.
 * Each animated group has no transform of its own in the markup; it rotates/scales around its
 * local origin (svgOrigin "0 0"), which the markup places on the joint.
 */
(function (G) {
  'use strict';
  var S2D = (G.S2D = G.S2D || {});
  var INK = (S2D.INK = '#2a2230');

  /* ------------------------------------------------------------------ utils */
  function r2(v) { return Math.round(v * 100) / 100; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  // tagged template: rounds every interpolated number (compact, stable markup)
  function P(s) {
    var out = s[0];
    for (var i = 1; i < arguments.length; i++) {
      var v = arguments[i];
      out += (typeof v === 'number' ? r2(v) : v) + s[i];
    }
    return out;
  }
  S2D.P = P;

  function hashStr(s) {
    s = String(s);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = (typeof seed === 'number' ? Math.floor(seed * 2654435761) >>> 0 : hashStr(seed)) || 7;
    var f = function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = function (lo, hi) { return lo + (hi - lo) * f(); };
    f.pick = function (arr) { return arr[Math.floor(f() * arr.length) % arr.length]; };
    return f;
  }
  S2D.rng = rng;

  function rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hex(a) {
    return '#' + a.map(function (v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }
  function mix(a, b, t) {
    var A = rgb(a), B = rgb(b);
    return hex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
  }
  function shade(c, k) { return k < 0 ? mix(c, '#1c1024', -k) : mix(c, '#fff8ee', k); }
  S2D.color = { mix: mix, shade: shade };

  /* --------------------------------------------------------------- palettes */
  var SKIN = (S2D.SKIN = {
    porcelain: '#f8dfcc', fair: '#f2caa9', light: '#e9b690', tan: '#d49c71',
    olive: '#bb875b', brown: '#9b6542', dark: '#77482a', deep: '#5a3521'
  });
  var HAIR = (S2D.HAIR = {
    black: '#262124', espresso: '#3d2a22', brown: '#6b4429', chestnut: '#83492a', auburn: '#933c22',
    ginger: '#c96a2b', blonde: '#ddb466', platinum: '#ede2c4', grey: '#a39e98', white: '#ebe8e2',
    blue: '#3f6fb5', pink: '#df7aa0'
  });
  var OUTFIT = (S2D.OUTFITS = {
    suit:    { top: '#3c4270', shirt: '#f3f0e9', tie: '#b5373d', bottom: '#3c4270', shoes: '#2b2526', shoeStyle: 'dress' },
    cowboy:  { top: '#e8d8b6', vest: '#6c442b', scarf: '#c4413a', belt: '#47301f', bottom: '#5f544a', shoes: '#6e4428', shoeStyle: 'boots' },
    dress:   { top: '#c8554c', belt: '#8c302c', bottom: '#c8554c', shoes: '#3b2a2d', shoeStyle: 'flats', legs: 'skin' },
    coat:    { top: '#b6895a', shirt: '#ece5d8', bottom: '#3c404d', shoes: '#2b2526', shoeStyle: 'dress' },
    casual:  { top: '#5e8fbf', bottom: '#38598b', shoes: '#5c4535', shoeStyle: 'dress', pattern: 'none' },
    labcoat: { top: '#f4f5f2', shirt: '#86acd4', tie: '#33456c', bottom: '#4a505d', shoes: '#2b2526', shoeStyle: 'dress' },
    hoodie:  { top: '#e3a43c', bottom: '#33496e', shoes: '#f1efe8', shoeStyle: 'sneakers' },
    tshirt:  { top: '#d9584b', accent: '#f4d06f', bottom: '#3b404c', shoes: '#f1efe8', shoeStyle: 'sneakers' },
    sweater: { top: '#5e8d5a', bottom: '#4b4139', shoes: '#3b2a22', shoeStyle: 'dress' }
  });
  S2D.HAIR_STYLES = ['short', 'sidepart', 'quiff', 'curly', 'afro', 'bun', 'long', 'ponytail', 'bob', 'buzz', 'bald'];
  S2D.HATS = ['cowboy', 'fedora', 'tophat', 'bowler', 'cap', 'beanie'];

  /* --------------------------------------------------- per-character <defs> */
  function Defs(prefix) { this.p = prefix; this.list = []; this.map = {}; this.n = 0; }
  // two-tone fill: base colour on the lit side, a shaded band on the right (hard edge, flat look)
  Defs.prototype.split = function (c, stop, k) {
    stop = stop == null ? 0.6 : stop; k = k == null ? -0.13 : k;
    var key = c + '|' + stop + '|' + k;
    if (this.map[key]) return this.map[key];
    var id = this.p + 'g' + this.n++, d = shade(c, k);
    this.list.push('<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + c +
      '"/><stop offset="' + stop + '" stop-color="' + c + '"/><stop offset="' + stop + '" stop-color="' + d +
      '"/><stop offset="1" stop-color="' + d + '"/></linearGradient>');
    return (this.map[key] = 'url(#' + id + ')');
  };
  Defs.prototype.clip = function () {
    var id = this.p + 'k' + this.n++, s = '<clipPath id="' + id + '">';
    for (var i = 0; i < arguments.length; i++) s += '<path d="' + arguments[i] + '"/>';
    this.list.push(s + '</clipPath>');
    return 'url(#' + id + ')';
  };
  Defs.prototype.markup = function () { return '<defs>' + this.list.join('') + '</defs>'; };

  /* ---------------------------------------------------------------- metrics */
  function metrics(o) {
    var fem = o.body === 'female', child = o.age === 'child';
    var build = o.build || 'average', heavy = build === 'heavy';
    var bw = { slim: 0.9, average: 1, broad: 1.12, heavy: 1.06 }[build] || 1;
    var H = (child ? 385 : 600) * (o.height || 1);
    var hs = (child ? 0.9 : 1) * (fem ? 0.97 : 1) * (o.headScale || 1);
    var m = { fem: fem, child: child, heavy: heavy, H: H, hs: hs };
    m.Wh = 66 * hs; m.Hh = 88 * hs; m.hw = m.Wh / 2;
    m.T = -H; m.Bc = m.T + m.Hh; m.B = H - m.Hh;
    var ws = (child ? 0.68 : 1) * bw;
    m.sy = m.Bc + m.B * 0.044;
    m.wy = m.Bc + m.B * 0.36;
    m.hy = m.Bc + m.B * 0.425;
    m.sw = (fem ? 50 : 58) * ws;
    m.ww = (fem ? 39 : 47) * ws * (heavy ? 1.32 : 1);
    m.hipW = (fem ? 47 : 46) * ws * (heavy ? 1.2 : 1);
    m.aw = (fem ? 22 : 25.5) * ws * (heavy ? 1.12 : 1);
    m.fw = m.aw * 0.9;
    m.L1 = m.B * 0.215; m.L2 = m.B * 0.198;
    m.hr = (fem ? 11 : 12.2) * (child ? 0.8 : 1) * (heavy ? 1.05 : 1);
    m.legW = (fem ? 29 : 34) * ws * (heavy ? 1.18 : 1);
    m.legGap = (fem ? 9 : 7) * ws;
    m.legX = m.legGap / 2 + m.legW / 2;
    m.shH = 19 * (child ? 0.8 : 1);
    m.shW = m.legW * 1.3;
    m.ax = m.sw - m.aw * 0.45;
    m.ay = m.sy + m.aw * 0.55;
    m.neckY = m.Bc - 3;
    m.Wn = m.Wh * 0.2;
    m.eyeY = m.T + m.Hh * 0.5; m.eyeX = m.Wh * 0.205;
    m.browY = m.eyeY - m.Hh * 0.118;
    m.noseY = m.T + m.Hh * 0.655;
    m.mouthY = m.T + m.Hh * 0.79;
    m.earY = m.eyeY + m.Hh * 0.04;
    m.knee = m.hy * 0.42;
    return m;
  }

  /* ------------------------------------------------------------------ head */
  function headPath(m, jaw) {
    var hw = m.hw, T = m.T, Hh = m.Hh, Bc = m.Bc;
    return P`M0 ${T}C${hw * 1.04} ${T} ${hw} ${T + Hh * 0.1} ${hw} ${T + Hh * 0.45}C${hw} ${T + Hh * 0.79} ${hw * jaw} ${Bc} 0 ${Bc}C${-hw * jaw} ${Bc} ${-hw} ${T + Hh * 0.79} ${-hw} ${T + Hh * 0.45}C${-hw} ${T + Hh * 0.1} ${-hw * 1.04} ${T} 0 ${T}Z`;
  }

  // hair cap over the skull: e = volume, hl = hairline depth at the centre (fraction of Hh), sb = sideburn bottom
  function capPath(m, e, hl, sb) {
    var hw = m.hw, T = m.T, Hh = m.Hh, ox = hw + e, top = T - e * 1.5, sbY = T + Hh * sb;
    return P`M${-ox} ${sbY}C${-ox} ${T + Hh * 0.02} ${-hw * 0.74} ${top} 0 ${top}C${hw * 0.74} ${top} ${ox} ${T + Hh * 0.02} ${ox} ${sbY}` +
      P`L${hw - 2} ${sbY}L${hw - 2.5} ${T + Hh * 0.3}C${hw * 0.72} ${T + Hh * (hl - 0.03)} ${hw * 0.3} ${T + Hh * hl} 0 ${T + Hh * hl}` +
      P`C${-hw * 0.3} ${T + Hh * hl} ${-hw * 0.72} ${T + Hh * (hl - 0.03)} ${-hw + 2.5} ${T + Hh * 0.3}L${-hw + 2} ${sbY}Z`;
  }

  function hairMarkup(m, style, col, D) {
    var hw = m.hw, T = m.T, Hh = m.Hh, Bc = m.Bc;
    var fill = D.split(col, 0.62, -0.14), dark = shade(col, -0.3), st = 'stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"';
    var back = '', front = '', ears = true;
    function path(d, f, extra) { return '<path d="' + d + '" fill="' + (f || fill) + '" ' + st + (extra || '') + '/>'; }
    function strand(d, w) { return '<path d="' + d + '" fill="none" stroke="' + dark + '" stroke-width="' + (w || 2) + '" stroke-linecap="round"/>'; }
    switch (style) {
      case 'bald':
        front += [-1, 1].map(function (s) {
          return path(P`M${s * (hw + 1)} ${T + Hh * 0.3}Q${s * (hw + 5)} ${T + Hh * 0.43} ${s * (hw + 1)} ${T + Hh * 0.57}L${s * (hw - 3.5)} ${T + Hh * 0.52}Q${s * (hw - 1)} ${T + Hh * 0.42} ${s * (hw - 3.5)} ${T + Hh * 0.33}Z`);
        }).join('');
        front += P`<ellipse cx="${-hw * 0.36}" cy="${T + Hh * 0.13}" rx="${hw * 0.3}" ry="${Hh * 0.055}" fill="#ffffff" opacity="0.28" transform="rotate(-22 ${-hw * 0.36} ${T + Hh * 0.13})"/>`;
        break;
      case 'buzz':
        front += path(capPath(m, 1.2, 0.2, 0.4), mix(col, '#d8b48c', 0.25), ' opacity="0.92"');
        break;
      case 'sidepart':
        front += path(P`M${-hw - 4} ${T + Hh * 0.42}C${-hw - 5} ${T + Hh * 0.02} ${-hw * 0.7} ${T - 7} ${hw * 0.1} ${T - 8}C${hw * 0.85} ${T - 8} ${hw + 6} ${T + Hh * 0.02} ${hw + 4} ${T + Hh * 0.42}` +
          P`L${hw - 2} ${T + Hh * 0.42}L${hw - 2.5} ${T + Hh * 0.28}C${hw * 0.6} ${T + Hh * 0.1} ${-hw * 0.05} ${T + Hh * 0.1} ${-hw * 0.45} ${T + Hh * 0.21}` +
          P`C${-hw * 0.72} ${T + Hh * 0.27} ${-hw + 3} ${T + Hh * 0.25} ${-hw + 2} ${T + Hh * 0.34}L${-hw + 2} ${T + Hh * 0.42}Z`);
        front += strand(P`M${-hw * 0.38} ${T - 4}Q${-hw * 0.34} ${T + Hh * 0.08} ${-hw * 0.18} ${T + Hh * 0.13}`, 2.2);
        front += strand(P`M${hw * 0.15} ${T - 3}Q${hw * 0.55} ${T + Hh * 0.02} ${hw * 0.75} ${T + Hh * 0.16}`, 1.8);
        break;
      case 'quiff':
        front += path(P`M${-hw - 3.5} ${T + Hh * 0.42}C${-hw - 5} ${T + Hh * 0.0} ${-hw * 0.6} ${T - 9} ${-hw * 0.1} ${T - 11}C${hw * 0.2} ${T - 20} ${hw * 0.9} ${T - 18} ${hw + 4} ${T - 4}` +
          P`C${hw + 6} ${T + Hh * 0.1} ${hw + 4} ${T + Hh * 0.3} ${hw + 3.5} ${T + Hh * 0.42}L${hw - 2} ${T + Hh * 0.42}L${hw - 2.5} ${T + Hh * 0.3}` +
          P`C${hw * 0.7} ${T + Hh * 0.16} ${hw * 0.3} ${T + Hh * 0.19} 0 ${T + Hh * 0.18}C${-hw * 0.3} ${T + Hh * 0.19} ${-hw * 0.72} ${T + Hh * 0.17} ${-hw + 2.5} ${T + Hh * 0.3}L${-hw + 2} ${T + Hh * 0.42}Z`);
        front += strand(P`M${-hw * 0.2} ${T - 6}Q${hw * 0.35} ${T - 14} ${hw * 0.8} ${T - 6}`, 2);
        front += strand(P`M${-hw * 0.1} ${T + 2}Q${hw * 0.4} ${T - 6} ${hw * 0.75} ${T + 4}`, 1.8);
        break;
      case 'curly': {
        front += path(capPath(m, 4, 0.22, 0.43), fill, '');
        var rr = hw * 0.27, cy0 = T + Hh * 0.33, i, a, x, y;
        var curls = [];
        for (i = 0; i <= 8; i++) { a = Math.PI * (1.08 + 0.84 * i / 8); curls.push([Math.cos(a) * (hw + 1.5), cy0 + Math.sin(a) * Hh * 0.37, rr]); }
        for (i = 0; i <= 4; i++) { a = Math.PI * (1.22 + 0.56 * i / 4); curls.push([Math.cos(a) * hw * 0.62, T + Hh * 0.24 + Math.sin(a) * Hh * 0.1, rr * 0.92]); }
        curls.forEach(function (k) {
          x = k[0]; y = k[1];
          front += P`<circle cx="${x}" cy="${y}" r="${k[2]}" fill="${col}" ${st}/>`;
          front += strand(P`M${x - k[2] * 0.45} ${y + k[2] * 0.1}Q${x - k[2] * 0.1} ${y - k[2] * 0.6} ${x + k[2] * 0.4} ${y - k[2] * 0.05}`, 1.7);
        });
        break;
      }
      case 'afro': {
        var n = 20, cx = 0, cyA = T + Hh * 0.27, rx = hw * 1.72, ry = Hh * 0.64, d = '', j, a0, a1, am, px, py;
        for (j = 0; j <= n; j++) {
          a0 = (j / n) * Math.PI * 2;
          px = cx + Math.cos(a0) * rx; py = cyA + Math.sin(a0) * ry;
          if (j === 0) d += P`M${px} ${py}`;
          else {
            am = ((j - 0.5) / n) * Math.PI * 2;
            d += P`Q${cx + Math.cos(am) * rx * 1.1} ${cyA + Math.sin(am) * ry * 1.1} ${px} ${py}`;
          }
        }
        back += path(d + 'Z', D.split(col, 0.64, -0.12));
        front += '<path d="' + capPath(m, 2.5, 0.18, 0.46) + '" fill="' + col + '"/>';
        front += strand(P`M${-hw + 3} ${T + Hh * 0.3}C${-hw * 0.7} ${T + Hh * 0.17} ${hw * 0.7} ${T + Hh * 0.17} ${hw - 3} ${T + Hh * 0.3}`, 2.2);
        ears = true;
        break;
      }
      case 'bun':
        front += P`<circle cx="0" cy="${T - 9 * m.hs}" r="${hw * 0.44}" fill="${fill}" ${st}/>`;
        front += strand(P`M${-hw * 0.25} ${T - 12 * m.hs}Q0 ${T - 18 * m.hs} ${hw * 0.25} ${T - 10 * m.hs}`, 1.8);
        front += path(capPath(m, 2.5, 0.17, 0.4));
        front += P`<rect x="${-hw * 0.32}" y="${T - 3.5}" width="${hw * 0.64}" height="5" rx="2.5" fill="${dark}"/>`;
        front += strand(P`M${-hw * 0.5} ${T + Hh * 0.16}Q${-hw * 0.3} ${T + 2} ${-hw * 0.12} ${T - 1}`, 1.6) + strand(P`M${hw * 0.5} ${T + Hh * 0.16}Q${hw * 0.3} ${T + 2} ${hw * 0.12} ${T - 1}`, 1.6);
        break;
      case 'ponytail':
        back += path(P`M${hw * 0.55} ${T + Hh * 0.22}C${hw * 1.55} ${T + Hh * 0.2} ${hw * 1.7} ${T + Hh * 0.75} ${hw * 1.45} ${Bc + 18}Q${hw * 1.38} ${Bc + 40} ${hw * 1.12} ${Bc + 46}Q${hw * 1.18} ${Bc + 26} ${hw * 1.0} ${Bc + 8}C${hw * 1.12} ${T + Hh * 0.7} ${hw * 1.0} ${T + Hh * 0.4} ${hw * 0.55} ${T + Hh * 0.22}Z`);
        back += strand(P`M${hw * 1.25} ${T + Hh * 0.5}Q${hw * 1.38} ${Bc - 10} ${hw * 1.22} ${Bc + 30}`, 1.8);
        front += path(capPath(m, 2.5, 0.17, 0.4));
        front += P`<ellipse cx="${hw * 1.03}" cy="${T + Hh * 0.26}" rx="4.2" ry="6.5" fill="${dark}" stroke="${INK}" stroke-width="1.6" transform="rotate(-35 ${hw * 1.03} ${T + Hh * 0.26})"/>`;
        break;
      case 'long':
        ears = false;
        back += path(P`M${-hw - 8} ${T + Hh * 0.35}C${-hw - 11} ${T - Hh * 0.12} ${hw + 11} ${T - Hh * 0.12} ${hw + 8} ${T + Hh * 0.35}L${hw + 12} ${Bc + 58}Q${hw + 2} ${Bc + 68} ${hw - 6} ${Bc + 56}L${-hw + 6} ${Bc + 56}Q${-hw - 2} ${Bc + 68} ${-hw - 12} ${Bc + 58}Z`);
        front += path(P`M${-hw - 5} ${T + Hh * 0.82}C${-hw - 8} ${T + Hh * 0.1} ${-hw * 0.76} ${T - 5} 0 ${T - 5}C${hw * 0.76} ${T - 5} ${hw + 8} ${T + Hh * 0.1} ${hw + 5} ${T + Hh * 0.82}` +
          P`Q${hw + 1} ${T + Hh * 0.86} ${hw - 3.5} ${T + Hh * 0.8}C${hw - 2} ${T + Hh * 0.5} ${hw - 4} ${T + Hh * 0.3} ${hw * 0.35} ${T + Hh * 0.2}Q${hw * 0.1} ${T + Hh * 0.16} 0 ${T + Hh * 0.1}` +
          P`Q${-hw * 0.1} ${T + Hh * 0.16} ${-hw * 0.35} ${T + Hh * 0.2}C${-hw + 4} ${T + Hh * 0.3} ${-hw + 2} ${T + Hh * 0.5} ${-hw + 3.5} ${T + Hh * 0.8}Q${-hw - 1} ${T + Hh * 0.86} ${-hw - 5} ${T + Hh * 0.82}Z`);
        front += strand(P`M0 ${T - 3}L0 ${T + Hh * 0.08}`, 1.8);
        break;
      case 'bob':
        ears = false;
        back += path(P`M${-hw - 7} ${T + Hh * 0.3}C${-hw - 9} ${T - Hh * 0.1} ${hw + 9} ${T - Hh * 0.1} ${hw + 7} ${T + Hh * 0.3}L${hw + 9} ${Bc - 2}Q${hw} ${Bc + 7} ${hw - 8} ${Bc - 2}L${-hw + 8} ${Bc - 2}Q${-hw} ${Bc + 7} ${-hw - 9} ${Bc - 2}Z`);
        front += path(P`M${-hw - 6} ${T + Hh * 0.86}C${-hw - 8} ${T + Hh * 0.05} ${-hw * 0.76} ${T - 6} 0 ${T - 6}C${hw * 0.76} ${T - 6} ${hw + 8} ${T + Hh * 0.05} ${hw + 6} ${T + Hh * 0.86}` +
          P`L${hw - 3} ${T + Hh * 0.84}L${hw - 2.5} ${T + Hh * 0.33}L${hw * 0.45} ${T + Hh * 0.31}L${hw * 0.15} ${T + Hh * 0.27}L${-hw * 0.2} ${T + Hh * 0.31}L${-hw * 0.55} ${T + Hh * 0.28}L${-hw + 2.5} ${T + Hh * 0.33}L${-hw + 3} ${T + Hh * 0.84}Z`);
        break;
      default: // 'short'
        front += path(capPath(m, 3.5, 0.2, 0.42));
        front += strand(P`M${-hw * 0.3} ${T + 1}Q${hw * 0.1} ${T - 3} ${hw * 0.55} ${T + 4}`, 1.8);
    }
    return { back: back, front: front, ears: ears };
  }

  function facialHairMarkup(m, o, col, skin) {
    var hw = m.hw, T = m.T, Hh = m.Hh, Bc = m.Bc, eyeY = m.eyeY, noseY = m.noseY, mY = m.mouthY;
    var st = 'stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"';
    var beard = '', must = '';
    var bd = P`M${-hw - 0.8} ${eyeY - 2}C${-hw - 1.5} ${T + Hh * 0.86} ${-hw * 0.6} ${Bc + 7} 0 ${Bc + 8}C${hw * 0.6} ${Bc + 7} ${hw + 1.5} ${T + Hh * 0.86} ${hw + 0.8} ${eyeY - 2}` +
      P`L${hw - 4.5} ${eyeY - 2}C${hw - 3.5} ${noseY + 3} ${hw * 0.45} ${noseY + 1} ${hw * 0.2} ${noseY + 3.5}Q0 ${noseY + 2} ${-hw * 0.2} ${noseY + 3.5}C${-hw * 0.45} ${noseY + 1} ${-hw + 3.5} ${noseY + 3} ${-hw + 4.5} ${eyeY - 2}Z`;
    if (o.beard === 'full' || o.beard === 'short') {
      beard += '<path d="' + bd + '" fill="' + (o.beard === 'full' ? col : mix(col, skin, 0.35)) + '" ' + st + '/>';
      beard += P`<ellipse cx="0" cy="${mY + 1.5}" rx="${9.5 * m.hs}" ry="${4.6 * m.hs}" fill="${shade(skin, -0.06)}"/>`;
    } else if (o.beard === 'stubble') {
      beard += '<path d="' + bd + '" fill="' + col + '" opacity="0.22"/>';
    } else if (o.beard === 'goatee') {
      beard += P`<path d="M${-8 * m.hs} ${mY + 5}Q0 ${mY + 3} ${8 * m.hs} ${mY + 5}Q${7 * m.hs} ${Bc + 6} 0 ${Bc + 7}Q${-7 * m.hs} ${Bc + 6} ${-8 * m.hs} ${mY + 5}Z" fill="${col}" ${st}/>`;
    }
    var k = m.hs, ms = o.moustache || (o.beard === 'full' || o.beard === 'goatee' ? 'classic' : 'none');
    if (ms === 'classic') must = P`<path d="M${-12.5 * k} 2Q${-10 * k} -4 ${-3 * k} -3.6Q0 -2.2 ${3 * k} -3.6Q${10 * k} -4 ${12.5 * k} 2Q${6 * k} 0.4 0 1.6Q${-6 * k} 0.4 ${-12.5 * k} 2Z" fill="${col}" ${st}/>`;
    else if (ms === 'handlebar') must = P`<path d="M${-10 * k} 0.5Q${-16 * k} 2 ${-17 * k} -4Q${-15 * k} -0.5 ${-12 * k} -2.2Q${-7 * k} -4.6 0 -2.6Q${7 * k} -4.6 ${12 * k} -2.2Q${15 * k} -0.5 ${17 * k} -4Q${16 * k} 2 ${10 * k} 0.5Q${5 * k} -0.4 0 1Q${-5 * k} -0.4 ${-10 * k} 0.5Z" fill="${col}" ${st}/>`;
    else if (ms === 'thin') must = P`<path d="M${-9 * k} 0.5Q0 -3.2 ${9 * k} 0.5Q0 -0.8 ${-9 * k} 0.5Z" fill="${col}" stroke="${INK}" stroke-width="1.6"/>`;
    return { beard: beard, moustache: must };
  }

  function glassesMarkup(m, kind) {
    if (!kind || kind === 'none') return '';
    var ex = m.eyeX, y = 0, hw = m.hw, k = m.hs, s = '';
    var lens = kind === 'sunglasses' ? 'fill="#1d1b26"' : 'fill="#e6f3ff" fill-opacity="0.22"';
    [-1, 1].forEach(function (sd) {
      var cx = sd * ex;
      if (kind === 'round') s += P`<circle cx="${cx}" cy="${y}" r="${9 * k}" ${lens} stroke="${INK}" stroke-width="2.4"/>`;
      else s += P`<rect x="${cx - 10 * k}" y="${y - 7 * k}" width="${20 * k}" height="${14.5 * k}" rx="${kind === 'sunglasses' ? 5 * k : 3 * k}" ${lens} stroke="${INK}" stroke-width="2.4"/>`;
      s += P`<path d="M${cx + sd * 9.5 * k} ${y - 1.5}L${sd * (hw - 0.5)} ${y - 3}" stroke="${INK}" stroke-width="2.2"/>`;
      if (kind === 'sunglasses') s += P`<path d="M${cx - 5 * k} ${y - 3.5 * k}L${cx - 1 * k} ${y - 3.5 * k}" stroke="#fff" stroke-opacity="0.5" stroke-width="1.8" stroke-linecap="round"/>`;
    });
    s += P`<path d="M${-ex + 8.5 * k} ${y - 1}Q0 ${y - 4.5 * k} ${ex - 8.5 * k} ${y - 1}" fill="none" stroke="${INK}" stroke-width="2.2"/>`;
    return s;
  }

  function hatMarkup(m, kind, col, D) {
    if (!kind || kind === 'none') return '';
    var hw = m.hw, T = m.T, Hh = m.Hh, by = T + Hh * 0.22, st = 'stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"';
    var f = D.split(col, 0.6, -0.15), band = shade(col, -0.32), s = '';
    switch (kind) {
      case 'cowboy':
        s += P`<path d="M${-hw * 1.04} ${by - 2}C${-hw * 1.12} ${by - Hh * 0.46} ${-hw * 0.72} ${by - Hh * 0.64} ${-hw * 0.26} ${by - Hh * 0.57}Q0 ${by - Hh * 0.49} ${hw * 0.26} ${by - Hh * 0.57}C${hw * 0.72} ${by - Hh * 0.64} ${hw * 1.12} ${by - Hh * 0.46} ${hw * 1.04} ${by - 2}Z" fill="${f}" ${st}/>`;
        s += P`<path d="M${-hw * 1.06} ${by - 12}Q0 ${by - 16} ${hw * 1.06} ${by - 12}L${hw * 1.05} ${by - 3}Q0 ${by - 7} ${-hw * 1.05} ${by - 3}Z" fill="${band}"/>`;
        s += P`<path d="M${-hw * 2.3} ${by + 1}Q${-hw * 2.15} ${by - 13} ${-hw * 1.25} ${by - 6}Q0 ${by - 11} ${hw * 1.25} ${by - 6}Q${hw * 2.15} ${by - 13} ${hw * 2.3} ${by + 1}Q${hw * 1.4} ${by + 9} 0 ${by + 7}Q${-hw * 1.4} ${by + 9} ${-hw * 2.3} ${by + 1}Z" fill="${f}" ${st}/>`;
        break;
      case 'fedora':
        s += P`<path d="M${-hw * 0.95} ${by - 2}C${-hw} ${by - Hh * 0.42} ${-hw * 0.6} ${by - Hh * 0.52} ${-hw * 0.2} ${by - Hh * 0.47}L0 ${by - Hh * 0.4}L${hw * 0.2} ${by - Hh * 0.47}C${hw * 0.6} ${by - Hh * 0.52} ${hw} ${by - Hh * 0.42} ${hw * 0.95} ${by - 2}Z" fill="${f}" ${st}/>`;
        s += P`<path d="M${-hw * 0.98} ${by - 12}L${hw * 0.98} ${by - 12}L${hw * 0.97} ${by - 3}L${-hw * 0.97} ${by - 3}Z" fill="${band}"/>`;
        s += P`<path d="M${-hw * 1.7} ${by + 1}Q${-hw * 1.5} ${by - 8} ${-hw * 0.9} ${by - 4}Q0 ${by - 7} ${hw * 0.9} ${by - 4}Q${hw * 1.5} ${by - 8} ${hw * 1.7} ${by + 1}Q0 ${by + 8} ${-hw * 1.7} ${by + 1}Z" fill="${f}" ${st}/>`;
        break;
      case 'tophat':
        s += P`<path d="M${-hw * 0.88} ${by - 2}L${-hw * 0.94} ${by - Hh * 0.92}Q0 ${by - Hh * 0.98} ${hw * 0.94} ${by - Hh * 0.92}L${hw * 0.88} ${by - 2}Z" fill="${f}" ${st}/>`;
        s += P`<path d="M${-hw * 0.9} ${by - 16}L${hw * 0.9} ${by - 16}L${hw * 0.89} ${by - 4}L${-hw * 0.89} ${by - 4}Z" fill="${shade(col, 0.5) === col ? band : '#7a1f2a'}"/>`;
        s += P`<path d="M${-hw * 1.5} ${by}Q${-hw * 1.4} ${by - 7} ${-hw * 0.9} ${by - 4}Q0 ${by - 6} ${hw * 0.9} ${by - 4}Q${hw * 1.4} ${by - 7} ${hw * 1.5} ${by}Q0 ${by + 7} ${-hw * 1.5} ${by}Z" fill="${f}" ${st}/>`;
        break;
      case 'bowler':
        s += P`<path d="M${-hw * 1.0} ${by - 1}C${-hw * 1.05} ${by - Hh * 0.55} ${hw * 1.05} ${by - Hh * 0.55} ${hw * 1.0} ${by - 1}Z" fill="${f}" ${st}/>`;
        s += P`<path d="M${-hw * 1.01} ${by - 10}Q0 ${by - 13} ${hw * 1.01} ${by - 10}L${hw} ${by - 3}Q0 ${by - 6} ${-hw} ${by - 3}Z" fill="${band}"/>`;
        s += P`<path d="M${-hw * 1.4} ${by + 1}Q${-hw * 1.3} ${by - 6} ${-hw * 0.9} ${by - 3}Q0 ${by - 5} ${hw * 0.9} ${by - 3}Q${hw * 1.3} ${by - 6} ${hw * 1.4} ${by + 1}Q0 ${by + 6} ${-hw * 1.4} ${by + 1}Z" fill="${f}" ${st}/>`;
        break;
      case 'cap':
        s += P`<path d="M${-hw - 3} ${by + 3}C${-hw - 4} ${T - 13} ${hw + 4} ${T - 13} ${hw + 3} ${by + 3}Q0 ${by - 3} ${-hw - 3} ${by + 3}Z" fill="${f}" ${st}/>`;
        s += P`<path d="M0 ${T - 8}L0 ${by - 1}" stroke="${band}" stroke-width="2"/><circle cx="0" cy="${T - 8.5}" r="3" fill="${band}"/>`;
        s += P`<path d="M${-hw * 1.18} ${by + 2}Q0 ${by + 17} ${hw * 1.18} ${by + 2}Q0 ${by + 6} ${-hw * 1.18} ${by + 2}Z" fill="${band}" ${st}/>`;
        break;
      case 'beanie':
        s += P`<path d="M${-hw - 4} ${by + 5}C${-hw - 5} ${T - 15} ${hw + 5} ${T - 15} ${hw + 4} ${by + 5}Z" fill="${f}" ${st}/>`;
        s += P`<rect x="${-hw - 5}" y="${by - 6}" width="${hw * 2 + 10}" height="13" rx="4" fill="${shade(col, -0.12)}" ${st}/>`;
        for (var i = -3; i <= 3; i++) s += P`<path d="M${i * hw * 0.3} ${by - 4}L${i * hw * 0.3} ${by + 5}" stroke="${shade(col, -0.3)}" stroke-width="1.6"/>`;
        break;
    }
    return s;
  }

  /* ----------------------------------------------------------------- torso */
  function torsoPath(m, hem, flare) {
    var sw = m.sw, ww = m.ww, hw = m.hipW + (flare || 0), sy = m.sy, wy = m.wy, hy = m.hy + (hem || 0), r = m.aw * 0.8;
    var hemC = flare ? 6 : 3;
    return P`M${-sw + r} ${sy - 1}Q0 ${sy - 5} ${sw - r} ${sy - 1}Q${sw + 1} ${sy} ${sw + 1} ${sy + r}` +
      P`C${sw + 1} ${sy + (wy - sy) * 0.55} ${ww} ${wy - (wy - sy) * 0.25} ${ww} ${wy}L${hw} ${hy}Q0 ${hy + hemC} ${-hw} ${hy}L${-ww} ${wy}` +
      P`C${-ww} ${wy - (wy - sy) * 0.25} ${-sw - 1} ${sy + (wy - sy) * 0.55} ${-sw - 1} ${sy + r}Q${-sw - 1} ${sy} ${-sw + r} ${sy - 1}Z`;
  }

  function torsoMarkup(m, o, c, D, skin, outfit, acc) {
    var sy = m.sy, wy = m.wy, hy = m.hy, Wn = m.Wn, sw = m.sw, st = 'stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"';
    var base, layers = '', under = '', after = '', extraClip = null, topCol = c.top;
    var vY, kneeHem = m.knee - hy;
    function lapels(vy, wdt, col) {
      var s = '';
      [-1, 1].forEach(function (sd) {
        s += P`<path d="M${sd * (Wn + 4)} ${sy - 4}L0 ${vy}L${sd * (Wn * 0.9 + wdt)} ${sy + (vy - sy) * 0.42}L${sd * (Wn + wdt * 0.55)} ${sy + 7}L${sd * (Wn + wdt * 0.9)} ${sy + 3}L${sd * (Wn + 7)} ${sy - 4}Z" fill="${col}" ${st}/>`;
      });
      return s;
    }
    function tie(vy, col, clipD) {
      var cl = D.clip(clipD);
      return P`<g clip-path="${cl}"><path d="M-3.6 ${sy + 8}L3.6 ${sy + 8}L6.6 ${vy - 6}L0 ${vy + 4}L-6.6 ${vy - 6}Z" fill="${col}" ${st}/>` +
        P`<path d="M-4.8 ${sy - 2}L4.8 ${sy - 2}L3.6 ${sy + 8.5}L-3.6 ${sy + 8.5}Z" fill="${shade(col, -0.12)}" ${st}/></g>`;
    }
    function collarPoints(col) {
      return [-1, 1].map(function (sd) {
        return P`<path d="M${sd * (Wn + 3)} ${sy - 5}L${sd * 1.5} ${sy + 2}L${sd * (Wn - 1)} ${sy + 11}Z" fill="${col}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`;
      }).join('');
    }
    function buttons(x, y0, y1, n, col) {
      var s = '';
      for (var i = 0; i < n; i++) s += P`<circle cx="${x}" cy="${y0 + (y1 - y0) * (n > 1 ? i / (n - 1) : 0)}" r="2.3" fill="${col}"/>`;
      return s;
    }
    switch (outfit) {
      case 'suit':
        base = torsoPath(m, 18, 3);
        vY = sy + (wy - sy) * 0.62;
        var V = P`M${-Wn - 4} ${sy - 4}L${Wn + 4} ${sy - 4}L0 ${vY}Z`;
        layers += P`<path d="${V}" fill="${c.shirt}" ${st}/>`;
        if (acc.bowtie) layers += P`<path d="M0 ${sy + 3}L-9 ${sy - 2}L-9 ${sy + 8}ZM0 ${sy + 3}L9 ${sy - 2}L9 ${sy + 8}Z" fill="${c.tie}" ${st}/><circle cx="0" cy="${sy + 3}" r="2.6" fill="${shade(c.tie, -0.2)}"/>`;
        else if (c.tie) layers += tie(vY, c.tie, V);
        layers += collarPoints(c.shirt);
        layers += lapels(vY, 14, shade(c.top, -0.07));
        layers += P`<path d="M0 ${vY + 32}L${-8} ${hy + 19}L8 ${hy + 19}Z" fill="${c.bottom === c.top ? shade(c.top, -0.25) : c.bottom}" ${st}/>`;
        layers += buttons(0, vY + 10, vY + 28, 2, shade(c.top, -0.4));
        layers += P`<path d="M${-sw * 0.62} ${sy + 32}L${-sw * 0.3} ${sy + 32}" stroke="${INK}" stroke-width="2"/><path d="M${-sw * 0.58} ${sy + 32}L${-sw * 0.5} ${sy + 24}L${-sw * 0.42} ${sy + 32}Z" fill="#f4f1ea" stroke="${INK}" stroke-width="1.6"/>`;
        layers += P`<path d="M${-sw * 0.72} ${wy + 18}L${-sw * 0.3} ${wy + 18}M${sw * 0.3} ${wy + 18}L${sw * 0.72} ${wy + 18}" stroke="${INK}" stroke-width="2"/>`;
        break;
      case 'cowboy':
        base = torsoPath(m, 2, 0);
        layers += buttons(0, sy + 32, wy + 10, 4, shade(c.top, -0.35));
        var vestFill = D.split(c.vest, 0.6, -0.15), vclip = D.clip(base), vp = '';
        [-1, 1].forEach(function (sd) {
          vp += P`<path d="M${sd * (sw + 6)} ${sy - 8}L${sd * (Wn + 2)} ${sy - 8}L${sd * 7} ${wy - 4}L${sd * 9} ${hy + 4}L${sd * (sw + 30)} ${hy + 4}Z" fill="${vestFill}"/>`;
        });
        layers += '<g clip-path="' + vclip + '">' + vp + '</g>';
        [-1, 1].forEach(function (sd) {
          layers += P`<path d="M${sd * (Wn + 2)} ${sy - 4}L${sd * 7} ${wy - 4}L${sd * 9} ${hy + 2}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
          layers += P`<path d="M${sd * sw * 0.42} ${wy - 22}L${sd * sw * 0.78} ${wy - 22}" stroke="${INK}" stroke-width="1.8"/>`;
        });
        if (acc.badge) layers += starPath(-sw * 0.55, sy + 46, 10, '#e8c25a');
        if (c.scarf) {
          layers += P`<path d="M${-Wn - 6} ${sy - 6}Q0 ${sy + 3} ${Wn + 6} ${sy - 6}L${Wn * 0.25} ${sy + 28}L${-Wn * 0.2} ${sy + 22}Z" fill="${D.split(c.scarf, 0.6, -0.15)}" ${st}/>`;
          layers += P`<path d="M${-Wn * 0.4} ${sy + 2}L${Wn * 0.1} ${sy + 18}" stroke="${shade(c.scarf, -0.3)}" stroke-width="1.6"/>`;
        }
        layers += P`<rect x="${-m.hipW - 1}" y="${hy - 13}" width="${m.hipW * 2 + 2}" height="11" fill="${c.belt}" ${st}/>`;
        layers += P`<rect x="-8" y="${hy - 15}" width="16" height="15" rx="2" fill="#d6ad57" ${st}/><rect x="-4" y="${hy - 11}" width="8" height="7" rx="1" fill="${c.belt}"/>`;
        if (acc.holster !== false) {
          var hx = -m.hipW + 10;
          after += P`<path d="M${hx - 3} ${hy - 24}L${hx + 9} ${hy - 24}L${hx + 10} ${hy - 6}L${hx - 2} ${hy - 6}Z" fill="#3a2b24" ${st}/>`;
          after += P`<path d="M${hx - 5} ${hy - 9}L${hx + 13} ${hy - 9}L${hx + 11} ${hy + 46}Q${hx + 4} ${hy + 54} ${hx - 3} ${hy + 46}Z" fill="${D.split('#7c4a2a', 0.55, -0.18)}" ${st}/>`;
          after += P`<path d="M${hx - 2} ${hy + 2}L${hx + 10} ${hy + 2}" stroke="${INK}" stroke-width="1.6"/>`;
        }
        break;
      case 'dress':
        base = torsoPath(m, 0, 0);
        var hemY = hy + (0 - hy) * 0.5, hemW = m.hipW * 1.5;
        var skirt = P`M${-m.ww - 1} ${wy}L${m.ww + 1} ${wy}L${hemW} ${hemY}Q0 ${hemY + 11} ${-hemW} ${hemY}Z`;
        extraClip = skirt;
        layers += P`<path d="M${-Wn - 7} ${sy - 3}Q0 ${sy + 22} ${Wn + 7} ${sy - 3}Z" fill="${skin}"/><path d="M${-Wn - 7} ${sy - 3}Q0 ${sy + 22} ${Wn + 7} ${sy - 3}" fill="none" stroke="${INK}" stroke-width="2.2"/>`;
        if (acc.necklace) layers += P`<path d="M${-Wn - 2} ${sy - 1}Q0 ${sy + 16} ${Wn + 2} ${sy - 1}" fill="none" stroke="#f1d27a" stroke-width="2.4"/><circle cx="0" cy="${sy + 9}" r="3.2" fill="#f1d27a" stroke="${INK}" stroke-width="1.2"/>`;
        layers += P`<path d="${skirt}" fill="${D.split(c.top, 0.6, -0.14)}" ${st}/>`;
        layers += P`<path d="M${-8} ${wy + 16}L${-hemW * 0.42} ${hemY - 2}M${10} ${wy + 18}L${hemW * 0.4} ${hemY - 3}M0 ${wy + 30}L${1} ${hemY + 2}" stroke="${shade(c.top, -0.28)}" stroke-width="2" stroke-linecap="round"/>`;
        layers += P`<rect x="${-m.ww - 2}" y="${wy - 5}" width="${m.ww * 2 + 4}" height="10" rx="3" fill="${c.belt}" ${st}/>`;
        break;
      case 'coat':
        base = torsoPath(m, kneeHem, 16);
        vY = sy + (wy - sy) * 0.52;
        layers += P`<path d="M${-Wn - 4} ${sy - 4}L${Wn + 4} ${sy - 4}L0 ${vY}Z" fill="${c.shirt}" ${st}/>`;
        if (c.tie) layers += tie(vY, c.tie, P`M${-Wn - 4} ${sy - 4}L${Wn + 4} ${sy - 4}L0 ${vY}Z`);
        layers += lapels(vY, 19, shade(c.top, -0.08));
        layers += P`<path d="M7 ${vY}L7 ${m.knee - hy + hy + 4}" stroke="${INK}" stroke-width="2.2"/>`;
        layers += buttons(-7, vY + 10, wy - 12, 2, shade(c.top, -0.45)) + buttons(19, vY + 10, wy - 12, 2, shade(c.top, -0.45));
        layers += P`<rect x="${-m.ww - 3}" y="${wy - 6}" width="${m.ww * 2 + 6}" height="12" rx="3" fill="${shade(c.top, -0.12)}" ${st}/><rect x="-1" y="${wy - 8}" width="15" height="16" rx="2" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
        layers += P`<path d="M${-sw * 0.85} ${hy + 6}L${-sw * 0.4} ${hy - 6}M${sw * 0.4} ${hy - 6}L${sw * 0.85} ${hy + 6}" stroke="${INK}" stroke-width="2"/>`;
        if (acc.scarf || c.scarf) {
          var scol = c.scarf || '#b8433c';
          layers += P`<path d="M${-Wn - 8} ${sy - 8}Q0 ${sy + 6} ${Wn + 8} ${sy - 8}L${Wn + 9} ${sy + 3}Q0 ${sy + 17} ${-Wn - 9} ${sy + 3}Z" fill="${scol}" ${st}/><path d="M${Wn * 0.2} ${sy + 8}L${Wn * 0.9} ${sy + 50}L${Wn * 0.1} ${sy + 52}L${-Wn * 0.5} ${sy + 10}Z" fill="${shade(scol, -0.1)}" ${st}/>`;
        }
        break;
      case 'labcoat':
        base = torsoPath(m, kneeHem, 12);
        vY = wy + 10;
        var LV = P`M${-Wn - 5} ${sy - 4}L${Wn + 5} ${sy - 4}L5 ${vY}L-5 ${vY}Z`;
        layers += P`<path d="${LV}" fill="${c.shirt}" ${st}/>`;
        if (c.tie) layers += tie(vY - 6, c.tie, LV);
        layers += collarPoints(c.shirt);
        layers += P`<path d="M-5 ${vY}L5 ${vY}L13 ${m.knee + 2}L-13 ${m.knee + 2}Z" fill="${c.bottom}" ${st}/>`;
        layers += P`<path d="M-5 ${vY - 1}L5 ${vY - 1}L6 ${hy + 2}L-6 ${hy + 2}Z" fill="${c.shirt}"/><rect x="-8" y="${hy - 6}" width="16" height="7" fill="#3a3030"/>`;
        layers += lapels(vY - 8, 16, shade(c.top, -0.05));
        [-1, 1].forEach(function (sd) {
          layers += P`<path d="M${sd * 5} ${vY}L${sd * 13} ${m.knee + 2}" stroke="${INK}" stroke-width="2.2"/>`;
          layers += P`<rect x="${sd > 0 ? sw * 0.38 : -sw * 0.92}" y="${hy + 12}" width="${sw * 0.54}" height="34" rx="3" fill="${shade(c.top, -0.04)}" ${st}/>`;
        });
        layers += P`<rect x="${-sw * 0.78}" y="${sy + 30}" width="${sw * 0.42}" height="24" rx="2" fill="${shade(c.top, -0.04)}" ${st}/>`;
        layers += P`<rect x="${-sw * 0.7}" y="${sy + 21}" width="4" height="14" rx="1.5" fill="#3a6fc4" stroke="${INK}" stroke-width="1.4"/><rect x="${-sw * 0.6}" y="${sy + 23}" width="4" height="12" rx="1.5" fill="#c4453a" stroke="${INK}" stroke-width="1.4"/>`;
        if (acc.stethoscope) layers += P`<path d="M${-Wn - 2} ${sy - 2}Q${-Wn - 6} ${sy + 40} ${-6} ${sy + 52}M${Wn + 2} ${sy - 2}Q${Wn + 8} ${sy + 34} ${Wn + 2} ${sy + 60}" fill="none" stroke="#5a5f6e" stroke-width="3.2" stroke-linecap="round"/><circle cx="${Wn + 2}" cy="${sy + 64}" r="6" fill="#c9ccd4" stroke="${INK}" stroke-width="2"/>`;
        break;
      case 'hoodie':
        base = torsoPath(m, 10, 2);
        var hd = shade(c.top, -0.12);
        layers += P`<path d="M${-sw * 0.6} ${wy - 4}L${sw * 0.6} ${wy - 4}L${sw * 0.7} ${hy - 2}L${-sw * 0.7} ${hy - 2}Z" fill="${shade(c.top, -0.03)}" ${st}/>`;
        layers += P`<path d="M${-sw * 0.6} ${wy - 4}Q${-sw * 0.6} ${wy + 18} ${-sw * 0.74} ${hy - 4}M${sw * 0.6} ${wy - 4}Q${sw * 0.6} ${wy + 18} ${sw * 0.74} ${hy - 4}" fill="none" stroke="${INK}" stroke-width="2"/>`;
        layers += P`<path d="M${-m.hipW - 0.5} ${hy - 1}L${m.hipW + 0.5} ${hy - 1}L${m.hipW + 2} ${hy + 10}Q0 ${hy + 13} ${-m.hipW - 2} ${hy + 10}Z" fill="${hd}" ${st}/>`;
        layers += P`<path d="M${-Wn - 15} ${sy + 4}Q${-Wn - 13} ${sy - 14} 0 ${sy - 12}Q${Wn + 13} ${sy - 14} ${Wn + 15} ${sy + 4}Q${Wn + 4} ${sy + 20} 0 ${sy + 18}Q${-Wn - 4} ${sy + 20} ${-Wn - 15} ${sy + 4}Z" fill="${hd}" ${st}/>`;
        layers += P`<path d="M${-Wn + 2} ${sy - 4}Q0 ${sy + 8} ${Wn - 2} ${sy - 4}" fill="none" stroke="${INK}" stroke-width="2"/>`;
        layers += P`<path d="M-6 ${sy + 12}L-7.5 ${sy + 46}M6 ${sy + 12}L7.5 ${sy + 43}" stroke="#f3efe6" stroke-width="2.6" stroke-linecap="round"/><circle cx="-7.5" cy="${sy + 47}" r="2.4" fill="#f3efe6" stroke="${INK}" stroke-width="1.2"/><circle cx="7.5" cy="${sy + 44}" r="2.4" fill="#f3efe6" stroke="${INK}" stroke-width="1.2"/>`;
        break;
      case 'tshirt':
        base = torsoPath(m, 6, 1);
        layers += P`<path d="M${-Wn - 3} ${sy - 4}Q0 ${sy + 12} ${Wn + 3} ${sy - 4}" fill="none" stroke="${shade(c.top, -0.22)}" stroke-width="5"/><path d="M${-Wn - 5} ${sy - 4}Q0 ${sy + 15} ${Wn + 5} ${sy - 4}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
        if (c.accent) layers += P`<circle cx="${-sw * 0.05}" cy="${sy + (wy - sy) * 0.48}" r="${15 * (m.child ? 0.7 : 1)}" fill="${c.accent}" ${st}/><path d="M${-sw * 0.05 - 7} ${sy + (wy - sy) * 0.48 + 2}L${-sw * 0.05} ${sy + (wy - sy) * 0.48 - 7}L${-sw * 0.05 + 7} ${sy + (wy - sy) * 0.48 + 2}Z" fill="${shade(c.accent, -0.3)}"/>`;
        break;
      case 'sweater':
        base = torsoPath(m, 6, 2);
        layers += P`<path d="M${-sw - 4} ${sy + 46}L${-sw * 0.66} ${sy + 38}L${-sw * 0.33} ${sy + 46}L0 ${sy + 38}L${sw * 0.33} ${sy + 46}L${sw * 0.66} ${sy + 38}L${sw + 4} ${sy + 46}L${sw + 4} ${sy + 56}L${sw * 0.66} ${sy + 48}L${sw * 0.33} ${sy + 56}L0 ${sy + 48}L${-sw * 0.33} ${sy + 56}L${-sw * 0.66} ${sy + 48}L${-sw - 4} ${sy + 56}Z" fill="${shade(c.top, 0.22)}"/>`;
        layers += P`<path d="M${-m.hipW - 0.5} ${hy - 2}L${m.hipW + 0.5} ${hy - 2}L${m.hipW + 2} ${hy + 6}Q0 ${hy + 9} ${-m.hipW - 2} ${hy + 6}Z" fill="${shade(c.top, -0.12)}" ${st}/>`;
        layers += P`<path d="M${-Wn - 5} ${sy - 5}Q0 ${sy + 14} ${Wn + 5} ${sy - 5}Q0 ${sy + 4} ${-Wn - 5} ${sy - 5}Z" fill="${shade(c.top, -0.12)}" ${st}/>`;
        if (c.collar) layers += collarPoints(c.collar);
        break;
      default: // casual: button shirt + jeans
        base = torsoPath(m, 8, 2);
        if (c.pattern === 'plaid') {
          var pl = '', pc = shade(c.top, -0.28);
          for (var px = -sw; px <= sw; px += 16) pl += P`<rect x="${px}" y="${sy - 10}" width="5" height="${hy - sy + 30}" fill="${pc}" opacity="0.35"/>`;
          for (var py = sy; py <= hy + 20; py += 16) pl += P`<rect x="${-sw - 10}" y="${py}" width="${sw * 2 + 20}" height="5" fill="${pc}" opacity="0.3"/>`;
          layers += P`<g clip-path="${D.clip(base)}">${pl}</g>`;
        }
        layers += P`<path d="M${-Wn + 1} ${sy - 4}L${Wn - 1} ${sy - 4}L0 ${sy + 9}Z" fill="${shade(skin, -0.12)}"/>`;
        layers += [-1, 1].map(function (sd) {
          return P`<path d="M${sd * (Wn + 3)} ${sy - 6}L${sd * 0.5} ${sy + 9}L${sd * (Wn - 1)} ${sy + 14}L${sd * (Wn + 11)} ${sy + 5}Z" fill="${shade(c.top, 0.1)}" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>`;
        }).join('');
        layers += P`<path d="M0 ${sy + 10}L0 ${hy + 9}" stroke="${shade(c.top, -0.3)}" stroke-width="2"/>` + buttons(0, sy + 24, hy - 6, 4, shade(c.top, 0.5));
        layers += P`<path d="M${-sw * 0.78} ${sy + 28}L${-sw * 0.38} ${sy + 28}L${-sw * 0.38} ${sy + 48}Q${-sw * 0.58} ${sy + 53} ${-sw * 0.78} ${sy + 48}Z" fill="none" stroke="${shade(c.top, -0.3)}" stroke-width="2"/>`;
    }
    var clip = extraClip ? D.clip(base, extraClip) : D.clip(base);
    var shadeRect = P`<g clip-path="${clip}"><rect x="${sw * 0.2}" y="${sy - 20}" width="${sw * 2}" height="${-sy + 40}" fill="#1c0a1e" opacity="0.11"/></g>`;
    return under + P`<path d="${base}" fill="${topCol}"/>` + layers + shadeRect +
      P`<path d="${base}" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>` + after;
  }

  function starPath(cx, cy, r, col) {
    var d = '', i, a, rr;
    for (i = 0; i < 10; i++) {
      a = -Math.PI / 2 + (i * Math.PI) / 5; rr = i % 2 ? r * 0.45 : r;
      d += (i ? 'L' : 'M') + r2(cx + Math.cos(a) * rr) + ' ' + r2(cy + Math.sin(a) * rr);
    }
    return '<path d="' + d + 'Z" fill="' + col + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>';
  }

  /* ---------------------------------------------------------- arms / hands */
  function sleeveSpec(outfit, c, skin) {
    switch (outfit) {
      case 'suit': return { up: c.top, fore: c.top, cuff: c.shirt };
      case 'cowboy': return { up: c.top, fore: c.top, cuff: null, roll: true };
      case 'dress': return { up: skin, fore: skin, short: c.top };
      case 'coat': return { up: c.top, fore: c.top, cuff: shade(c.top, -0.15) };
      case 'labcoat': return { up: c.top, fore: c.top, cuff: shade(c.top, -0.06) };
      case 'hoodie': return { up: c.top, fore: c.top, cuff: shade(c.top, -0.12) };
      case 'tshirt': return { up: skin, fore: skin, short: c.top };
      case 'sweater': return { up: c.top, fore: c.top, cuff: shade(c.top, -0.12) };
      default: return { up: c.top, fore: c.top, cuff: null, roll: true };
    }
  }

  function handVariants(m, s, skin, D, pfx) {
    var hr = m.hr, f = D.split(skin, 0.6, -0.1), st = 'stroke="' + INK + '" stroke-width="2.3" stroke-linejoin="round"', ln = shade(skin, -0.25);
    var fist = P`<circle cx="0" cy="${hr * 0.62}" r="${hr}" fill="${f}" ${st}/>`;
    var open = P`<ellipse cx="${s * hr * 0.8}" cy="${hr * 0.5}" rx="${hr * 0.36}" ry="${hr * 0.74}" transform="rotate(${-s * 30} ${s * hr * 0.8} ${hr * 0.5})" fill="${skin}" ${st}/>` +
      P`<rect x="${-hr * 0.84}" y="${-hr * 0.15}" width="${hr * 1.68}" height="${hr * 2.4}" rx="${hr * 0.82}" fill="${f}" ${st}/>` +
      P`<path d="M${-hr * 0.28} ${hr * 1.45}L${-hr * 0.28} ${hr * 2.05}M${hr * 0.28} ${hr * 1.45}L${hr * 0.28} ${hr * 2.05}" stroke="${ln}" stroke-width="1.6" stroke-linecap="round"/>`;
    var point = P`<rect x="${-hr * 0.34}" y="${hr * 0.3}" width="${hr * 0.68}" height="${hr * 2.55}" rx="${hr * 0.34}" fill="${skin}" ${st}/>` +
      P`<circle cx="0" cy="${hr * 0.5}" r="${hr * 0.9}" fill="${f}" ${st}/>` +
      P`<path d="M${s * hr * 0.2} ${hr * 0.95}Q${s * hr * 0.75} ${hr * 0.9} ${s * hr * 0.72} ${hr * 0.35}" fill="none" stroke="${shade(skin, -0.3)}" stroke-width="1.6" stroke-linecap="round"/>`;
    return '<g data-ch="' + pfx + 'fist">' + fist + '</g><g data-ch="' + pfx + 'open" style="opacity:0">' + open + '</g><g data-ch="' + pfx + 'point" style="opacity:0">' + point + '</g>';
  }

  function armMarkup(m, s, sp, skin, D) {
    var S = s < 0 ? 'L' : 'R', aw = m.aw, fw = m.fw, L1 = m.L1, L2 = m.L2, st = 'stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"';
    var up = P`<rect x="${-aw / 2}" y="${-aw / 2}" width="${aw}" height="${L1 + aw * 0.9}" rx="${aw / 2}" fill="${D.split(sp.up, 0.56, -0.15)}" ${st}/>`;
    if (sp.short) up += P`<path d="M${-aw / 2 - 2} ${L1 * 0.5}L${-aw / 2 - 2} ${-aw * 0.05}A${aw / 2 + 2} ${aw / 2 + 2} 0 0 1 ${aw / 2 + 2} ${-aw * 0.05}L${aw / 2 + 2} ${L1 * 0.5}Z" fill="${D.split(sp.short, 0.56, -0.15)}" ${st}/>`;
    var fore = P`<rect x="${-fw / 2}" y="${-fw / 2}" width="${fw}" height="${L2 + fw * 0.5}" rx="${fw / 2}" fill="${D.split(sp.fore, 0.56, -0.15)}" ${st}/>`;
    if (sp.cuff) fore += P`<rect x="${-fw / 2 - 1}" y="${L2 - fw * 0.55 - 6}" width="${fw + 2}" height="8" rx="2.5" fill="${sp.cuff}" ${st}/>`;
    if (sp.roll) fore += P`<rect x="${-fw / 2 - 1.5}" y="${L2 * 0.2}" width="${fw + 3}" height="10" rx="3" fill="${shade(sp.fore, -0.1)}" ${st}/>`;
    return P`<g transform="translate(${s * m.ax} ${m.ay})"><g data-ch="sway${S}"><g data-ch="swing${S}"><g data-ch="sh${S}">` + up +
      P`<g transform="translate(0 ${L1})"><g data-ch="el${S}"><g data-ch="elAdd${S}">` + fore +
      P`<g transform="translate(0 ${L2})"><g data-ch="wr${S}">` + handVariants(m, s, skin, D, 'h' + S) + '</g></g></g></g></g></g></g></g></g>';
  }

  function legMarkup(m, s, c, skin, D, legsSkin) {
    var S = s < 0 ? 'L' : 'R', gy = -(m.hy - 6), lw = legsSkin ? m.legW * 0.72 : m.legW, shH = m.shH, shW = m.shW;
    var style = c.shoeStyle || 'dress', st = 'stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"';
    var sx = s * 2.5, shoe = '';
    if (style === 'boots') { shH *= 1.15; shW *= 1.04; }
    if (style === 'flats') { shH *= 0.8; shW *= 0.9; }
    var top = gy - shH, x0 = sx - shW / 2, x1 = sx + shW / 2;
    shoe += P`<path d="M${x0} ${gy}L${x0} ${top + shH * 0.55}Q${x0} ${top} ${sx - shW * 0.12} ${top}L${sx + shW * 0.12} ${top}Q${x1} ${top} ${x1} ${top + shH * 0.55}L${x1} ${gy}Z" fill="${D.split(c.shoes, 0.62, -0.18)}" ${st}/>`;
    if (style === 'sneakers') shoe += P`<path d="M${x0 + 1} ${gy - 5}L${x1 - 1} ${gy - 5}" stroke="${shade(c.shoes, -0.25)}" stroke-width="3"/>`;
    else shoe += P`<path d="M${x0 + 1.5} ${gy - 4}L${x1 - 1.5} ${gy - 4}" stroke="${shade(c.shoes, -0.35)}" stroke-width="2.4"/>`;
    shoe += P`<ellipse cx="${sx - shW * 0.18}" cy="${top + shH * 0.32}" rx="${shW * 0.16}" ry="${shH * 0.12}" fill="#ffffff" opacity="0.22"/>`;
    var ly = gy - (legsSkin ? shH * 0.6 : shH * 0.5), legCol = legsSkin ? skin : c.bottom;
    var leg = P`<path d="M${-lw / 2} -6L${lw / 2} -6L${lw * 0.45} ${ly}L${-lw * 0.45} ${ly}Z" fill="${D.split(legCol, 0.58, -0.15)}" ${st}/>`;
    if (!legsSkin && c.shoeStyle !== 'boots' && (c.bottom === '#38598b' || c.jeans)) leg += P`<path d="M${s * lw * 0.3} 4L${s * lw * 0.3} ${ly - 4}" stroke="${shade(c.bottom, 0.3)}" stroke-width="1.4" stroke-dasharray="5 4"/>`;
    if (!legsSkin && c.crease) leg += P`<path d="M0 10L0 ${ly - 6}" stroke="${shade(c.bottom, -0.2)}" stroke-width="1.6"/>`;
    return P`<g transform="translate(${s * m.legX} ${m.hy - 6})"><g data-ch="leg${S}">` + shoe + leg + '</g></g>';
  }

  /* ------------------------------------------------------------- face bits */
  function eyeMarkup(m, s, o, skin) {
    var S = s < 0 ? 'L' : 'R', rx = 7.2 * m.hs, ry = 5.7 * m.hs, pr = 3.9 * m.hs;
    var e = P`<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#fbfaf7" stroke="${INK}" stroke-width="2"/>`;
    e += P`<g data-ch="pupil${S}"><circle cx="0" cy="${-0.4 * m.hs}" r="${pr}" fill="${o.eyeColor || INK}"/><circle cx="${pr * 0.42}" cy="${-pr * 0.42}" r="${pr * 0.22}" fill="#fff" opacity="0.9"/></g>`;
    var lid = o.lids || 0;
    if (lid > 0) {
      var ly = -ry + 2 * ry * lid;
      e += P`<path d="M${-rx - 1.5} ${-ry - 2}L${rx + 1.5} ${-ry - 2}L${rx + 1.5} ${ly}Q0 ${ly + 1.2} ${-rx - 1.5} ${ly}Z" fill="${skin}"/>`;
      e += P`<path d="M${-rx} ${ly}Q0 ${ly + 1.2} ${rx} ${ly}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
    } else {
      e += P`<path d="M${-rx} 0.5A${rx} ${ry} 0 0 1 ${rx} 0.5" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;
    }
    if (m.fem) e += P`<path d="M${s * rx * 0.95} ${-ry * 0.4}L${s * (rx + 3.2)} ${-ry * 0.95}" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
    return P`<g transform="translate(${s * m.eyeX} ${m.eyeY})"><g data-ch="blink${S}">` + e + '</g></g>';
  }

  function browMarkup(m, s, col) {
    var S = s < 0 ? 'L' : 'R', bl = 15.5 * m.hs, w = (m.fem ? 3.1 : 4.2) * m.hs;
    return P`<g transform="translate(${s * m.eyeX * 1.04} ${m.browY})"><g data-ch="brow${S}"><g data-ch="browR${S}">` +
      P`<path d="M${-bl / 2} 1.2Q0 -2.6 ${bl / 2} 0.6" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/></g></g></g>`;
  }

  var MOUTHS = ['smile', 'neutral', 'frown', 'smirk', 'grin', 'o'];
  function mouthMarkup(m, initial, facial) {
    var k = m.hs, st = 'stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"', cav = '#4c1d24', s = '';
    var shapes = {
      smile: P`<path d="M${-8.5 * k} -1.5Q0 ${5.5 * k} ${8.5 * k} -1.5" fill="none" ${st}/>`,
      neutral: P`<path d="M${-6.5 * k} 0.5Q0 1.6 ${6.5 * k} 0.5" fill="none" ${st}/>`,
      frown: P`<path d="M${-7 * k} 3Q0 -3 ${7 * k} 3" fill="none" ${st}/>`,
      smirk: P`<path d="M${-7 * k} 1.5Q${1 * k} 3.5 ${8 * k} -2.5" fill="none" ${st}/>`,
      grin: P`<path d="M${-10 * k} -2.5Q0 -1 ${10 * k} -2.5Q${8.5 * k} ${9 * k} 0 ${9.5 * k}Q${-8.5 * k} ${9 * k} ${-10 * k} -2.5Z" fill="${cav}" ${st}/>` +
        P`<path d="M${-8.6 * k} -1.6Q0 -0.4 ${8.6 * k} -1.6L${8 * k} ${2 * k}Q0 ${3 * k} ${-8 * k} ${2 * k}Z" fill="#fff"/><ellipse cx="0" cy="${7 * k}" rx="${4.5 * k}" ry="${2 * k}" fill="#d0696c"/>`,
      o: P`<ellipse cx="0" cy="${1.5 * k}" rx="${4.2 * k}" ry="${5.4 * k}" fill="${cav}" ${st}/>`
    };
    MOUTHS.forEach(function (n) { s += '<g data-ch="m_' + n + '"' + (n === initial ? '' : ' style="opacity:0"') + '>' + shapes[n] + '</g>'; });
    s += P`<g data-ch="mOpen" style="opacity:0"><g transform="translate(0 ${-2.5 * k})"><g data-ch="mOpenS">` +
      P`<path d="M${-8 * k} 0Q0 ${-1.2 * k} ${8 * k} 0Q${7 * k} ${10 * k} 0 ${10.5 * k}Q${-7 * k} ${10 * k} ${-8 * k} 0Z" fill="${cav}" ${st}/>` +
      P`<path d="M${-7.2 * k} 0.4Q0 ${-0.6 * k} ${7.2 * k} 0.4L${6.6 * k} ${2.6 * k}Q0 ${3.3 * k} ${-6.6 * k} ${2.6 * k}Z" fill="#fff"/>` +
      P`<ellipse cx="0" cy="${8.2 * k}" rx="${4.6 * k}" ry="${2.2 * k}" fill="#d0696c"/></g></g></g>`;
    return s + facial;
  }

  /* -------------------------------------------------------- expression map */
  // b: [y offset, inner-up degrees] for both brows (or bL / bR separately)
  var EXPR = (S2D.EXPRESSIONS = {
    neutral: { mouth: 'neutral', b: [0, 0] },
    happy: { mouth: 'smile', b: [-1.5, 2] },
    grin: { mouth: 'grin', b: [-2.5, 4] },
    sad: { mouth: 'frown', b: [-1, 20] },
    worried: { mouth: 'neutral', b: [-2.5, 17] },
    angry: { mouth: 'frown', b: [2.5, -24] },
    surprised: { mouth: 'o', b: [-6, 5] },
    skeptical: { mouth: 'smirk', bL: [-5, -4], bR: [2, -14] },
    smug: { mouth: 'smirk', b: [1, -9] }
  });

  /* ------------------------------------------------------------ gestures */
  // targets are hand positions relative to the shoulder pivot (s = -1 screen-left arm, +1 screen-right)
  function R(m) { return m.L1 + m.L2; }
  var GEST = (S2D.GESTURES = {
    point: { pose: function (m, s, o) { var a = ((o.dir == null ? 8 : o.dir) * Math.PI) / 180; return { t: [s * Math.cos(a) * R(m) * 0.97, -Math.sin(a) * R(m) * 0.97], pref: 'down', hand: 'point' }; } },
    pointUp: { pose: function (m, s) { return { t: [s * R(m) * 0.2, -R(m) * 0.88], pref: 'out', hand: 'point' }; } },
    wave: { pose: function (m, s) { return { t: [s * R(m) * 0.4, -R(m) * 0.82], pref: 'out', hand: 'open' }; }, wave: true },
    raise: { pose: function (m, s) { return { t: [s * R(m) * 0.16, -R(m) * 0.96], pref: 'out', hand: 'fist' }; } },
    present: { pose: function (m, s) { return { t: [s * R(m) * 0.74, R(m) * 0.12], pref: 'down', hand: 'open', wr: -s * 35 }; } },
    openArms: { both: true, pose: function (m, s) { return { t: [s * R(m) * 0.8, -R(m) * 0.08], pref: 'down', hand: 'open', wr: -s * 25 }; } },
    cheer: { both: true, pose: function (m, s) { return { t: [s * R(m) * 0.55, -R(m) * 0.8], pref: 'out', hand: 'open' }; } },
    handsOnHips: { both: true, pose: function (m, s) { return { t: [s * (m.ww + 4 - m.ax), m.wy + 6 - m.ay], pref: 'out', hand: 'fist' }; } },
    crossArms: { both: true, pose: function (m, s) { return { t: [-s * (m.ax + m.sw * 0.52), (m.sy + m.wy) * 0.5 + 8 - m.ay], pref: 'out', hand: 'fist' }; } },
    shrug: { both: true, pose: function (m, s) { return { t: [s * R(m) * 0.5, R(m) * 0.34], pref: 'down', hand: 'open', wr: -s * 70 }; }, lift: -7, tilt: 5, brows: -4 },
    think: { pose: function (m, s) { return { t: [-s * m.ax + s * 3, m.Bc + 2 - m.ay], pref: 'down', hand: 'fist' }; },
      other: function (m, s) { return { t: [-s * (m.ax + m.sw * 0.35), m.wy - 6 - m.ay], pref: 'out', hand: 'fist' }; } }
  });
  function ik(tx, ty, L1, L2, pref, s) {
    var d = Math.hypot(tx, ty), maxD = L1 + L2 - 0.5, minD = Math.abs(L1 - L2) + 2;
    if (d > maxD) { tx *= maxD / d; ty *= maxD / d; d = maxD; }
    if (d < minD) { var q = minD / (d || 1); tx *= q; ty *= q; d = minD; }
    var deg = 180 / Math.PI;
    var phi = Math.atan2(-tx, ty) * deg;
    var a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)) * deg;
    var g = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)) * deg;
    var A = { sh: phi + a, el: -(180 - g) }, B = { sh: phi - a, el: 180 - g };
    function score(sol) {
      var r = sol.sh / deg, ex = -L1 * Math.sin(r), ey = L1 * Math.cos(r);
      return pref === 'out' ? ex * s : pref === 'in' ? -ex * s : pref === 'up' ? -ey : ey;
    }
    return score(A) >= score(B) ? A : B;
  }
  S2D.ik = ik;

  /* ============================================================ Character */
  var UID = 0, REG = [];
  var TRANSFORM = { x: 1, y: 1, rotation: 1, scale: 1, scaleX: 1, scaleY: 1 };

  function Character(o) {
    o = o || {};
    this.opts = o;
    var id = (this.id = 's2d' + ++UID + '_');
    var m = (this.m = metrics(o));
    var D = new Defs(id);
    var skin = SKIN[o.skin] || o.skin || SKIN.light;
    var hairC = HAIR[o.hairColor] || o.hairColor || HAIR.brown;
    var outfit = (this.outfit = OUTFIT[o.outfit] ? o.outfit : 'casual');
    var c = Object.assign({}, OUTFIT[outfit], o.colors || {});
    var acc = {};
    (o.accessories || []).forEach(function (a) { acc[a] = true; });
    if (outfit === 'cowboy' && (o.accessories || []).indexOf('noholster') >= 0) acc.holster = false;
    var expr0 = (this.expr0 = EXPR[o.expression] ? o.expression : 'happy');
    var hat = o.hat || (outfit === 'cowboy' && o.hat !== 'none' ? 'cowboy' : 'none');
    var hatCol = o.hatColor || ({ cowboy: '#8a5a34', fedora: '#4a4038', tophat: '#26222a', bowler: '#2f2a2e', cap: '#c9423a', beanie: '#3f6f9a' }[hat] || '#444');
    var browCol = o.browColor || mix(hairC, INK, hairC === HAIR.black || hairC === HAIR.espresso ? 0.25 : 0.5);
    var hair = hairMarkup(m, o.hair || 'short', hairC, D);
    var fh = facialHairMarkup(m, o, o.beardColor ? HAIR[o.beardColor] || o.beardColor : hairC, skin);
    var legsSkin = c.legs === 'skin';
    var hw = m.hw, skinD = shade(skin, -0.16);

    // ---- assemble markup
    var s = '';
    s += P`<g data-ch="root"><ellipse cx="0" cy="0" rx="${m.hipW * 1.55}" ry="${9 * (m.child ? 0.8 : 1)}" fill="#120818" opacity="0.2"/>`;
    s += '<g data-ch="bob">';
    s += legMarkup(m, -1, c, skin, D, legsSkin) + legMarkup(m, 1, c, skin, D, legsSkin);
    s += P`<g transform="translate(0 ${m.hy})"><g data-ch="breath"><g transform="translate(0 ${-m.hy})">`;
    // head back (hair behind body) — shares the head channels
    var headOpen = P`<g transform="translate(0 ${m.neckY})"><g data-ch="HTILT"><g data-ch="HIDLE"><g data-ch="HTALK"><g data-ch="HNOD"><g transform="translate(0 ${-m.neckY})">`;
    var headClose = '</g></g></g></g></g></g>';
    s += headOpen.replace(/HTILT/, 'tiltB').replace(/HIDLE/, 'idleB').replace(/HTALK/, 'talkB').replace(/HNOD/, 'nodB') + hair.back + headClose;
    // neck
    s += P`<path d="M${-m.Wn} ${m.Bc - 18}L${m.Wn} ${m.Bc - 18}L${m.Wn} ${m.sy + 6}L${-m.Wn} ${m.sy + 6}Z" fill="${shade(skin, -0.08)}" stroke="${INK}" stroke-width="2.4"/>`;
    s += P`<path d="M${-m.Wn} ${m.Bc - 6}Q0 ${m.Bc + 9} ${m.Wn} ${m.Bc - 6}L${m.Wn} ${m.Bc - 2}Q0 ${m.Bc + 14} ${-m.Wn} ${m.Bc - 2}Z" fill="${shade(skin, -0.28)}" opacity="0.55"/>`;
    // torso / outfit
    s += torsoMarkup(m, o, c, D, skin, outfit, acc);
    // head front
    s += headOpen.replace(/HTILT/, 'tiltF').replace(/HIDLE/, 'idleF').replace(/HTALK/, 'talkF').replace(/HNOD/, 'nodF');
    if (hair.ears) {
      [-1, 1].forEach(function (sd) {
        var x = sd * (hw - 1.5), y = m.earY;
        s += '<g data-ch="ear' + (sd < 0 ? 'L' : 'R') + '">' + P`<ellipse cx="${x}" cy="${y}" rx="${6.2 * m.hs}" ry="${9.6 * m.hs}" fill="${skin}" stroke="${INK}" stroke-width="2.4"/>` +
          P`<path d="M${x + sd * 1.6} ${y - 4.5}Q${x + sd * 4.2} ${y - 0.5} ${x + sd * 0.8} ${y + 4.5}" fill="none" stroke="${skinD}" stroke-width="2" stroke-linecap="round"/>` +
          (acc.earrings ? P`<circle cx="${x + sd * 1}" cy="${y + 11 * m.hs}" r="2.8" fill="#f1d27a" stroke="${INK}" stroke-width="1.2"/>` : '') + '</g>';
      });
    }
    var jaw = m.fem ? 0.46 : m.child ? 0.62 : 0.56;
    s += P`<path d="${headPath(m, jaw)}" fill="${D.split(skin, 0.83, -0.07)}" stroke="${INK}" stroke-width="2.7"/>`;
    if (o.blush || m.fem || m.child) s += [-1, 1].map(function (sd) { return P`<ellipse cx="${sd * hw * 0.55}" cy="${m.noseY + 3}" rx="${6 * m.hs}" ry="${3.4 * m.hs}" fill="#e4776f" opacity="0.22"/>`; }).join('');
    if (o.wrinkles) s += [-1, 1].map(function (sd) { return P`<path d="M${sd * hw * 0.42} ${m.noseY + 2}Q${sd * hw * 0.5} ${m.mouthY - 2} ${sd * hw * 0.36} ${m.mouthY + 3}" fill="none" stroke="${skinD}" stroke-width="1.6" stroke-linecap="round"/>`; }).join('') +
      P`<path d="M${-hw * 0.35} ${m.T + m.Hh * 0.3}L${hw * 0.35} ${m.T + m.Hh * 0.3}" stroke="${skinD}" stroke-width="1.4" opacity="0.8"/>`;
    s += '<g data-ch="beard">' + fh.beard + '</g>';
    s += '<g data-ch="hairF">' + hair.front + '</g>';
    s += '<g data-ch="eyes">' + eyeMarkup(m, -1, o, skin) + eyeMarkup(m, 1, o, skin) + P`<g transform="translate(0 ${m.eyeY})">` + glassesMarkup(m, o.glasses) + '</g></g>';
    s += '<g data-ch="brows"><g data-ch="browAcc">' + browMarkup(m, -1, browCol) + browMarkup(m, 1, browCol) + '</g></g>';
    s += '<g data-ch="nose">' + P`<path d="M${1.5 * m.hs} ${m.eyeY + 2}L${5.5 * m.hs} ${m.noseY + 1.5}Q${2 * m.hs} ${m.noseY + 4.5} ${-1.5 * m.hs} ${m.noseY + 3}Z" fill="${skinD}" opacity="0.55"/>` +
      P`<path d="M${-3 * m.hs} ${m.noseY + 2.5}Q${1 * m.hs} ${m.noseY + 5.5} ${4.6 * m.hs} ${m.noseY + 1.8}" fill="none" stroke="${shade(skin, -0.38)}" stroke-width="2" stroke-linecap="round"/></g>`;
    s += P`<g transform="translate(0 ${m.mouthY})"><g data-ch="mouth">` + mouthMarkup(m, EXPR[expr0].mouth, fh.moustache ? P`<g transform="translate(0 ${-5.5 * m.hs})">` + fh.moustache + '</g>' : '') + '</g></g>';
    s += '<g data-ch="hat">' + hatMarkup(m, hat, hatCol, D) + '</g>';
    s += headClose;
    // arms last (hands can reach the chin / cross the chest in front of everything)
    var sp = sleeveSpec(outfit, c, skin);
    s += armMarkup(m, -1, sp, skin, D) + armMarkup(m, 1, sp, skin, D);
    s += '</g></g></g>'; // breath
    s += '</g></g>'; // bob, root

    var NS = 'http://www.w3.org/2000/svg';
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 's2d-char');
    g.innerHTML = D.markup() + s;
    this.el = g;
    this.parts = {};
    var self = this;
    Array.prototype.forEach.call(g.querySelectorAll('[data-ch]'), function (n) { self.parts[n.getAttribute('data-ch')] = n; });
    this.scale = 1;
    this._ch = {};
    this._seq = 0;
    this._exprs = [];
    this._talks = [];
    this._tl = null;
    this._defineChannels();
    REG.push(this);
  }

  Character.prototype._defineChannels = function () {
    var p = this.parts, self = this;
    function ch(name, els, prop, init) {
      els = els.filter(Boolean);
      if (!els.length) return;
      self._ch[name] = { els: els, prop: prop, init: init, keys: [] };
    }
    ch('x', [p.root], 'x', 0);
    ch('bob', [p.bob], 'y', 0);
    ch('breath', [p.breath], 'scaleY', 1);
    ch('tilt', [p.tiltB, p.tiltF], 'rotation', 0);
    ch('headIdle', [p.idleB, p.idleF], 'rotation', 0);
    ch('headTalk', [p.talkB, p.talkF], 'rotation', 0);
    ch('nod', [p.nodB, p.nodF], 'y', 0);
    ch('blink', [p.blinkL, p.blinkR], 'scaleY', 1);
    ch('lookX', [p.pupilL, p.pupilR], 'x', 0);
    ch('lookY', [p.pupilL, p.pupilR], 'y', 0);
    ch('browAcc', [p.browAcc], 'y', 0);
    ['L', 'R'].forEach(function (S) {
      ch('browY' + S, [p['brow' + S]], 'y', 0);
      ch('browRot' + S, [p['browR' + S]], 'rotation', 0);
      ch('sway' + S, [p['sway' + S]], 'rotation', 0);
      ch('lift' + S, [p['sway' + S]], 'y', 0);
      ch('swing' + S, [p['swing' + S]], 'rotation', 0);
      ch('sh' + S, [p['sh' + S]], 'rotation', 0);
      ch('el' + S, [p['el' + S]], 'rotation', 0);
      ch('elAdd' + S, [p['elAdd' + S]], 'rotation', 0);
      ch('wr' + S, [p['wr' + S]], 'rotation', 0);
      ['fist', 'open', 'point'].forEach(function (h) { ch('h' + S + h, [p['h' + S + h]], 'opacity', h === 'fist' ? 1 : 0); });
      ch('legY' + S, [p['leg' + S]], 'y', 0);
      ch('legRot' + S, [p['leg' + S]], 'rotation', 0);
      ch('ear' + S, [p['ear' + S]], 'x', 0);
    });
    ch('turnEyes', [p.eyes, p.brows], 'x', 0);
    ch('turnNose', [p.nose], 'x', 0);
    ch('turnMouth', [p.mouth], 'x', 0);
    ch('turnHair', [p.hairF, p.beard], 'x', 0);
    ch('turnHat', [p.hat], 'x', 0);
    MOUTHS.forEach(function (n) { ch('m_' + n, [p['m_' + n]], 'opacity', n === EXPR[self.expr0].mouth ? 1 : 0); });
    ch('mOpen', [p.mOpen], 'opacity', 0);
    ch('mOpenS', [p.mOpenS], 'scaleY', 0.2);
    ch('mOpenW', [p.mOpenS], 'scaleX', 1);
    // every transform channel rotates/scales about its local origin (the joint)
    var tEls = [];
    Object.keys(this._ch).forEach(function (k) {
      var c = self._ch[k];
      if (TRANSFORM[c.prop]) c.els.forEach(function (e) { if (tEls.indexOf(e) < 0) tEls.push(e); });
    });
    if (G.gsap) G.gsap.set(tEls, { svgOrigin: '0 0' });
    G.gsap && G.gsap.set(p.mOpenS, { scaleY: 0.2 });
    // rest pose: arms a touch away from the body, elbows soft
    this._rest = {};
    var m = this.m;
    [-1, 1].forEach(function (s) {
      var S = s < 0 ? 'L' : 'R';
      self._rest[S] = { sh: -s * 3.5, el: s * 7, wr: 0, hand: 'fist' };
      self._setInit('sh' + S, -s * 3.5);
      self._setInit('el' + S, s * 7);
    });
    if (m.heavy) { this._setInit('shL', 8); this._setInit('shR', -8); this._rest.L.sh = 8; this._rest.R.sh = -8; }
    // the starting expression also sets the brows, not only the mouth
    this._browValues(this.expr0).forEach(function (kv) { self._setInit(kv[0], kv[1]); });
  };

  Character.prototype._setInit = function (name, v) {
    var c = this._ch[name];
    if (!c) return;
    c.init = v;
    var vars = {}; vars[c.prop] = v;
    if (G.gsap) G.gsap.set(c.els, vars);
  };

  Character.prototype._bind = function (tl) {
    if (!tl) throw new Error('S2D: pass the GSAP timeline as the first argument');
    if (this._tl && this._tl !== tl) throw new Error('S2D: a character can only animate on one timeline');
    this._tl = tl;
  };

  Character.prototype._key = function (name, t, d, v, ease) {
    var c = this._ch[name];
    if (!c) return this;
    c.keys.push({ t: Math.max(0, t), d: Math.max(0, d), v: v, e: ease || 'sine.inOut', i: this._seq++ });
    return this;
  };

  Character.prototype._commit = function () {
    var tl = this._tl, self = this;
    if (!tl) return;
    this._mouthKeys();
    Object.keys(this._ch).forEach(function (name) {
      var c = self._ch[name];
      if (!c.keys.length) return;
      c.keys.sort(function (a, b) { return a.t - b.t || a.i - b.i; });
      var cur = c.init;
      for (var i = 0; i < c.keys.length; i++) {
        var k = c.keys[i], nx = c.keys[i + 1], d = k.d;
        if (nx && k.t + d > nx.t) d = Math.max(0, nx.t - k.t);
        if (k.v === cur && d === 0) continue;
        var from = {}, to = { duration: d, ease: k.e, immediateRender: false };
        from[c.prop] = cur; to[c.prop] = k.v;
        tl.fromTo(c.els, from, to, k.t);
        cur = k.v;
      }
      c.keys = [];
    });
  };

  // mouth shapes are derived from expression + talk intervals so any call order works
  Character.prototype._mouthKeys = function () {
    var self = this;
    if (!this._exprs.length && !this._talks.length) return;
    var ex = this._exprs.slice().sort(function (a, b) { return a.t - b.t; });
    var times = [];
    ex.forEach(function (e) { times.push(e.t); });
    this._talks.forEach(function (k) { times.push(k[0], k[1]); });
    times = times.filter(function (t, i) { return times.indexOf(t) === i; }).sort(function (a, b) { return a - b; });
    function exprAt(t) { var n = self.expr0; ex.forEach(function (e) { if (e.t <= t + 1e-6) n = e.name; }); return n; }
    function talking(t) { return self._talks.some(function (k) { return t >= k[0] - 1e-6 && t < k[1] - 1e-6; }); }
    var last = {};
    MOUTHS.forEach(function (n) { last['m_' + n] = n === EXPR[self.expr0].mouth ? 1 : 0; });
    last.mOpen = 0;
    times.forEach(function (t) {
      var tk = talking(t), shape = EXPR[exprAt(t)].mouth;
      MOUTHS.forEach(function (n) {
        var v = !tk && n === shape ? 1 : 0;
        if (v !== last['m_' + n]) { self._key('m_' + n, t, 0.06, v, 'none'); last['m_' + n] = v; }
      });
      var ov = tk ? 1 : 0;
      if (ov !== last.mOpen) { self._key('mOpen', t, 0.05, ov, 'none'); last.mOpen = ov; }
    });
  };

  /* ------------------------------------------------------------ public API */
  Character.prototype.place = function (x, y, scale) {
    this.scale = scale || 1;
    this.el.setAttribute('transform', 'translate(' + r2(x) + ' ' + r2(y) + ') scale(' + r2(this.scale) + ')');
    return this;
  };

  // build-time start state: { x (world offset), facing (-1..1), pose (gesture name), expression, look:[dx,dy] }
  Character.prototype.setStart = function (st) {
    var self = this;
    if (st.x != null) this._setInit('x', st.x / this.scale);
    if (st.facing != null) this._turnValues(st.facing).forEach(function (kv) { self._setInit(kv[0], kv[1]); });
    if (st.look) { this._setInit('lookX', st.look[0] * 2.4 * this.m.hs); this._setInit('lookY', st.look[1] * 1.5 * this.m.hs); }
    if (st.expression && EXPR[st.expression]) {
      var prev = EXPR[this.expr0].mouth;
      this.expr0 = st.expression;
      var now = EXPR[st.expression].mouth;
      this._setInit('m_' + prev, 0); this._setInit('m_' + now, 1);
      this._browValues(st.expression).forEach(function (kv) { self._setInit(kv[0], kv[1]); });
    }
    if (st.pose) {
      var poses = this._gesturePoses(st.pose, st.poseOpts || {});
      Object.keys(poses).forEach(function (S) {
        var p = poses[S];
        self._setInit('sh' + S, p.sh); self._setInit('el' + S, p.el); self._setInit('wr' + S, p.wr || 0);
        ['fist', 'open', 'point'].forEach(function (h) { self._setInit('h' + S + h, h === p.hand ? 1 : 0); });
      });
      this._startPose = st.pose;
    }
    return this;
  };

  Character.prototype.idle = function (tl, t0, t1, o) {
    this._bind(tl); o = o || {};
    var r = rng(o.seed != null ? o.seed : this.id + 'idle'), amt = o.amount == null ? 1 : o.amount, self = this;
    var p = r.range(3.0, 3.7), t = t0, up = true, k = 0;
    while (t < t1) { this._key('breath', t, p / 2, up ? 1 + 0.011 * amt : 1, 'sine.inOut'); t += p / 2; up = !up; }
    t = t0 + r.range(0.15, 0.7);
    while (t < t1 - 0.3) { var d = r.range(1.0, 1.7); this._key('headIdle', t, d, r.range(-1.7, 1.7) * amt, 'sine.inOut'); t += d + r.range(0.3, 1.1); }
    [-1, 1].forEach(function (s) {
      var S = s < 0 ? 'L' : 'R', tt = t0 + r.range(0, 0.7), q = 0;
      while (tt < t1) { self._key('sway' + S, tt, p / 2, (q % 2 ? -s * 1.5 : s * 0.3) * amt, 'sine.inOut'); tt += p / 2; q++; }
    });
    return this;
  };

  Character.prototype.blink = function (tl, t) {
    this._bind(tl);
    this._key('blink', t, 0.06, 0.08, 'power2.in');
    this._key('blink', t + 0.06, 0.1, 1, 'power2.out');
    return this;
  };

  Character.prototype.blinks = function (tl, t0, t1, o) {
    this._bind(tl); o = o || {};
    var r = rng(o.seed != null ? o.seed : this.id + 'blink'), gap = o.gap || [2.0, 4.2];
    var t = t0 + (o.first != null ? o.first : r.range(0.25, 1.3));
    while (t < t1 - 0.18) {
      this.blink(tl, t);
      if (r() < 0.16 && t + 0.3 < t1 - 0.18) this.blink(tl, t + 0.28);
      t += r.range(gap[0], gap[1]);
    }
    return this;
  };

  Character.prototype.talk = function (tl, t0, t1, o) {
    this._bind(tl); o = o || {};
    var r = rng(o.seed != null ? o.seed : this.id + 'talk' + t0), en = o.energy == null ? 1 : o.energy, hs = this.m.hs;
    this._talks.push([t0, t1]);
    var t = t0 + 0.02, nextGap = t0 + r.range(0.45, 1.0);
    while (t < t1 - 0.1) {
      var d = r.range(0.075, 0.13), v;
      if (t > nextGap) { v = 0.14; d = r.range(0.1, 0.16); nextGap = t + r.range(0.5, 1.1); }
      else v = r() < 0.14 ? 0.22 : clamp(r.range(0.4, 1) * en, 0.2, 1.1);
      this._key('mOpenS', t, d * 0.85, v, 'sine.inOut');
      this._key('mOpenW', t, d * 0.85, r.range(0.86, 1.08), 'sine.inOut');
      t += d;
    }
    this._key('mOpenS', t1 - 0.08, 0.08, 0.2, 'sine.out');
    this._key('mOpenW', t1 - 0.08, 0.08, 1, 'sine.out');
    if (o.nods !== false) {
      t = t0 + r.range(0.08, 0.35);
      while (t < t1 - 0.35) {
        this._key('nod', t, 0.16, -r.range(1.4, 3.2) * hs * en, 'sine.out');
        this._key('nod', t + 0.16, 0.3, 0, 'sine.inOut');
        this._key('headTalk', t, 0.45, r.range(-2.6, 2.6) * en, 'sine.inOut');
        t += r.range(0.5, 1.0);
      }
      this._key('headTalk', t1 - 0.3, 0.35, 0, 'sine.inOut');
      var nb = Math.max(1, Math.round((t1 - t0) / 1.4));
      for (var i = 0; i < nb; i++) {
        var tb = t0 + (t1 - t0) * ((i + r.range(0.2, 0.7)) / nb);
        if (tb + 0.5 > t1) continue;
        this._key('browAcc', tb, 0.12, -2.6 * hs, 'power2.out');
        this._key('browAcc', tb + 0.32, 0.22, 0, 'sine.inOut');
      }
    }
    return this;
  };

  Character.prototype._browValues = function (name) {
    var e = EXPR[name], bl = e.bL || e.b, br = e.bR || e.b, hs = this.m.hs;
    // inner-up degrees -> rotation per side (left brow: inner end at +x)
    return [['browYL', bl[0] * hs], ['browRotL', -bl[1]], ['browYR', br[0] * hs], ['browRotR', br[1]]];
  };

  Character.prototype.expression = function (tl, t, name, dur) {
    this._bind(tl);
    if (!EXPR[name]) throw new Error('S2D: unknown expression ' + name);
    var d = dur == null ? 0.22 : dur, self = this;
    this._exprs.push({ t: t, name: name });
    this._browValues(name).forEach(function (kv) { self._key(kv[0], t, d, kv[1], 'back.out(2)'); });
    return this;
  };

  Character.prototype.look = function (tl, t, dx, dy, dur) {
    this._bind(tl);
    var d = dur == null ? 0.18 : dur;
    this._key('lookX', t, d, (dx || 0) * 2.4 * this.m.hs, 'power2.out');
    this._key('lookY', t, d, (dy || 0) * 1.5 * this.m.hs, 'power2.out');
    return this;
  };

  Character.prototype._turnValues = function (dir) {
    var hs = this.m.hs, d = clamp(dir, -1, 1);
    return [['turnEyes', d * 5.5 * hs], ['turnNose', d * 8.5 * hs], ['turnMouth', d * 6 * hs], ['turnHair', d * 2.5 * hs], ['turnHat', d * 1.5 * hs],
      ['earL', (d > 0 ? d * 2 : d * 7.5) * hs], ['earR', (d > 0 ? d * 7.5 : d * 2) * hs], ['lookX', d * 1.6 * hs]];
  };

  // three-quarter head turn: dir -1 (screen-left) .. 0 (front) .. 1 (screen-right)
  Character.prototype.turn = function (tl, t, dir, dur) {
    this._bind(tl);
    var d = dur == null ? 0.3 : dur, self = this;
    this._turnValues(dir).forEach(function (kv, i) { self._key(kv[0], t + (i < 3 ? 0 : 0.03), d, kv[1], 'power2.inOut'); });
    return this;
  };

  Character.prototype.tilt = function (tl, t, deg, dur) {
    this._bind(tl);
    this._key('tilt', t, dur == null ? 0.35 : dur, deg, 'back.out(1.6)');
    return this;
  };

  Character.prototype.nod = function (tl, t, o) {
    this._bind(tl); o = o || {};
    var n = o.times || 2, a = (o.amount || 4) * this.m.hs, p = o.period || 0.32;
    for (var i = 0; i < n; i++) {
      this._key('nod', t + i * p, p * 0.45, a, 'sine.out');
      this._key('nod', t + i * p + p * 0.45, p * 0.55, 0, 'sine.inOut');
    }
    return this;
  };

  Character.prototype._gesturePoses = function (name, o) {
    var g = GEST[name], m = this.m, out = {}, self = this;
    if (!g) throw new Error('S2D: unknown gesture ' + name);
    var main = o.side === 'L' ? -1 : 1;
    var sides = g.both ? [-1, 1] : [main];
    sides.forEach(function (s) {
      var q = g.pose(m, s, o), sol = ik(q.t[0], q.t[1], m.L1, m.L2, q.pref, s);
      out[s < 0 ? 'L' : 'R'] = { sh: sol.sh, el: sol.el, wr: q.wr || 0, hand: q.hand };
    });
    if (g.other) {
      var s2 = -main, q2 = g.other(m, s2, o), sol2 = ik(q2.t[0], q2.t[1], m.L1, m.L2, q2.pref, s2);
      out[s2 < 0 ? 'L' : 'R'] = { sh: sol2.sh, el: sol2.el, wr: 0, hand: q2.hand };
    }
    return out;
  };

  Character.prototype._armTo = function (S, p, t, d, easeIn) {
    this._key('sh' + S, t, d, p.sh, easeIn || 'back.out(1.3)');
    this._key('el' + S, t + d * 0.12, d, p.el, 'power2.out');
    this._key('wr' + S, t + d * 0.2, d * 0.85, p.wr || 0, 'power2.out');
    var self = this, th = t + d * 0.4;
    ['fist', 'open', 'point'].forEach(function (h) { self._key('h' + S + h, th, 0, h === p.hand ? 1 : 0, 'none'); });
  };

  // gesture(tl, name, t0, dur, {side:'L'|'R', dir, in, out, hold})  dur <= 0 or hold:true keeps the pose
  Character.prototype.gesture = function (tl, name, t0, dur, o) {
    this._bind(tl); o = o || {};
    var g = GEST[name], self = this;
    var tin = o.in != null ? o.in : 0.32, tout = o.out != null ? o.out : 0.34;
    var hold = o.hold || !(dur > 0), t1 = t0 + (dur || 0);
    var poses = this._gesturePoses(name, o);
    Object.keys(poses).forEach(function (S) {
      self._armTo(S, poses[S], t0 + (S === 'L' && g.both ? 0.04 : 0), tin);
      if (g.wave) {
        var tt = t0 + tin, k = 0, sgn = S === 'L' ? -1 : 1;
        while (tt < (hold ? t0 + 1.6 : t1 - tout) - 0.18) { self._key('elAdd' + S, tt, 0.19, (k % 2 ? -1 : 1) * sgn * 13, 'sine.inOut'); tt += 0.19; k++; }
        self._key('elAdd' + S, tt, 0.15, 0, 'sine.out');
      }
      if (!hold) self._armTo(S, self._rest[S], t1 - tout, tout, 'power2.inOut');
    });
    if (g.lift) {
      ['L', 'R'].forEach(function (S) { self._key('lift' + S, t0, tin, g.lift * self.m.hs, 'back.out(2)'); if (!hold) self._key('lift' + S, t1 - tout, tout, 0, 'power2.inOut'); });
      this._key('tilt', t0, tin, g.tilt || 0, 'back.out(2)');
      if (!hold) this._key('tilt', t1 - tout, tout, 0, 'power2.inOut');
      this._key('browAcc', t0, tin * 0.8, (g.brows || 0) * this.m.hs, 'back.out(2)');
      if (!hold) this._key('browAcc', t1 - tout, tout, 0, 'power2.inOut');
    }
    return this;
  };
  ['point', 'pointUp', 'wave', 'raise', 'present', 'openArms', 'cheer', 'handsOnHips', 'crossArms', 'shrug', 'think'].forEach(function (n) {
    Character.prototype[n] = function (tl, t0, dur, o) { return this.gesture(tl, n, t0, dur, o); };
  });

  // back to the rest pose (useful after a held gesture)
  Character.prototype.rest = function (tl, t, dur, sides) {
    this._bind(tl);
    var self = this, d = dur == null ? 0.35 : dur;
    (sides || ['L', 'R']).forEach(function (S) { self._armTo(S, self._rest[S], t, d, 'power2.inOut'); });
    return this;
  };

  // walk across: dx in world units (+ right). Legs lift alternately, arms swing, body bobs.
  Character.prototype.walk = function (tl, t0, t1, o) {
    this._bind(tl); o = o || {};
    var dx = (o.dx || 0) / this.scale, step = o.step || 0.34, lift = (o.lift || 11) * this.m.hs, self = this;
    var cur = this._xAt(t0);
    this._key('x', t0, t1 - t0, cur + dx, o.ease || 'none');
    var n = Math.max(2, Math.round((t1 - t0) / step)), sd = (t1 - t0) / n;
    for (var i = 0; i < n; i++) {
      // front-view step: the lifted leg rises and opens slightly outward (legs never cross)
      var ts = t0 + i * sd, S = i % 2 ? 'R' : 'L';
      this._key('legY' + S, ts, sd * 0.5, -lift, 'sine.out');
      this._key('legY' + S, ts + sd * 0.5, sd * 0.5, 0, 'sine.in');
      this._key('legRot' + S, ts, sd * 0.5, S === 'L' ? 2.5 : -2.5, 'sine.out');
      this._key('legRot' + S, ts + sd * 0.5, sd * 0.5, 0, 'sine.in');
      this._key('bob', ts, sd * 0.5, -4.5 * this.m.hs, 'sine.out');
      this._key('bob', ts + sd * 0.5, sd * 0.5, 0, 'sine.in');
      this._key('swingL', ts, sd, (i % 2 ? 1 : -1) * 8, 'sine.inOut');
      this._key('swingR', ts, sd, (i % 2 ? 1 : -1) * 8, 'sine.inOut');
    }
    this._key('swingL', t1, 0.22, 0, 'sine.out');
    this._key('swingR', t1, 0.22, 0, 'sine.out');
    this._key('legRotL', t1, 0.18, 0, 'sine.out');
    this._key('legRotR', t1, 0.18, 0, 'sine.out');
    if (o.face !== false && dx) {
      this.turn(tl, t0, dx > 0 ? 0.7 : -0.7, 0.25);
      if (o.faceBack !== false) this.turn(tl, t1 + 0.05, o.endFacing || 0, 0.3);
    }
    return this;
  };

  Character.prototype.slide = function (tl, t0, t1, dx, ease) {
    this._bind(tl);
    this._key('x', t0, t1 - t0, this._xAt(t0) + dx / this.scale, ease || 'power2.inOut');
    return this;
  };

  Character.prototype._xAt = function (t) {
    var c = this._ch.x, v = c.init;
    c.keys.slice().sort(function (a, b) { return a.t - b.t; }).forEach(function (k) { if (k.t < t) v = k.v; });
    return v;
  };

  // hop: a small anticipation-squash jump (reaction beat)
  Character.prototype.hop = function (tl, t, h) {
    this._bind(tl);
    var a = (h || 26) * this.m.hs;
    this._key('bob', t, 0.1, 4 * this.m.hs, 'power2.out');
    this._key('bob', t + 0.1, 0.2, -a, 'power2.out');
    this._key('bob', t + 0.3, 0.22, 0, 'power2.in');
    return this;
  };

  S2D.makeCharacter = function (opts) { return new Character(opts); };
  S2D.Character = Character;

  // emit every queued key for every character bound to tl (call once, after all animation calls)
  S2D.commit = function (tl) {
    REG.forEach(function (c) { if (c._tl === tl) c._commit(); });
    if (S2D._sceneCommits) S2D._sceneCommits.forEach(function (f) { f(tl); });
    return tl;
  };
})(typeof window !== 'undefined' ? window : this);
