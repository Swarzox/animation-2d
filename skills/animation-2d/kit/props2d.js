/* animation-2d / props2d.js — helpers for story-specific props (a tank, a ship, a wave, a map pin …) drawn in the same flat style.
 * Load after chars2d.js and sets2d.js.
 *
 *   PROPS.myProp = function (sc, tl, t0, t1, args) {
 *     var g = S2D.layer(sc, 'back');                 // 'back' = behind the characters, 'front' = in front of them
 *     var tank = S2D.draw(g, '<rect x="-120" y="-400" width="240" height="400" fill="#7a4a2a" ' + S2D.STROKE + '/>', 300, 950);
 *     tl.fromTo(tank, { scale: 0.9 }, { scale: 1, duration: 0.4, ease: 'back.out(2)', immediateRender: false }, t0);
 *   };
 *
 * Style rules (so props match the characters and sets): flat fills, one darker shade on one side (S2D.color.shade(c, -0.18)),
 * outline S2D.INK at width 2.4 (S2D.STROKE), rounded joins, no gradients except skies / liquids / glows, no text inside the art.
 * World units: the 16:9 frame is x 0..1920, y 0..1080, the ground line of most sets is y ≈ 960–990.
 */
(function (G) {
  'use strict';
  var S2D = (G.S2D = G.S2D || {});
  var NS = 'http://www.w3.org/2000/svg';
  G.PROPS = G.PROPS || {};
  S2D.STROKE = 'stroke="' + S2D.INK + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
  S2D.STROKE_THIN = 'stroke="' + S2D.INK + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';

  // a group for props, placed behind the characters ('back') or in front of them ('front', still under the vignette)
  S2D.layer = function (sc, where) {
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 's2d-props-' + (where || 'back'));
    if (where === 'front') sc.svg.insertBefore(g, sc.set.front.nextSibling);
    else sc.svg.insertBefore(g, sc.chars);
    return g;
  };

  // append SVG markup inside a pivot wrapper at (x, y): animate the returned group with x/y/scale/rotation/opacity,
  // it turns and scales about (x, y)
  S2D.draw = function (parent, markup, x, y) {
    var outer = document.createElementNS(NS, 'g');
    outer.setAttribute('transform', 'translate(' + (x || 0) + ' ' + (y || 0) + ')');
    var inner = document.createElementNS(NS, 'g');
    inner.innerHTML = markup;
    outer.appendChild(inner);
    parent.appendChild(outer);
    if (G.gsap) G.gsap.set(inner, { svgOrigin: '0 0' });
    return inner;
  };
})(typeof window !== 'undefined' ? window : this);
