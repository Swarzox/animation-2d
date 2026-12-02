/* example prop: a stack of wooden crates that topples on a cue.  plan: { "use": "crates", "args": { "x": 1300, "fall_at": "@fell" } } */
PROPS.crates = function (sc, tl, t0, t1, args) {
  var g = S2D.layer(sc, 'back'), y = sc.floorY, x = args.x || 1300, wood = '#b9824f', dark = S2D.color.shade(wood, -0.2);
  function crate(w) {
    return '<rect x="' + (-w / 2) + '" y="' + (-w) + '" width="' + w + '" height="' + w + '" rx="6" fill="' + wood + '" ' + S2D.STROKE + '/>' +
      '<rect x="' + (w / 2 - w * 0.18) + '" y="' + (-w) + '" width="' + (w * 0.18) + '" height="' + w + '" fill="' + dark + '"/>' +
      '<path d="M' + (-w / 2 + 10) + ' ' + (-w + 10) + 'L' + (w / 2 - 10) + ' -10M' + (w / 2 - 10) + ' ' + (-w + 10) + 'L' + (-w / 2 + 10) + ' -10" ' + S2D.STROKE_THIN + '/>';
  }
  var a = S2D.draw(g, crate(150), x - 80, y), b = S2D.draw(g, crate(150), x + 80, y), c = S2D.draw(g, crate(130), x, y - 150);
  if (args.fall_at != null) {
    tl.fromTo(c, { rotation: 0, x: 0, y: 0 }, { rotation: 58, x: 150, y: 140, duration: 0.55, ease: 'power2.in', immediateRender: false }, args.fall_at);
    tl.fromTo(c, { y: 140 }, { y: 128, duration: 0.12, ease: 'power1.out', yoyo: true, repeat: 1, immediateRender: false }, args.fall_at + 0.55);
  }
};
