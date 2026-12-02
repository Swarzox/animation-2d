/* style2d / sets2d.js
 * Flat illustrated backgrounds (SVG) for the chars2d.js characters, plus a scene helper.
 * Load after chars2d.js.
 *
 *   var sc = S2D.makeScene(hostDiv, { set: 'western', view: [0, 0, 1920, 1080], seed: 3 });
 *   sc.add(character, x, scale);        // stands on sc.floorY; later adds are in front
 *   sc.animate(tl, t0, t1);             // gentle set motion inside [t0, t1] (finite, seek-safe)
 *
 * World units: the 16:9 frame is x 0..1920, y 0..1080. Every set is drawn far beyond it
 * (x -640..2560, y -1300..1700) so a vertical crop (e.g. view [420,-560,1080,1920]),
 * a zoom-out or a camera pan never shows an edge. No text is drawn in the art: signs,
 * boards and screens are blank so labels can be added in HTML.
 */
(function (G) {
  'use strict';
  var S2D = (G.S2D = G.S2D || {});
  if (!S2D.P) throw new Error('sets2d.js: load chars2d.js first');
  var INK = S2D.INK, P = S2D.P, rng = S2D.rng, mix = S2D.color.mix, shade = S2D.color.shade;
  var NS = 'http://www.w3.org/2000/svg';
  var X0 = -640, X1 = 2560, Y0 = -1300, Y1 = 1700, WW = X1 - X0, HH = Y1 - Y0;
  var SUID = 0;

  /* --------------------------------------------------------------- helpers */
  function lgY(id, y0, y1, stops) {
    return '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" y1="' + y0 + '" x2="0" y2="' + y1 + '">' +
      stops.map(function (s) {
        return '<stop offset="' + Math.max(0, Math.min(1, (s[0] - y0) / (y1 - y0))).toFixed(4) + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>';
      }).join('') + '</linearGradient>';
  }
  function lgX(id, x0, x1, stops) {
    return '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + x0 + '" y1="0" x2="' + x1 + '" y2="0">' +
      stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>'; }).join('') + '</linearGradient>';
  }
  function rgr(id, cx, cy, r, stops) {
    return '<radialGradient id="' + id + '" gradientUnits="userSpaceOnUse" cx="' + cx + '" cy="' + cy + '" r="' + r + '">' +
      stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '" stop-opacity="' + (s[2] == null ? 1 : s[2]) + '"/>'; }).join('') + '</radialGradient>';
  }
  function full(fill, y0, y1) { return P`<rect x="${X0}" y="${y0 == null ? Y0 : y0}" width="${WW}" height="${(y1 == null ? Y1 : y1) - (y0 == null ? Y0 : y0)}" fill="${fill}"/>`; }
  var ST = 'stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"';
  var ST2 = 'stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"';

  // pivot wrapper: animated group sits at (x,y) with its own origin on the pivot
  function at(x, y, name, inner, extra) { return P`<g transform="translate(${x} ${y})"><g data-a="${name}"${extra || ''}>` + inner + '</g></g>'; }

  function cloud(x, y, w, col, op, name) {
    var h = w * 0.26;
    return P`<g data-a="${name || 'cloud'}" style="opacity:${op}"><g transform="translate(${x} ${y})" fill="${col}">` +
      P`<rect x="${-w / 2}" y="${-h * 0.5}" width="${w}" height="${h}" rx="${h / 2}"/><circle cx="${-w * 0.17}" cy="${-h * 0.45}" r="${h * 0.62}"/>` +
      P`<circle cx="${w * 0.1}" cy="${-h * 0.62}" r="${h * 0.85}"/><circle cx="${w * 0.31}" cy="${-h * 0.3}" r="${h * 0.52}"/></g></g>`;
  }

  function stars(r, n, y0, y1, op) {
    var gs = ['', '', ''];
    for (var i = 0; i < n; i++) {
      var x = r.range(X0, X1), y = r.range(y0, y1), rad = r.range(1.1, 2.8), g = i % 3;
      if (r() < 0.1) {
        var k = rad * 2.6;
        gs[g] += P`<path d="M${x} ${y - k}L${x + k * 0.25} ${y - k * 0.25}L${x + k} ${y}L${x + k * 0.25} ${y + k * 0.25}L${x} ${y + k}L${x - k * 0.25} ${y + k * 0.25}L${x - k} ${y}L${x - k * 0.25} ${y - k * 0.25}Z" fill="#fff6dc"/>`;
      } else gs[g] += P`<circle cx="${x}" cy="${y}" r="${rad}" fill="#fff6dc"/>`;
    }
    return gs.map(function (s, i) { return '<g data-a="tw' + i + '" style="opacity:' + op + '">' + s + '</g>'; }).join('');
  }

  function ridge(r, x0, x1, base, top0, top1, step, col, stroke) {
    var d = P`M${x0} ${base}L${x0} ${r.range(top0, top1)}`, x = x0;
    while (x < x1) {
      var px = x + step * r.range(0.35, 0.65), py = r.range(top0, top1 - (top1 - top0) * 0.25);
      x += step * r.range(0.8, 1.2);
      d += P`L${px} ${py}L${x} ${py + r.range(30, 90)}`;
    }
    d += P`L${x1} ${base}Z`;
    return '<path d="' + d + '" fill="' + col + '"' + (stroke ? ' ' + stroke : '') + '/>';
  }

  function hills(r, x0, x1, base, yMid, amp, n, col, stroke) {
    var d = P`M${x0} ${base}L${x0} ${yMid}`, w = (x1 - x0) / n;
    for (var i = 0; i < n; i++) {
      var xa = x0 + w * i, xb = xa + w, yb = yMid + r.range(-amp, amp) * 0.4;
      d += P`C${xa + w * 0.35} ${yMid - amp * r.range(0.6, 1.2)} ${xb - w * 0.35} ${yMid - amp * r.range(0.6, 1.2)} ${xb} ${yb}`;
    }
    d += P`L${x1} ${base}Z`;
    return '<path d="' + d + '" fill="' + col + '"' + (stroke ? ' ' + stroke : '') + '/>';
  }

  function tuft(x, y, s, col) {
    return P`<path d="M${x - 8 * s} ${y}L${x - 5 * s} ${y - 11 * s}L${x - 2 * s} ${y}M${x - 2 * s} ${y}L${x + 1 * s} ${y - 15 * s}L${x + 3 * s} ${y}M${x + 3 * s} ${y}L${x + 7 * s} ${y - 9 * s}L${x + 8 * s} ${y}" fill="none" stroke="${col}" stroke-width="${2.6 * s}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function tufts(r, n, xa, xb, ya, yb, col, sc) {
    var s = '';
    for (var i = 0; i < n; i++) { var y = r.range(ya, yb); s += tuft(r.range(xa, xb), y, (sc || 1) * (0.7 + (y - ya) / (yb - ya + 1) * 0.6), col); }
    return s;
  }

  function pine(x, base, h, col, stroke) {
    var w = h * 0.42, s = '', st = stroke ? ' ' + stroke : '';
    s += P`<rect x="${x - h * 0.035}" y="${base - h * 0.16}" width="${h * 0.07}" height="${h * 0.17}" fill="${shade(col, -0.25)}"${st}/>`;
    for (var i = 0; i < 3; i++) {
      var tY = base - h * (0.52 + i * 0.24) - h * 0.1, bY = base - h * (0.12 + i * 0.22), ww = w * (1 - i * 0.24);
      s += P`<path d="M${x} ${tY}L${x + ww / 2} ${bY}Q${x} ${bY + h * 0.04} ${x - ww / 2} ${bY}Z" fill="${col}"${st}/>`;
    }
    return s;
  }

  function roundTree(x, base, h, trunk, leaf, stroke) {
    var st = stroke ? ' ' + ST : '';
    return P`<path d="M${x - h * 0.04} ${base}L${x - h * 0.03} ${base - h * 0.55}L${x + h * 0.03} ${base - h * 0.55}L${x + h * 0.04} ${base}Z" fill="${trunk}"${st}/>` +
      P`<circle cx="${x - h * 0.16}" cy="${base - h * 0.62}" r="${h * 0.22}" fill="${leaf}"${st}/><circle cx="${x + h * 0.17}" cy="${base - h * 0.66}" r="${h * 0.22}" fill="${shade(leaf, -0.08)}"${st}/>` +
      P`<circle cx="${x}" cy="${base - h * 0.82}" r="${h * 0.26}" fill="${leaf}"${st}/>`;
  }

  // a row of city buildings with seeded lit windows (lit windows go in data-a="win*" groups)
  function skyline(r, x0, x1, base, hMin, hMax, col, winCol, litP, wMin, wMax, wsz, stroke) {
    var s = '', wins = ['', '', ''], x = x0;
    while (x < x1) {
      var w = r.range(wMin, wMax), h = r.range(hMin, hMax), top = base - h;
      s += P`<rect x="${x}" y="${top}" width="${w}" height="${h + 4}" fill="${col}"${stroke ? ' ' + stroke : ''}/>`;
      if (r() < 0.35) s += P`<rect x="${x + w * 0.3}" y="${top - h * 0.06}" width="${w * 0.4}" height="${h * 0.06 + 2}" fill="${col}"/>`;
      if (r() < 0.25) s += P`<rect x="${x + w * 0.62}" y="${top - h * 0.16}" width="3" height="${h * 0.16}" fill="${col}"/>`;
      var gx = wsz * 1.9, gy = wsz * 2.1;
      for (var wx = x + wsz * 1.1; wx < x + w - wsz * 1.6; wx += gx) {
        for (var wy = top + wsz * 1.4; wy < base - wsz * 2.2; wy += gy) {
          if (r() < litP) wins[Math.floor(r() * 3)] += P`<rect x="${wx}" y="${wy}" width="${wsz}" height="${wsz * 1.25}" fill="${winCol}"/>`;
          else if (stroke) s += P`<rect x="${wx}" y="${wy}" width="${wsz}" height="${wsz * 1.25}" fill="${shade(col, -0.15)}"/>`;
        }
      }
      x += w + r.range(-6, 10);
    }
    return s + wins.map(function (w, i) { return '<g data-a="win' + i + '">' + w + '</g>'; }).join('');
  }

  /* ================================================================= SETS */
  var SETS = {};

  /* ---- western main street at sunset */
  SETS.western = function (r, o, id) {
    var defs = '', b = '';
    defs += lgY(id + 'sky', -1300, 905, [[-1300, '#140e2c'], [0, '#2f1e56'], [330, '#6c356f'], [600, '#bf5169'], [790, '#ec865b'], [905, '#f7b66d']]);
    defs += rgr(id + 'sun', 0, 0, 560, [[0, '#ffe3a4', 0.85], [0.25, '#ffbd73', 0.45], [1, '#ff8a68', 0]]);
    defs += lgY(id + 'gr', 900, 1700, [[900, '#c78b56'], [1080, '#ad713f'], [1700, '#8a5733']]);
    b += full('url(#' + id + 'sky)');
    b += stars(r, 70, -1250, 420, 0.6);
    b += at(960, 812, 'glow', '<circle cx="0" cy="0" r="560" fill="url(#' + id + 'sun)"/>');
    b += '<circle cx="960" cy="812" r="104" fill="#ffe1a0"/>';
    b += cloud(260, 190, 250, '#b65a7c', 0.75) + cloud(1450, 135, 330, '#b65a7c', 0.7) + cloud(1840, 330, 190, '#c9677e', 0.65) + cloud(-260, 260, 260, '#b65a7c', 0.7) + cloud(2320, 200, 280, '#b65a7c', 0.7) + cloud(700, -220, 300, '#8a477a', 0.6);
    b += ridge(r, X0, X1, 910, 735, 850, 170, '#5a336e');
    b += P`<path d="M520 910L560 770L700 760L740 910ZM1240 910L1290 790L1460 785L1500 910Z" fill="#76406f"/>`;
    b += full('url(#' + id + 'gr)', 895, Y1);
    // storefronts
    var B = [
      [-600, 380, 400, '#9d6b45', { para: 'step', win: 3, door: 'door' }],
      [-180, 380, 330, '#b07a4c', { para: 'flat', win: 2, door: 'door' }],
      [20, 380, 430, '#b9835a', { para: 'step', win: 3, door: 'door' }],
      [425, 375, 470, '#8f5c3d', { para: 'curve', win: 2, door: 'batwing' }],
      [1130, 330, 360, '#a87750', { para: 'flat', win: 2, door: 'door', bars: true }],
      [1480, 420, 420, '#94603f', { para: 'step', win: 3, door: 'door' }],
      [1920, 360, 380, '#b07a4c', { para: 'curve', win: 2, door: 'door' }],
      [2300, 300, 340, '#9d6b45', { para: 'flat', win: 2, door: 'door' }]
    ];
    B.forEach(function (q, i) { b += wbuild(r, q[0], q[1], q[2], q[3], q[4], id + 'wb' + i); });
    // hitching rail + barrels + trough
    b += P`<rect x="810" y="880" width="300" height="10" rx="3" fill="#6b4329" ${ST}/><rect x="826" y="880" width="12" height="44" fill="#5a3722" ${ST}/><rect x="1082" y="880" width="12" height="44" fill="#5a3722" ${ST}/>`;
    b += barrel(452, 918, 1) + barrel(492, 922, 0.9) + barrel(1500, 920, 1);
    b += P`<path d="M1520 936L1700 936L1690 902L1530 902Z" fill="#7a4d2e" ${ST}/><path d="M1536 908L1684 908" stroke="#6fa3c2" stroke-width="5"/>`;
    // wheel ruts and tufts
    b += P`<path d="M${X0} 1060Q960 1010 ${X1} 1070M${X0} 1190Q960 1130 ${X1} 1200" fill="none" stroke="#9a6438" stroke-width="5" opacity="0.45"/>`;
    b += tufts(r, 60, X0, X1, 945, 1500, '#7d5230', 1.15);
    for (var i = 0; i < 18; i++) { var sx = r.range(X0, X1), sy = r.range(960, 1500); b += P`<ellipse cx="${sx}" cy="${sy}" rx="${r.range(6, 13)}" ry="${r.range(3, 6)}" fill="#8c5a36" opacity="0.7"/>`; }
    var dust = '';
    for (i = 0; i < 16; i++) dust += P`<circle cx="${r.range(-200, 2100)}" cy="${r.range(620, 1000)}" r="${r.range(1.5, 3.2)}" fill="#ffe0b0"/>`;
    b += '<g data-a="dust" style="opacity:0.55">' + dust + '</g>';
    return {
      defs: defs, back: b, front: '', floorY: 975,
      anim: function (A) { A.drift('cloud', 26, 60); A.twinkle(0.6); A.pulse('glow', 1.05, 3.2); A.drift('dust', 30, 50, -12); }
    };
  };

  function barrel(x, base, s) {
    var w = 34 * s, h = 46 * s;
    return P`<path d="M${x - w / 2} ${base}Q${x - w * 0.62} ${base - h / 2} ${x - w / 2} ${base - h}L${x + w / 2} ${base - h}Q${x + w * 0.62} ${base - h / 2} ${x + w / 2} ${base}Z" fill="#8a5632" ${ST}/>` +
      P`<path d="M${x - w * 0.56} ${base - h * 0.28}L${x + w * 0.56} ${base - h * 0.28}M${x - w * 0.56} ${base - h * 0.72}L${x + w * 0.56} ${base - h * 0.72}" stroke="#3e2a22" stroke-width="3.2"/>`;
  }

  function wbuild(r, x, w, h, col, k, cid) {
    var base = 905, top = base - h, s = '', dark = shade(col, -0.24), pt = top - 42;
    var face;
    if (k.para === 'curve') face = P`M${x} ${base}L${x} ${top}L${x + w * 0.16} ${top}Q${x + w * 0.5} ${pt - 40} ${x + w * 0.84} ${top}L${x + w} ${top}L${x + w} ${base}Z`;
    else if (k.para === 'step') face = P`M${x} ${base}L${x} ${top}L${x + w * 0.12} ${top}L${x + w * 0.12} ${pt}L${x + w * 0.88} ${pt}L${x + w * 0.88} ${top}L${x + w} ${top}L${x + w} ${base}Z`;
    else face = P`M${x} ${base}L${x} ${top}L${x + w} ${top}L${x + w} ${base}Z`;
    s += P`<path d="${face}" fill="${col}"/>`;
    var planks = '';
    for (var px = x + 22; px < x + w; px += 24) planks += P`M${px} ${pt - 60}L${px} ${base}`;
    s += P`<clipPath id="${cid}"><path d="${face}"/></clipPath><g clip-path="url(#${cid})"><path d="${planks}" stroke="${dark}" stroke-width="1.6" opacity="0.35"/></g>`;
    s += P`<path d="${face}" fill="none" ${ST}/>`;
    // shading on the right third of the facade
    s += P`<path d="M${x + w * 0.78} ${top}L${x + w} ${top}L${x + w} ${base}L${x + w * 0.78} ${base}Z" fill="#1c0a1e" opacity="0.1"/>`;
    s += P`<rect x="${x - 6}" y="${top - 6}" width="${w + 12}" height="12" fill="${dark}" ${ST}/>`;
    // blank sign board
    var sw = w * 0.56, sh = 42, sx = x + (w - sw) / 2, sY = k.para === 'flat' ? top + 18 : pt + (top - pt) / 2 - 2;
    s += P`<rect x="${sx}" y="${sY}" width="${sw}" height="${sh}" rx="3" fill="#ead8b0" ${ST}/><circle cx="${sx + 8}" cy="${sY + 8}" r="2" fill="${INK}"/><circle cx="${sx + sw - 8}" cy="${sY + 8}" r="2" fill="${INK}"/>`;
    // upper windows
    var n = k.win, ww = 46, wh = 62, gap = (w - n * ww) / (n + 1), wy = top + (k.para === 'flat' ? 84 : 46);
    for (var i = 0; i < n; i++) {
      var wx = x + gap + i * (ww + gap);
      s += P`<rect x="${wx - 5}" y="${wy - 5}" width="${ww + 10}" height="${wh + 10}" fill="${dark}" ${ST}/><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="#f2c56b"/><path d="M${wx + ww / 2} ${wy}L${wx + ww / 2} ${wy + wh}M${wx} ${wy + wh * 0.45}L${wx + ww} ${wy + wh * 0.45}" stroke="${dark}" stroke-width="4"/>`;
    }
    // porch roof + posts
    var py = base - 245;
    s += P`<path d="M${x - 14} ${py}L${x + w + 14} ${py}L${x + w + 28} ${py + 24}L${x - 28} ${py + 24}Z" fill="${shade(col, -0.32)}" ${ST}/>`;
    s += P`<rect x="${x - 18}" y="${py + 24}" width="12" height="${base - py - 20}" fill="${shade(col, -0.36)}" ${ST}/><rect x="${x + w + 6}" y="${py + 24}" width="12" height="${base - py - 20}" fill="${shade(col, -0.36)}" ${ST}/>`;
    s += P`<path d="M${x - 20} ${py + 24}L${x + w + 20} ${py + 24}L${x + w + 20} ${py + 40}L${x - 20} ${py + 40}Z" fill="#1c0a1e" opacity="0.18"/>`;
    // ground floor: door + windows
    var dw = 66, dh = 118, dx = x + w / 2 - dw / 2, dy = base - dh - 4;
    if (k.door === 'batwing') {
      s += P`<rect x="${dx - 6}" y="${dy - 6}" width="${dw + 12}" height="${dh + 10}" fill="#2e1b14" ${ST}/>`;
      s += P`<path d="M${dx} ${dy + 34}L${dx + dw / 2 - 2} ${dy + 30}L${dx + dw / 2 - 2} ${dy + 84}L${dx} ${dy + 84}ZM${dx + dw} ${dy + 34}L${dx + dw / 2 + 2} ${dy + 30}L${dx + dw / 2 + 2} ${dy + 84}L${dx + dw} ${dy + 84}Z" fill="${shade(col, 0.1)}" ${ST}/>`;
    } else {
      s += P`<rect x="${dx - 6}" y="${dy - 6}" width="${dw + 12}" height="${dh + 10}" fill="${dark}" ${ST}/><rect x="${dx}" y="${dy}" width="${dw}" height="${dh}" fill="#4a2e1e"/><rect x="${dx + 8}" y="${dy + 10}" width="${dw - 16}" height="40" fill="#f2c56b" opacity="0.85"/><circle cx="${dx + dw - 12}" cy="${dy + dh * 0.6}" r="3.5" fill="#d9b25a"/>`;
    }
    [x + w * 0.08, x + w * 0.92 - 74].forEach(function (lx) {
      if (Math.abs(lx + 37 - (x + w / 2)) < 80) return;
      s += P`<rect x="${lx - 5}" y="${base - 178}" width="84" height="96" fill="${dark}" ${ST}/><rect x="${lx}" y="${base - 173}" width="74" height="86" fill="#f0bd62"/><path d="M${lx + 37} ${base - 173}L${lx + 37} ${base - 87}" stroke="${dark}" stroke-width="4"/>`;
      if (k.bars) s += P`<path d="M${lx + 12} ${base - 173}L${lx + 12} ${base - 87}M${lx + 25} ${base - 173}L${lx + 25} ${base - 87}M${lx + 49} ${base - 173}L${lx + 49} ${base - 87}M${lx + 62} ${base - 173}L${lx + 62} ${base - 87}" stroke="${INK}" stroke-width="3"/>`;
    });
    // boardwalk
    s += P`<rect x="${x - 26}" y="${base - 4}" width="${w + 52}" height="18" fill="#7a5236" ${ST}/>`;
    return s;
  }

  /* ---- open landscape at sunset */
  SETS.sunset = function (r, o, id) {
    var defs = '', b = '';
    defs += lgY(id + 'sky', -1300, 880, [[-1300, '#241a4c'], [0, '#4b2a6a'], [380, '#a7436d'], [640, '#ee7a58'], [800, '#fbb468'], [880, '#fedd9e']]);
    defs += rgr(id + 'sun', 0, 0, 620, [[0, '#fff0b8', 0.9], [0.22, '#ffcb7c', 0.5], [1, '#ff8c63', 0]]);
    defs += lgY(id + 'gr', 860, 1700, [[860, '#4f2d55'], [1100, '#3b2244'], [1700, '#261631']]);
    b += full('url(#' + id + 'sky)');
    b += at(1250, 800, 'glow', '<circle cx="0" cy="0" r="620" fill="url(#' + id + 'sun)"/>');
    b += '<circle cx="1250" cy="805" r="128" fill="#ffe7ad"/>';
    b += cloud(380, 300, 420, '#e07c7c', 0.55) + cloud(1600, 230, 520, '#d0677f', 0.5) + cloud(900, 120, 300, '#b8557e', 0.55) + cloud(-300, 200, 380, '#c25e7f', 0.5) + cloud(2250, 330, 360, '#e07c7c', 0.5);
    b += cloud(1150, 520, 360, '#f2a07a', 0.45);
    var birds = '';
    [[620, 360, 1], [670, 330, 0.8], [700, 380, 0.7], [1480, 420, 0.8], [1520, 400, 0.6]].forEach(function (q) {
      birds += P`<path d="M${q[0] - 12 * q[2]} ${q[1]}Q${q[0] - 6 * q[2]} ${q[1] - 7 * q[2]} ${q[0]} ${q[1]}Q${q[0] + 6 * q[2]} ${q[1] - 7 * q[2]} ${q[0] + 12 * q[2]} ${q[1]}" fill="none" stroke="#3a2140" stroke-width="${3 * q[2]}" stroke-linecap="round"/>`;
    });
    b += '<g data-a="birds">' + birds + '</g>';
    b += hills(r, X0, X1, 1000, 790, 70, 7, '#8a4270');
    b += hills(r, X0, X1, 1000, 850, 55, 6, '#6a3463');
    b += roundTree(1660, 862, 230, '#3a2240', '#4a2a4e');
    b += full('url(#' + id + 'gr)', 880, Y1);
    b += hills(r, X0, X1, 1000, 905, 22, 5, '#4f2d55');
    b += tufts(r, 55, X0, X1, 930, 1500, '#2c1934', 1.2);
    return { defs: defs, back: b, front: '', floorY: 975,
      anim: function (A) { A.drift('cloud', 30, 70); A.pulse('glow', 1.05, 3.6); A.drift('birds', 120, 120, -20); } };
  };

  /* ---- night sky, hills, moon */
  SETS.night = function (r, o, id) {
    var defs = '', b = '';
    defs += lgY(id + 'sky', -1300, 900, [[-1300, '#05081a'], [100, '#0d1636'], [560, '#1a2853'], [900, '#33477c']]);
    defs += rgr(id + 'moon', 0, 0, 300, [[0, '#dfe7ff', 0.5], [0.3, '#b9c8ff', 0.18], [1, '#8aa0ff', 0]]);
    defs += lgY(id + 'gr', 880, 1700, [[880, '#1d2a40'], [1700, '#0e1522']]);
    b += full('url(#' + id + 'sky)');
    b += stars(r, 170, -1250, 760, 0.95);
    b += at(1460, 230, 'glow', '<circle cx="0" cy="0" r="300" fill="url(#' + id + 'moon)"/>');
    b += P`<circle cx="1460" cy="230" r="72" fill="#f4f0dc" ${ST}/><circle cx="1438" cy="210" r="13" fill="#e2dcbf"/><circle cx="1484" cy="252" r="9" fill="#e2dcbf"/><circle cx="1470" cy="200" r="6" fill="#e2dcbf"/>`;
    b += cloud(500, 330, 380, '#2c3d6e', 0.6) + cloud(1800, 420, 300, '#2c3d6e', 0.5) + cloud(-200, 260, 340, '#2c3d6e', 0.55) + cloud(1100, 120, 260, '#2a3a66', 0.45);
    b += hills(r, X0, X1, 1000, 770, 80, 6, '#1b2747');
    for (var i = 0; i < 10; i++) b += pine(r.range(X0, X1), r.range(800, 840), r.range(110, 170), '#141f3a');
    // a cabin with a lit window on the far hill
    b += P`<path d="M1120 820L1120 770L1150 742L1180 770L1180 820Z" fill="#141c33"/><rect x="1138" y="784" width="14" height="14" fill="#f7cf74"/>`;
    b += hills(r, X0, X1, 1000, 860, 45, 5, '#16213c');
    b += full('url(#' + id + 'gr)', 900, Y1);
    b += hills(r, X0, X1, 1000, 918, 16, 6, '#1d2a40');
    b += pine(110, 935, 420, '#0f1830', ST2) + pine(-120, 940, 520, '#0d152b', ST2) + pine(1820, 935, 440, '#0f1830', ST2) + pine(2060, 940, 520, '#0d152b', ST2);
    b += tufts(r, 45, X0, X1, 950, 1500, '#0d1420', 1.2);
    return { defs: defs, back: b, front: '', floorY: 975,
      anim: function (A) { A.twinkle(0.95); A.pulse('glow', 1.06, 3.4); A.drift('cloud', 20, 45); } };
  };

  /* ---- living room interior with a dusk city window */
  SETS.livingroom = function (r, o, id) {
    var defs = '', b = '';
    defs += lgY(id + 'wall', -1300, 900, [[-1300, '#9c765b'], [150, '#c79f79'], [900, '#b48b66']]);
    defs += lgY(id + 'floor', 900, 1700, [[900, '#8d5c3b'], [1250, '#714730'], [1700, '#5a3825']]);
    defs += lgY(id + 'win', 260, 715, [[260, '#3e3373'], [520, '#a3477a'], [715, '#f39a68']]);
    defs += rgr(id + 'lamp', 0, 0, 330, [[0, '#ffe3a2', 0.75], [0.35, '#ffcf7c', 0.3], [1, '#ffbf6a', 0]]);
    b += full('url(#' + id + 'wall)', Y0, 905);
    b += P`<rect x="${X0}" y="-140" width="${WW}" height="26" fill="#9a7458" ${ST}/><rect x="${X0}" y="${Y0}" width="${WW}" height="${1300 - 140}" fill="#d8c3a8"/>`;
    // wainscot
    b += P`<rect x="${X0}" y="640" width="${WW}" height="265" fill="#a27a5b"/><rect x="${X0}" y="632" width="${WW}" height="14" fill="#8a654b" ${ST}/>`;
    for (var px = X0 + 40; px < X1; px += 150) b += P`<rect x="${px}" y="672" width="118" height="200" rx="4" fill="none" stroke="#8d684d" stroke-width="3"/>`;
    // window with city
    var wx = 1150, wy = 260, ww = 420, wh = 455;
    var clip = id + 'wclip';
    defs += P`<clipPath id="${clip}"><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}"/></clipPath>`;
    b += P`<rect x="${wx - 22}" y="${wy - 22}" width="${ww + 44}" height="${wh + 44}" fill="#efe4d2" ${ST}/>`;
    b += P`<g clip-path="url(#${clip})"><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="url(#${id}win)"/>` +
      P`<circle cx="${wx + 300}" cy="${wy + 110}" r="26" fill="#ffe9b8" opacity="0.9"/>` +
      skyline(r, wx - 20, wx + ww + 20, wy + wh + 4, 120, 300, '#3a2c62', '#ffd27a', 0.35, 46, 90, 7) + '</g>';
    b += P`<path d="M${wx + ww / 2} ${wy}L${wx + ww / 2} ${wy + wh}M${wx} ${wy + wh * 0.48}L${wx + ww} ${wy + wh * 0.48}" stroke="#efe4d2" stroke-width="14"/><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="none" ${ST}/>`;
    b += P`<rect x="${wx - 40}" y="${wy + wh + 18}" width="${ww + 80}" height="20" rx="3" fill="#e3d6c1" ${ST}/>`;
    // curtains
    [[wx - 110, 1], [wx + ww + 30, -1]].forEach(function (q) {
      var cx = q[0], cw = 80;
      b += P`<path d="M${cx} ${wy - 50}L${cx + cw} ${wy - 50}Q${cx + cw - 10} ${wy + 260} ${cx + cw * 0.72} ${wy + 300}Q${cx + cw + 6} ${wy + 420} ${cx + cw + 4} ${wy + wh + 40}L${cx - 4} ${wy + wh + 40}Q${cx - 6} ${wy + 300} ${cx} ${wy - 50}Z" fill="#b44a41" ${ST}/>`;
      b += P`<path d="M${cx + 26} ${wy - 46}Q${cx + 22} ${wy + 200} ${cx + 30} ${wy + wh + 36}M${cx + 54} ${wy - 46}Q${cx + 48} ${wy + 240} ${cx + 56} ${wy + wh + 36}" fill="none" stroke="#8f3530" stroke-width="3"/>`;
      b += P`<rect x="${cx + cw * 0.5 - 14}" y="${wy + 288}" width="38" height="12" rx="5" fill="#e0b04a" ${ST2}/>`;
    });
    b += P`<rect x="${wx - 150}" y="${wy - 62}" width="${ww + 300}" height="14" rx="7" fill="#6b4a36" ${ST2}/>`;
    // frames over the sofa
    b += frame(200, 300, 170, 120, id + 'f1', '#7fb0c8', '#6a9a62', '#e9a65a') + frame(420, 330, 100, 140, id + 'f2', '#e7b07a', '#a35d5d', '#f4d58a');
    // sofa
    b += sofa(120, 905, 540, '#3f7088');
    // floor
    b += full('url(#' + id + 'floor)', 900, Y1);
    b += P`<rect x="${X0}" y="884" width="${WW}" height="22" fill="#6b4a36" ${ST}/>`;
    [946, 1000, 1068, 1150, 1250, 1370, 1510].forEach(function (y, i) {
      b += P`<path d="M${X0} ${y}L${X1} ${y}" stroke="#5e3b27" stroke-width="2.4" opacity="0.6"/>`;
      for (var sx = X0 + (i % 2 ? 120 : 0); sx < X1; sx += 260) b += P`<path d="M${sx} ${y}L${sx} ${y + (i ? 30 + i * 8 : 40)}" stroke="#5e3b27" stroke-width="2" opacity="0.45"/>`;
    });
    b += P`<ellipse cx="960" cy="1015" rx="640" ry="78" fill="#7a3a3c" ${ST}/><ellipse cx="960" cy="1015" rx="600" ry="62" fill="none" stroke="#b25e4f" stroke-width="6"/>`;
    // plant + lamp
    b += plant(1700, 905, 1);
    b += at(1840, 520, 'lampglow', '<circle cx="0" cy="0" r="330" fill="url(#' + id + 'lamp)"/>');
    b += P`<rect x="1834" y="540" width="10" height="355" fill="#3b2c2a" ${ST2}/><ellipse cx="1839" cy="900" rx="44" ry="10" fill="#3b2c2a" ${ST2}/>`;
    b += P`<path d="M1792 548L1886 548L1866 474L1812 474Z" fill="#f2dcac" ${ST}/>`;
    return { defs: defs, back: b, front: '', floorY: 985,
      anim: function (A) { A.pulse('lampglow', 1.04, 2.6, 0.9); A.blink(['win0', 'win1', 'win2']); } };
  };

  function frame(x, y, w, h, id, sky, hill, sun) {
    return P`<rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" fill="#5c3c2a" ${ST}/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${sky}"/>` +
      P`<circle cx="${x + w * 0.7}" cy="${y + h * 0.32}" r="${Math.min(w, h) * 0.12}" fill="${sun}"/><path d="M${x} ${y + h}L${x} ${y + h * 0.7}Q${x + w * 0.35} ${y + h * 0.45} ${x + w * 0.6} ${y + h * 0.68}Q${x + w * 0.8} ${y + h * 0.55} ${x + w} ${y + h * 0.66}L${x + w} ${y + h}Z" fill="${hill}"/>` +
      P`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="2"/>`;
  }
  function sofa(x, base, w, col) {
    var d = shade(col, -0.18), s = '';
    s += P`<rect x="${x + 30}" y="${base - 200}" width="${w - 60}" height="120" rx="22" fill="${col}" ${ST}/>`;
    s += P`<rect x="${x + 40}" y="${base - 112}" width="${w - 80}" height="58" rx="14" fill="${shade(col, 0.08)}" ${ST}/>`;
    s += P`<path d="M${x + w / 2} ${base - 110}L${x + w / 2} ${base - 56}" stroke="${INK}" stroke-width="2"/>`;
    s += P`<rect x="${x}" y="${base - 150}" width="70" height="128" rx="26" fill="${d}" ${ST}/><rect x="${x + w - 70}" y="${base - 150}" width="70" height="128" rx="26" fill="${d}" ${ST}/>`;
    s += P`<rect x="${x + 20}" y="${base - 64}" width="${w - 40}" height="44" rx="8" fill="${d}" ${ST}/>`;
    s += P`<rect x="${x + 36}" y="${base - 22}" width="14" height="22" fill="#3a2a22"/><rect x="${x + w - 50}" y="${base - 22}" width="14" height="22" fill="#3a2a22"/>`;
    s += P`<rect x="${x + 70}" y="${base - 168}" width="78" height="64" rx="16" fill="#e2b04c" ${ST} transform="rotate(-8 ${x + 109} ${base - 136})"/><rect x="${x + w - 150}" y="${base - 166}" width="76" height="62" rx="16" fill="#d9775a" ${ST} transform="rotate(7 ${x + w - 112} ${base - 135})"/>`;
    return s;
  }
  function plant(x, base, k) {
    var s = '';
    [[-38, -150, -30], [-12, -175, -8], [16, -165, 14], [38, -140, 32], [0, -130, 0]].forEach(function (q, i) {
      s += P`<ellipse cx="${x + q[0] * k}" cy="${base - 100 * k + q[1] * k * 0.35}" rx="${17 * k}" ry="${46 * k}" fill="${i % 2 ? '#3f8450' : '#4f9a5a'}" ${ST} transform="rotate(${q[2]} ${x + q[0] * k} ${base - 100 * k + q[1] * k * 0.35})"/>`;
    });
    s += P`<path d="M${x - 40 * k} ${base - 95 * k}L${x + 40 * k} ${base - 95 * k}L${x + 30 * k} ${base}L${x - 30 * k} ${base}Z" fill="#c76b3d" ${ST}/><rect x="${x - 44 * k}" y="${base - 104 * k}" width="${88 * k}" height="16" rx="4" fill="#b55e33" ${ST}/>`;
    return s;
  }

  /* ---- city street at dusk */
  SETS.street = function (r, o, id) {
    var defs = '', b = '';
    defs += lgY(id + 'sky', -1300, 880, [[-1300, '#191f48'], [80, '#2f3b78'], [480, '#685699'], [740, '#df7f78'], [880, '#f5ad78']]);
    defs += rgr(id + 'lamp', 0, 0, 190, [[0, '#ffe2a0', 0.8], [0.4, '#ffd080', 0.3], [1, '#ffc070', 0]]);
    b += full('url(#' + id + 'sky)');
    b += stars(r, 40, -1250, 200, 0.5);
    b += cloud(400, 220, 360, '#8a5f9a', 0.5) + cloud(1500, 140, 420, '#7a5a9a', 0.45) + cloud(-200, 160, 300, '#8a5f9a', 0.45) + cloud(2200, 260, 340, '#8a5f9a', 0.45);
    b += skyline(r, X0, X1, 870, 260, 560, '#56478a', '#f0c070', 0.09, 70, 150, 7);
    b += skyline(r, X0, X1, 870, 140, 380, '#363062', '#ffd27a', 0.3, 110, 210, 11, ST2);
    // sidewalk / curb / road
    b += P`<rect x="${X0}" y="862" width="${WW}" height="112" fill="#7c7891"/><path d="M${X0} 864L${X1} 864" ${ST}/>`;
    for (var tx = X0; tx < X1; tx += 140) b += P`<path d="M${tx} 866L${tx - 30} 972" stroke="#6a6680" stroke-width="2"/>`;
    b += P`<rect x="${X0}" y="972" width="${WW}" height="18" fill="#5b586c" ${ST}/>`;
    b += P`<rect x="${X0}" y="990" width="${WW}" height="${Y1 - 990}" fill="#383745"/>`;
    for (tx = X0 + 20; tx < X1; tx += 220) b += P`<rect x="${tx}" y="1100" width="120" height="12" rx="4" fill="#d9bb62"/>`;
    // props
    b += roundTree(560, 868, 300, '#5a3d2e', '#3f6e5c', true);
    b += P`<path d="M530 868L590 868L584 820L536 820Z" fill="#8a8aa0" ${ST}/>`;
    b += P`<rect x="1280" y="826" width="26" height="42" rx="6" fill="#c9413a" ${ST}/><rect x="1272" y="836" width="42" height="9" rx="3" fill="#b0352f" ${ST2}/>`;
    b += P`<path d="M1420 832L1600 832L1596 846L1424 846Z" fill="#8a5a3a" ${ST}/><path d="M1424 812L1596 812L1592 824L1428 824Z" fill="#8a5a3a" ${ST}/><path d="M1440 846L1440 870M1580 846L1580 870M1440 812L1436 846M1580 812L1584 846" stroke="${INK}" stroke-width="4"/>`;
    b += P`<path d="M1680 868L1720 868L1716 820L1684 820Z" fill="#4b5a52" ${ST}/>`;
    [180, 1760, -420, 2300].forEach(function (lx, i) {
      b += at(lx + 34, 452, 'lamp' + (i % 2), '<circle cx="0" cy="0" r="190" fill="url(#' + id + 'lamp)"/>');
      b += P`<rect x="${lx - 6}" y="440" width="12" height="430" fill="#2c2a3a" ${ST2}/><path d="M${lx} 444Q${lx} 410 ${lx + 34} 412" fill="none" stroke="#2c2a3a" stroke-width="9"/>`;
      b += P`<path d="M${lx + 18} 418L${lx + 50} 418L${lx + 44} 446L${lx + 24} 446Z" fill="#2c2a3a" ${ST2}/><ellipse cx="${lx + 34}" cy="448" rx="10" ry="5" fill="#ffe6a8"/>`;
      b += P`<ellipse cx="${lx + 34}" cy="900" rx="120" ry="20" fill="#ffd88a" opacity="0.18"/>`;
    });
    return { defs: defs, back: b, front: '', floorY: 955,
      anim: function (A) { A.drift('cloud', 22, 50); A.pulse('lamp0', 1.06, 2.2, 0.85); A.pulse('lamp1', 1.05, 2.8, 0.9); A.blink(['win0', 'win1', 'win2']); A.twinkle(0.5); } };
  };

  /* ---- campfire with tent at night */
  SETS.campfire = function (r, o, id) {
    var defs = '', b = '', f = '';
    defs += lgY(id + 'sky', -1300, 900, [[-1300, '#04071a'], [200, '#0c1432'], [700, '#1a2650'], [900, '#2b3a68']]);
    defs += lgY(id + 'gr', 880, 1700, [[880, '#2c2a33'], [1700, '#13121a']]);
    defs += rgr(id + 'warm', 0, 0, 760, [[0, '#ffae4c', 0.55], [0.35, '#ff8a3c', 0.22], [1, '#ff7a30', 0]]);
    defs += rgr(id + 'warmF', 0, 0, 900, [[0, '#ffb35a', 0.16], [1, '#ffb35a', 0]]);
    b += full('url(#' + id + 'sky)');
    b += stars(r, 160, -1250, 720, 0.95);
    b += P`<circle cx="330" cy="170" r="40" fill="#f2eedb"/><circle cx="346" cy="160" r="40" fill="#0e1636" opacity="0.92"/>`;
    b += hills(r, X0, X1, 1000, 790, 60, 6, '#18223f');
    for (var i = 0; i < 14; i++) b += pine(r.range(X0, X1), r.range(830, 860), r.range(120, 190), '#111a33');
    b += full('url(#' + id + 'gr)', 880, Y1);
    b += hills(r, X0, X1, 1000, 900, 14, 6, '#2c2a33');
    b += pine(-40, 950, 560, '#0d1428', ST2) + pine(200, 925, 380, '#111a32', ST2) + pine(2000, 950, 560, '#0d1428', ST2);
    b += at(960, 960, 'warm', '<circle cx="0" cy="0" r="760" fill="url(#' + id + 'warm)"/>');
    b += tufts(r, 40, X0, X1, 940, 1500, '#1c1a22', 1.2);
    // tent
    var tx = 1460, tb = 948;
    b += P`<path d="M${tx} ${tb}L${tx + 200} ${tb - 290}L${tx + 470} ${tb}Z" fill="#c4813e" ${ST}/>`;
    b += P`<path d="M${tx + 200} ${tb - 290}L${tx + 470} ${tb}L${tx + 300} ${tb}Z" fill="#a8672f" ${ST}/>`;
    b += P`<path d="M${tx + 200} ${tb - 290}L${tx + 120} ${tb}L${tx + 290} ${tb}Z" fill="#ffd27c" ${ST}/>`;
    b += P`<path d="M${tx + 200} ${tb - 290}L${tx + 156} ${tb}L${tx + 196} ${tb}Z" fill="#f2b45a" opacity="0.8"/>`;
    b += P`<path d="M${tx + 200} ${tb - 290}Q${tx + 120} ${tb - 120} ${tx + 72} ${tb}L${tx + 120} ${tb}Z" fill="#d89048" ${ST}/>`;
    b += P`<path d="M${tx + 200} ${tb - 290}L${tx + 200} ${tb - 330}M${tx} ${tb}L${tx - 60} ${tb + 10}M${tx + 470} ${tb}L${tx + 540} ${tb + 10}" stroke="#c9b99a" stroke-width="2.4"/>`;
    // log seat (left)
    b += P`<rect x="240" y="912" width="330" height="44" rx="22" fill="#6b4426" ${ST}/><ellipse cx="560" cy="934" rx="14" ry="22" fill="#a9774a" ${ST}/><path d="M300 926L420 926M360 942L500 942" stroke="#4a2e1a" stroke-width="2.4"/>`;
    // fire: stones, logs, flames
    var fx = 960, fy = 962;
    f += at(fx, fy - 40, 'fglow', '<circle cx="0" cy="0" r="900" fill="url(#' + id + 'warmF)"/>');
    var fire = '';
    for (i = 0; i < 9; i++) { var a = Math.PI * (0.05 + 0.9 * i / 8); fire += P`<ellipse cx="${fx - Math.cos(a) * 92}" cy="${fy + 8 - Math.sin(a) * 6}" rx="22" ry="13" fill="${i % 2 ? '#6d6874' : '#7d7884'}" ${ST}/>`; }
    fire += P`<path d="M${fx - 70} ${fy}L${fx + 50} ${fy - 30}L${fx + 58} ${fy - 16}L${fx - 62} ${fy + 14}Z" fill="#5b3a22" ${ST}/><path d="M${fx + 70} ${fy}L${fx - 50} ${fy - 30}L${fx - 58} ${fy - 16}L${fx + 62} ${fy + 14}Z" fill="#6b4426" ${ST}/>`;
    function flame(h, w, col) { return P`<path d="M0 0C${-w} 0 ${-w * 0.9} ${-h * 0.45} ${-w * 0.25} ${-h * 0.7}C${-w * 0.1} ${-h * 0.82} ${-w * 0.2} ${-h * 0.92} 0 ${-h}C${w * 0.15} ${-h * 0.85} ${w * 0.55} ${-h * 0.68} ${w * 0.6} ${-h * 0.42}C${w * 0.9} ${-h * 0.3} ${w * 0.85} 0 0 0Z" fill="${col}"/>`; }
    fire += at(fx, fy - 6, 'flame0', flame(170, 58, '#ee5f26'));
    fire += at(fx - 20, fy - 6, 'flame1', flame(120, 40, '#f79a32'));
    fire += at(fx + 18, fy - 6, 'flame2', flame(100, 34, '#f9a23a'));
    fire += at(fx, fy - 6, 'flame3', flame(70, 26, '#fde38c'));
    var em = '';
    for (i = 0; i < 12; i++) em += at(fx + r.range(-40, 40), fy - 60, 'ember', P`<circle cx="0" cy="0" r="${r.range(2, 3.6)}" fill="#ffd27a"/>`, ' style="opacity:0"');
    f += fire + em;
    return { defs: defs, back: b, front: f, floorY: 985,
      anim: function (A) { A.twinkle(0.95); A.flicker(['flame0', 'flame1', 'flame2', 'flame3']); A.pulse('warm', 1.04, 0.7, 0.85); A.pulse('fglow', 1.03, 0.9, 0.8); A.embers('ember', 260); } };
  };

  /* ---- theatre stage with red curtains */
  SETS.stage = function (r, o, id) {
    var defs = '', b = '', f = '';
    defs += lgY(id + 'bd', -1300, 900, [[-1300, '#12060f'], [200, '#26101d'], [900, '#3b1726']]);
    defs += lgX(id + 'fold', 0, 1, [[0, '#7e1520'], [0.5, '#c63240'], [1, '#7e1520']]);
    defs += lgY(id + 'beam', -150, 960, [[-150, '#fff4d6', 0.32], [960, '#fff4d6', 0.04]]);
    defs += lgY(id + 'floor', 880, 1020, [[880, '#8a5531'], [1020, '#6b3e22']]);
    b += full('url(#' + id + 'bd)');
    // rear curtain folds
    for (var x = X0; x < X1; x += 90) b += P`<rect x="${x}" y="${Y0}" width="90" height="${900 - Y0}" fill="#4d1420"/><rect x="${x + 30}" y="${Y0}" width="34" height="${900 - Y0}" fill="#5f1a28"/>`;
    // floor
    b += P`<rect x="${X0}" y="880" width="${WW}" height="140" fill="url(#${id}floor)"/>`;
    [905, 935, 972].forEach(function (y) { b += P`<path d="M${X0} ${y}L${X1} ${y}" stroke="#5a321c" stroke-width="2.4" opacity="0.6"/>`; });
    b += P`<rect x="${X0}" y="1018" width="${WW}" height="16" fill="#d6a74a" ${ST}/><rect x="${X0}" y="1034" width="${WW}" height="80" fill="#3a1d12"/><rect x="${X0}" y="1114" width="${WW}" height="${Y1 - 1114}" fill="#0e0709"/>`;
    // spot pools + beams
    b += at(700, 952, 'pool0', '<ellipse cx="0" cy="0" rx="250" ry="42" fill="#fff1c8" opacity="0.28"/>');
    b += at(1240, 952, 'pool1', '<ellipse cx="0" cy="0" rx="250" ry="42" fill="#fff1c8" opacity="0.28"/>');
    f += at(560, -160, 'beam0', P`<path d="M-40 0L40 0L${390} 1112L${-110} 1112Z" fill="url(#${id}beam)"/>`);
    f += at(1380, -160, 'beam1', P`<path d="M-40 0L40 0L${110} 1112L${-390} 1112Z" fill="url(#${id}beam)"/>`);
    // side curtains
    function curtain(sd) {
      var s = '', xe = sd < 0 ? 330 : 1590, xo = sd < 0 ? X0 : X1, tie = sd < 0 ? 210 : 1710;
      var d = sd < 0
        ? P`M${xo} ${Y0}L${xe} ${Y0}L${xe} 120C${xe - 20} 330 ${tie + 30} 560 ${tie} 650C${tie + 60} 790 ${xe - 10} 920 ${xe + 20} 1020L${xo} 1020Z`
        : P`M${xo} ${Y0}L${xe} ${Y0}L${xe} 120C${xe + 20} 330 ${tie - 30} 560 ${tie} 650C${tie - 60} 790 ${xe + 10} 920 ${xe - 20} 1020L${xo} 1020Z`;
      var cid = id + 'c' + (sd < 0 ? 'l' : 'r');
      defs += '<clipPath id="' + cid + '"><path d="' + d + '"/></clipPath>';
      s += '<g clip-path="url(#' + cid + ')">';
      for (var fx = Math.min(xo, xe) - 20; fx < Math.max(xo, xe) + 20; fx += 70) {
        s += P`<g transform="translate(${fx} 0) scale(70 1)"><rect x="0" y="${Y0}" width="1" height="${1020 - Y0}" fill="url(#${id}fold)"/></g>`;
      }
      s += '</g><path d="' + d + '" fill="none" ' + ST + '/>';
      s += P`<path d="M${tie - 34} 630Q${tie} 660 ${tie + 34} 630L${tie + 30} 652Q${tie} 680 ${tie - 30} 652Z" fill="#e2b04a" ${ST2}/><path d="M${tie} 664L${tie - 6} 720L${tie + 6} 720Z" fill="#e2b04a" ${ST2}/>`;
      return s;
    }
    f += at(330, -300, 'curtL', '<g transform="translate(-330 300)">' + curtain(-1) + '</g>') + at(1590, -300, 'curtR', '<g transform="translate(-1590 300)">' + curtain(1) + '</g>');
    // valance with swags
    var vd = P`M${X0} ${Y0}L${X1} ${Y0}L${X1} 60`;
    for (var vx = X1; vx > X0; vx -= 240) vd += P`Q${vx - 120} 170 ${vx - 240} 60`;
    vd += 'Z';
    f += P`<path d="${vd}" fill="#a8222e" ${ST}/>`;
    var tr = '';
    for (vx = X1; vx > X0; vx -= 240) tr += P`M${vx} 60Q${vx - 120} 170 ${vx - 240} 60`;
    f += P`<path d="${tr}" fill="none" stroke="#e2b04a" stroke-width="8"/><path d="${tr}" fill="none" stroke="${INK}" stroke-width="2" transform="translate(0 5)" opacity="0.5"/>`;
    f += P`<rect x="${X0}" y="${Y0}" width="${WW}" height="${-Y0 - 10}" fill="#8c1c27"/><rect x="${X0}" y="-14" width="${WW}" height="14" fill="#e2b04a"/>`;
    // footlights
    var fl = '';
    for (vx = X0 + 60; vx < X1; vx += 160) fl += P`<ellipse cx="${vx}" cy="1026" rx="16" ry="7" fill="#ffe6a8" ${ST2}/>`;
    f += '<g data-a="foot">' + fl + '</g>';
    return { defs: defs, back: b, front: f, floorY: 985,
      anim: function (A) { A.sway('beam0', 2.2, 4.2); A.sway('beam1', -2.2, 4.6); A.pulse('pool0', 1.05, 2.1, 0.85); A.pulse('pool1', 1.05, 2.5, 0.85); A.sway('curtL', 0.25, 5); A.sway('curtR', -0.25, 5.4); } };
  };

  /* ---- office with desk, window, shelves, clock */
  SETS.office = function (r, o, id) {
    var defs = '', b = '';
    defs += lgY(id + 'wall', -1300, 900, [[-1300, '#c4b596'], [200, '#dccdab'], [900, '#c9b791']]);
    defs += lgY(id + 'win', 200, 700, [[200, '#7fb5dd'], [560, '#c9d9e6'], [700, '#f4cf9e']]);
    defs += lgY(id + 'floor', 900, 1700, [[900, '#5d6573'], [1700, '#3c424e']]);
    defs += rgr(id + 'scr', 0, 0, 160, [[0, '#bfe6ff', 0.55], [1, '#bfe6ff', 0]]);
    b += full('url(#' + id + 'wall)', Y0, 905);
    b += P`<rect x="${X0}" y="-130" width="${WW}" height="22" fill="#a8977a" ${ST}/><rect x="${X0}" y="${Y0}" width="${WW}" height="${1300 - 130}" fill="#e6dcc6"/>`;
    // window with blinds
    var wx = 110, wy = 210, ww = 520, wh = 470, clip = id + 'wc';
    defs += P`<clipPath id="${clip}"><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}"/></clipPath>`;
    b += P`<rect x="${wx - 20}" y="${wy - 20}" width="${ww + 40}" height="${wh + 40}" fill="#f1ece2" ${ST}/>`;
    b += P`<g clip-path="url(#${clip})"><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="url(#${id}win)"/>` + cloud(wx + 140, wy + 110, 160, '#ffffff', 0.7) +
      skyline(r, wx - 30, wx + ww + 30, wy + wh + 4, 140, 330, '#7c8fa8', '#fef1c4', 0.12, 50, 100, 8) + skyline(r, wx - 30, wx + ww + 30, wy + wh + 4, 70, 190, '#5f7190', '#fef1c4', 0.15, 60, 120, 9) + '</g>';
    for (var by = wy; by < wy + 150; by += 16) b += P`<rect x="${wx}" y="${by}" width="${ww}" height="12" fill="#efe9dc" stroke="#c9c0ad" stroke-width="1.4"/>`;
    b += P`<path d="M${wx + ww / 2} ${wy + 150}L${wx + ww / 2} ${wy + wh}" stroke="#f1ece2" stroke-width="12"/><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="none" ${ST}/>`;
    b += P`<path d="M${wx + 40} ${wy + 150}L${wx + 40} ${wy + 300}" stroke="#bdb39e" stroke-width="2"/><circle cx="${wx + 40}" cy="${wy + 304}" r="5" fill="#bdb39e"/>`;
    // clock
    b += P`<circle cx="960" cy="250" r="64" fill="#f8f5ee" stroke="${INK}" stroke-width="5"/>`;
    for (var i = 0; i < 12; i++) { var a = (i * Math.PI) / 6; b += P`<path d="M${960 + Math.cos(a) * 50} ${250 + Math.sin(a) * 50}L${960 + Math.cos(a) * (i % 3 ? 55 : 58)} ${250 + Math.sin(a) * (i % 3 ? 55 : 58)}" stroke="${INK}" stroke-width="${i % 3 ? 2 : 4}"/>`; }
    b += P`<path d="M960 250L960 210M960 250L990 262" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
    b += at(960, 250, 'sec', '<path d="M0 8L0 -50" stroke="#c4413a" stroke-width="2.4" stroke-linecap="round"/><circle cx="0" cy="0" r="4.5" fill="#c4413a"/>');
    // certificate
    b += P`<rect x="1150" y="250" width="170" height="122" fill="#6b4a36" ${ST}/><rect x="1162" y="262" width="146" height="98" fill="#f6eed8"/><path d="M1185 290L1285 290M1180 308L1290 308M1200 324L1270 324" stroke="#b9a983" stroke-width="3"/><circle cx="1280" cy="342" r="9" fill="#c4413a"/>`;
    // bookshelf
    b += shelf(r, 1460, 905, 400, 640);
    // floor + baseboard
    b += full('url(#' + id + 'floor)', 900, Y1);
    b += P`<rect x="${X0}" y="886" width="${WW}" height="20" fill="#9c8b6e" ${ST}/>`;
    // desk with monitor
    var dx = 700, dw = 560, dy = 735;
    b += P`<path d="M${dx + 220} ${dy - 10}L${dx + 210} ${dy - 150}Q${dx + 280} ${dy - 176} ${dx + 350} ${dy - 150}L${dx + 340} ${dy - 10}Z" fill="#2f3441" ${ST}/>`;
    b += P`<rect x="${dx + 60}" y="${dy - 190}" width="190" height="124" rx="8" fill="#2c3140" ${ST}/>`;
    b += at(dx + 155, dy - 128, 'scr', P`<rect x="-85" y="-52" width="170" height="104" rx="4" fill="#9fd3f5"/><rect x="-70" y="-36" width="90" height="10" rx="3" fill="#e9f6ff"/><rect x="-70" y="-16" width="130" height="8" rx="3" fill="#7fbde6"/><rect x="-70" y="0" width="110" height="8" rx="3" fill="#7fbde6"/><rect x="-70" y="16" width="60" height="22" rx="3" fill="#f2b45a"/>`);
    b += P`<rect x="${dx + 145}" y="${dy - 66}" width="20" height="50" fill="#2c3140" ${ST2}/><rect x="${dx + 110}" y="${dy - 22}" width="90" height="12" rx="4" fill="#2c3140" ${ST2}/>`;
    b += P`<path d="M${dx + 420} ${dy - 16}L${dx + 470} ${dy - 120}L${dx + 486} ${dy - 112}L${dx + 440} ${dy - 16}Z" fill="#3a3f4c" ${ST2}/><path d="M${dx + 455} ${dy - 128}L${dx + 515} ${dy - 118}L${dx + 498} ${dy - 92}Z" fill="#e2b04a" ${ST2}/>`;
    b += P`<rect x="${dx + 470}" y="${dy - 40}" width="34" height="38" rx="5" fill="#e9e1d0" ${ST2}/><path d="M${dx + 504} ${dy - 32}Q${dx + 520} ${dy - 22} ${dx + 504} ${dy - 12}" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
    b += P`<rect x="${dx + 300}" y="${dy - 22}" width="90" height="18" fill="#f6f2e8" ${ST2} transform="rotate(-4 ${dx + 345} ${dy - 13})"/>`;
    b += P`<rect x="${dx - 10}" y="${dy - 10}" width="${dw + 20}" height="26" rx="4" fill="#9a6a44" ${ST}/><rect x="${dx + 10}" y="${dy + 16}" width="${dw - 20}" height="${905 - dy - 16}" fill="#7f5536" ${ST}/>`;
    b += P`<path d="M${dx + 280} ${dy + 16}L${dx + 280} 905M${dx + 30} ${dy + 70}L${dx + 260} ${dy + 70}M${dx + 300} ${dy + 70}L${dx + dw - 30} ${dy + 70}" stroke="#5f3e27" stroke-width="2.4"/>`;
    b += plant(1340, 905, 1.25);
    return { defs: defs, back: b, front: '', floorY: 990,
      anim: function (A) { A.tick('sec'); A.pulse('scr', 1.0, 2.4, 0.92); } };
  };

  function shelf(r, x, base, w, h) {
    var top = base - h, s = '', cols = ['#c4453a', '#3f6fa8', '#e2b04a', '#5a9a62', '#8a4f8f', '#d97a4a', '#2f4a6b', '#c9c0a8'];
    s += P`<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="#7a5236" ${ST}/><rect x="${x + 14}" y="${top + 14}" width="${w - 28}" height="${h - 28}" fill="#5c3c27"/>`;
    var rows = 4, rh = (h - 28) / rows;
    for (var i = 0; i < rows; i++) {
      var sy = top + 14 + rh * (i + 1);
      var bx = x + 22;
      while (bx < x + w - 50) {
        var bw = r.range(14, 26), bh = rh * r.range(0.6, 0.86), lean = r() < 0.08;
        if (r() < 0.12 && bx < x + w - 110) { bx += r.range(20, 50); continue; }
        s += P`<rect x="${bx}" y="${sy - bh}" width="${bw}" height="${bh}" fill="${r.pick(cols)}" ${ST2}${lean ? P` transform="rotate(10 ${bx} ${sy})"` : ''}/>`;
        s += P`<path d="M${bx + 3} ${sy - bh * 0.78}L${bx + bw - 3} ${sy - bh * 0.78}" stroke="#f6eed8" stroke-width="2" opacity="0.6"/>`;
        bx += bw + 2;
      }
      s += P`<rect x="${x + 8}" y="${sy - 4}" width="${w - 16}" height="12" fill="#8a5d3d" ${ST2}/>`;
    }
    return s;
  }

  /* ---- old parchment map */
  SETS.map = function (r, o, id) {
    var defs = '', b = '', f = '';
    defs += rgr(id + 'par', 960, 520, 1250, [[0, '#f2e1b8'], [0.55, '#e4c993'], [0.85, '#c99c5e'], [1, '#9a6a38']]);
    b += full('url(#' + id + 'par)');
    for (var i = 0; i < 46; i++) b += P`<ellipse cx="${r.range(-300, 2200)}" cy="${r.range(-200, 1300)}" rx="${r.range(20, 120)}" ry="${r.range(12, 70)}" fill="#a87a45" opacity="${r.range(0.03, 0.08)}"/>`;
    var grid = '';
    for (var gx = -320; gx < 2300; gx += 200) grid += P`M${gx} -400L${gx} 1500`;
    for (var gy = -300; gy < 1500; gy += 200) grid += P`M-500 ${gy}L2400 ${gy}`;
    b += P`<path d="${grid}" stroke="#8a6238" stroke-width="1.6" opacity="0.22"/>`;
    // land masses (seeded blobs)
    function blob(cx, cy, rx, ry, n, jit) {
      var pts = [], k, a, rr;
      for (k = 0; k < n; k++) { a = (k / n) * Math.PI * 2; rr = 1 + r.range(-jit, jit); pts.push([cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr]); }
      var d = '';
      for (k = 0; k < n; k++) {
        var p0 = pts[(k - 1 + n) % n], p1 = pts[k], p2 = pts[(k + 1) % n], p3 = pts[(k + 2) % n];
        if (!k) d += P`M${p1[0]} ${p1[1]}`;
        d += P`C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
      }
      return d + 'Z';
    }
    var lands = [blob(560, 470, 420, 300, 22, 0.22), blob(1460, 650, 360, 250, 20, 0.25), blob(1380, 170, 170, 110, 14, 0.25), blob(-200, 900, 300, 260, 16, 0.2), blob(2250, 250, 300, 260, 16, 0.2)];
    lands.forEach(function (d) {
      b += P`<path d="${d}" fill="none" stroke="#8a6238" stroke-width="2" stroke-dasharray="6 9" opacity="0.6" transform="translate(0 0)"/>`;
    });
    lands.forEach(function (d, k) {
      b += P`<path d="${d}" fill="${k % 2 ? '#d9c08a' : '#d2c08c'}" stroke="#6b4626" stroke-width="3.2"/>`;
    });
    // ring echo lines around coasts
    lands.forEach(function (d, k) {
      var c = [[560, 470], [1460, 650], [1380, 170], [-200, 900], [2250, 250]][k];
      b += P`<g transform="translate(${c[0]} ${c[1]}) scale(1.06) translate(${-c[0]} ${-c[1]})"><path d="${d}" fill="none" stroke="#8a6238" stroke-width="1.6" opacity="0.45"/></g>`;
    });
    // mountains + trees
    function mtn(x, y, s) { return P`<path d="M${x - 26 * s} ${y}L${x} ${y - 38 * s}L${x + 26 * s} ${y}Z" fill="#c9a66b" stroke="#6b4626" stroke-width="2.4" stroke-linejoin="round"/><path d="M${x} ${y - 38 * s}L${x + 26 * s} ${y}L${x + 6 * s} ${y}Z" fill="#a8844f"/>`; }
    function tree(x, y, s) { return P`<path d="M${x} ${y}L${x} ${y - 10 * s}" stroke="#6b4626" stroke-width="2.4"/><circle cx="${x}" cy="${y - 18 * s}" r="${10 * s}" fill="#8fa36a" stroke="#6b4626" stroke-width="2.2"/>`; }
    [[430, 420], [470, 400], [510, 425], [600, 380], [1400, 600], [1450, 585], [1500, 610]].forEach(function (q) { b += mtn(q[0], q[1], 1); });
    [[380, 560], [410, 575], [690, 520], [720, 540], [1580, 720], [1610, 700], [1350, 720]].forEach(function (q) { b += tree(q[0], q[1], 1); });
    // sea marks
    for (i = 0; i < 26; i++) {
      var sx = r.range(-200, 2100), sy = r.range(-100, 1200), inside = false;
      [[560, 470, 470, 350], [1460, 650, 420, 300], [1380, 170, 220, 160]].forEach(function (L) { if (Math.pow((sx - L[0]) / L[2], 2) + Math.pow((sy - L[1]) / L[3], 2) < 1) inside = true; });
      if (inside) continue;
      b += P`<path d="M${sx} ${sy}q8 -7 16 0t16 0" fill="none" stroke="#8a6a48" stroke-width="2.4" opacity="0.55"/>`;
    }
    // compass rose
    var cx = 1700, cy = 300, cr = 110, rose = '';
    rose += P`<circle cx="0" cy="0" r="${cr}" fill="none" stroke="#6b4626" stroke-width="2.4"/><circle cx="0" cy="0" r="${cr - 14}" fill="none" stroke="#6b4626" stroke-width="1.4"/>`;
    for (i = 0; i < 8; i++) {
      var aa = (i * Math.PI) / 4, L = i % 2 ? cr * 0.55 : cr * 0.95, w = i % 2 ? 10 : 16;
      var tx2 = Math.cos(aa) * L, ty2 = Math.sin(aa) * L, nx = -Math.sin(aa) * w, ny = Math.cos(aa) * w;
      rose += P`<path d="M0 0L${nx} ${ny}L${tx2} ${ty2}Z" fill="#6b4626"/><path d="M0 0L${-nx} ${-ny}L${tx2} ${ty2}Z" fill="#e9d3a2" stroke="#6b4626" stroke-width="1.6"/>`;
    }
    rose += '<circle cx="0" cy="0" r="7" fill="#a8322a" stroke="#6b4626" stroke-width="2"/>';
    b += at(cx, cy, 'rose', rose);
    // route with a reveal mask + X marker
    var route = 'M300 640C420 560 520 640 620 560S820 420 940 520S1180 760 1320 700S1500 600 1560 660';
    defs += P`<mask id="${id}rm" maskUnits="userSpaceOnUse" x="-600" y="-600" width="3200" height="2600"><g transform="translate(240 0)"><rect data-a="reveal" x="0" y="300" width="1400" height="560" fill="#fff"/></g></mask>`;
    b += P`<g mask="url(#${id}rm)"><path d="${route}" fill="none" stroke="#a8322a" stroke-width="6" stroke-linecap="round" stroke-dasharray="16 12"/></g>`;
    b += at(1560, 660, 'xmark', '<path d="M-16 -16L16 16M16 -16L-16 16" stroke="#a8322a" stroke-width="9" stroke-linecap="round"/>');
    b += P`<circle cx="300" cy="640" r="9" fill="#a8322a" stroke="#6b4626" stroke-width="2"/>`;
    // ship
    b += at(1040, 860, 'ship', P`<path d="M-40 0L40 0L28 18L-28 18Z" fill="#8a5a34" stroke="#6b4626" stroke-width="2.4"/><path d="M0 0L0 -62" stroke="#6b4626" stroke-width="3"/><path d="M2 -58L36 -16L2 -12Z" fill="#f4ead2" stroke="#6b4626" stroke-width="2.2"/><path d="M-2 -50L-30 -14L-2 -12Z" fill="#f4ead2" stroke="#6b4626" stroke-width="2.2"/><path d="M0 -62L14 -56L0 -52" fill="#a8322a"/>`);
    // burnt edge
    defs += rgr(id + 'burn', 960, 540, 1300, [[0, '#000', 0], [0.7, '#3a1d08', 0], [1, '#3a1d08', 0.55]]);
    f += full('url(#' + id + 'burn)');
    return { defs: defs, back: b, front: f, floorY: 1040,
      anim: function (A) { A.reveal('reveal', 0.25, 2.2); A.pulse('xmark', 1.18, 1.1); A.sway('rose', 4, 3.2); A.bobble('ship', 5, 2.4); } };
  };

  S2D.SET_NAMES = Object.keys(SETS);

  /* ======================================================= set animation kit */
  // all helpers emit sequential fromTo tweens (immediateRender:false) inside [t0, t1], finite only
  function Animator(root, tl, t0, t1, r) { this.root = root; this.tl = tl; this.t0 = t0; this.t1 = t1; this.r = r; }
  Animator.prototype.q = function (name) { return Array.prototype.slice.call(this.root.querySelectorAll('[data-a="' + name + '"]')); };
  Animator.prototype.seq = function (el, prop, init, keys) {
    var cur = init, tl = this.tl;
    keys.forEach(function (k) {
      var from = {}, to = { duration: k[1], ease: k[3] || 'sine.inOut', immediateRender: false };
      from[prop] = cur; to[prop] = k[2];
      tl.fromTo(el, from, to, k[0]);
      cur = k[2];
    });
  };
  Animator.prototype.drift = function (name, minDx, maxDx, dy) {
    var self = this;
    this.q(name).forEach(function (el) {
      var dx = self.r.range(minDx, maxDx) * (self.r() < 0.5 ? 1 : 0.7);
      self.seq(el, 'x', 0, [[self.t0, self.t1 - self.t0, dx, 'none']]);
      if (dy) self.seq(el, 'y', 0, [[self.t0, self.t1 - self.t0, dy, 'none']]);
    });
  };
  Animator.prototype.twinkle = function (op) {
    var self = this;
    [0, 1, 2].forEach(function (g) {
      self.q('tw' + g).forEach(function (el) {
        var p = self.r.range(0.9, 1.6), t = self.t0 + g * 0.3, keys = [], hi = false;
        while (t < self.t1) { keys.push([t, p / 2, hi ? op : op * 0.35]); hi = !hi; t += p / 2; }
        self.seq(el, 'opacity', op, keys);
      });
    });
  };
  Animator.prototype.blink = function (names) {
    var self = this;
    names.forEach(function (n, i) {
      self.q(n).forEach(function (el) {
        var t = self.t0 + self.r.range(0.4, 1.6), keys = [], on = true;
        while (t < self.t1 - 0.2) { keys.push([t, 0.12, on ? 0.35 : 1, 'none']); on = !on; t += self.r.range(0.9, 2.2) + i * 0.2; }
        self.seq(el, 'opacity', 1, keys);
      });
    });
  };
  Animator.prototype.pulse = function (name, sc, period, lo) {
    var self = this;
    this.q(name).forEach(function (el) {
      var t = self.t0, up = true, ks = [], ko = [];
      while (t < self.t1) { ks.push([t, period / 2, up ? sc : 1]); if (lo != null) ko.push([t, period / 2, up ? 1 : lo]); up = !up; t += period / 2; }
      if (sc !== 1) self.seq(el, 'scale', 1, ks);
      if (lo != null) self.seq(el, 'opacity', 1, ko);
    });
  };
  Animator.prototype.sway = function (name, deg, period) {
    var self = this;
    this.q(name).forEach(function (el) {
      var t = self.t0, k = 0, keys = [];
      while (t < self.t1) { keys.push([t, period / 2, k % 2 ? -deg : deg]); k++; t += period / 2; }
      self.seq(el, 'rotation', 0, keys);
    });
  };
  Animator.prototype.bobble = function (name, amp, period) {
    var self = this;
    this.q(name).forEach(function (el) {
      var t = self.t0, k = 0, ky = [], kr = [];
      while (t < self.t1) { ky.push([t, period / 2, k % 2 ? 0 : -amp]); kr.push([t, period / 2, k % 2 ? -3 : 3]); k++; t += period / 2; }
      self.seq(el, 'y', 0, ky); self.seq(el, 'rotation', 0, kr);
    });
  };
  Animator.prototype.tick = function (name) {
    var self = this;
    this.q(name).forEach(function (el) {
      var keys = [], a = 0;
      for (var t = Math.ceil(self.t0); t < self.t1; t += 1) { a += 6; keys.push([t, 0.12, a, 'back.out(3)']); }
      self.seq(el, 'rotation', 0, keys);
    });
  };
  Animator.prototype.flicker = function (names) {
    var self = this;
    names.forEach(function (n, i) {
      self.q(n).forEach(function (el) {
        var t = self.t0, ky = [], kx = [], kr = [];
        while (t < self.t1) {
          var d = self.r.range(0.08, 0.15);
          ky.push([t, d, self.r.range(0.84, 1.14)]); kx.push([t, d, self.r.range(0.9, 1.08)]); kr.push([t, d, self.r.range(-5, 5) * (1 + i * 0.2)]);
          t += d;
        }
        self.seq(el, 'scaleY', 1, ky); self.seq(el, 'scaleX', 1, kx); self.seq(el, 'rotation', 0, kr);
      });
    });
  };
  Animator.prototype.embers = function (name, rise) {
    var self = this;
    this.q(name).forEach(function (el, i) {
      var D = self.r.range(1.1, 1.9), t = self.t0 + self.r.range(0, D), ky = [], kx = [], ko = [];
      while (t + D < self.t1 + D) {
        var dx = self.r.range(-40, 40);
        ky.push([t, 0, 0, 'none'], [t, D, -rise * self.r.range(0.7, 1.1), 'power1.out']);
        kx.push([t, 0, 0, 'none'], [t, D, dx, 'sine.inOut']);
        ko.push([t, D * 0.2, 1, 'none'], [t + D * 0.2, D * 0.8, 0, 'power1.in']);
        t += D + self.r.range(0, 0.4);
      }
      self.seq(el, 'y', 0, ky); self.seq(el, 'x', 0, kx); self.seq(el, 'opacity', 0, ko);
    });
  };
  Animator.prototype.reveal = function (name, delay, dur) {
    var self = this;
    this.q(name).forEach(function (el) {
      if (G.gsap) G.gsap.set(el, { svgOrigin: '0 0', scaleX: 0.0001 });
      self.seq(el, 'scaleX', 0.0001, [[self.t0 + delay, dur, 1, 'power1.inOut']]);
    });
  };

  /* ================================================================ public */
  S2D.makeSet = function (name, o) {
    o = o || {};
    if (!SETS[name]) throw new Error('S2D: unknown set ' + name + ' (have ' + S2D.SET_NAMES.join(', ') + ')');
    var id = 'set' + ++SUID + '_';
    var r = rng(o.seed != null ? o.seed : name);
    var spec = SETS[name](r, o, id);
    var back = document.createElementNS(NS, 'g'), front = document.createElementNS(NS, 'g');
    back.setAttribute('class', 's2d-set s2d-' + name);
    back.innerHTML = '<defs>' + spec.defs + '</defs>' + spec.back;
    front.setAttribute('class', 's2d-set-front');
    front.innerHTML = spec.front;
    // every animated set group turns/scales about its own origin (its pivot wrapper)
    var animated = Array.prototype.slice.call(back.querySelectorAll('[data-a]')).concat(Array.prototype.slice.call(front.querySelectorAll('[data-a]')));
    if (G.gsap && animated.length) G.gsap.set(animated, { svgOrigin: '0 0' });
    var set = {
      name: name, back: back, front: front, floorY: spec.floorY,
      animate: function (tl, t0, t1, seed) {
        var ar = rng((o.seed != null ? o.seed : name) + ':anim:' + (seed || 0) + ':' + t0);
        var both = { querySelectorAll: function (sel) { return Array.prototype.slice.call(back.querySelectorAll(sel)).concat(Array.prototype.slice.call(front.querySelectorAll(sel))); } };
        spec.anim(new Animator(both, tl, t0, t1, ar));
        return set;
      }
    };
    // the reveal mask lives in <defs>: make sure it starts hidden even before the timeline touches it
    return set;
  };

  // scene = one SVG: set back, characters, set front, optional vignette. view = [x, y, w, h] in world units
  S2D.makeScene = function (host, o) {
    o = o || {};
    var view = o.view || [0, 0, 1920, 1080];
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', view.join(' '));
    svg.setAttribute('width', o.width || 1920);
    svg.setAttribute('height', o.height || 1080);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.style.display = 'block';
    svg.style.width = '100%';
    svg.style.height = '100%';
    var set = S2D.makeSet(o.set || 'western', { seed: o.seed });
    svg.appendChild(set.back);
    var chars = document.createElementNS(NS, 'g');
    chars.setAttribute('class', 's2d-chars');
    svg.appendChild(chars);
    svg.appendChild(set.front);
    if (o.vignette !== false) {
      var vg = document.createElementNS(NS, 'g'), vid = 'vg' + ++SUID;
      var cx = view[0] + view[2] / 2, cy = view[1] + view[3] / 2, rr = Math.hypot(view[2], view[3]) * 0.62;
      vg.innerHTML = '<defs>' + rgr(vid, cx, cy, rr, [[0, '#140a1c', 0], [0.62, '#140a1c', 0], [1, '#140a1c', o.vignette === 'strong' ? 0.5 : 0.32]]) + '</defs>' +
        P`<rect x="${view[0] - view[2]}" y="${view[1] - view[3]}" width="${view[2] * 3}" height="${view[3] * 3}" fill="url(#${vid})"/>`;
      svg.appendChild(vg);
    }
    host.appendChild(svg);
    return {
      svg: svg, set: set, chars: chars, floorY: set.floorY,
      add: function (c, x, scale, y) { c.place(x, y == null ? set.floorY : y, scale || 1); chars.appendChild(c.el); return c; },
      animate: function (tl, t0, t1) { set.animate(tl, t0, t1); return this; }
    };
  };
})(typeof window !== 'undefined' ? window : this);
