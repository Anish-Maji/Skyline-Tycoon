"use strict";
/* ================= LANDMARKS AND REGIONAL HOUSES =================
   The top building of a city is its own landmark when it has one (LANDMARKS in config.js), otherwise the Hotel.
   House 3, the building just below it, looks different in every region (REGION_HOUSES in config.js).
   Everything here is drawn in code, piece by piece: each drop(piece(b, from, to), ...) is one piece that falls into place
   while the building goes up, and floats away when it is taken apart. (b is the build progress, see drop() in render.js.)

   To add a landmark: write a drawing in LANDMARK_ART, then give a city that style in LANDMARKS.
   Buildings are drawn in their own directions, so they fit every side of the board:
     a  runs along the board's edge, from -.42 to .42
     q  runs across the tile, from -.29 (back) to .29 (front)
     z  is up (about .95 at most)
   Things nearer the viewer (bigger a + q) are drawn later. */
const LANDMARK_SIZE = 1.08, GOLD = "#f0b429", WATER = "#4fbfe3", LAWN = "#86c56a", SAND = "#f1d9a0", WOOD = "#5b4636";

/* What tile i builds: {top: its landmark or undefined, house: its region's House 3} */
function cityLook(i){ const t = TILES[i]; return {code:t.code, top:LANDMARKS[t.code], house:REGION_HOUSES[t.g]}; }

/* Finished buildings don't change, so each one is drawn once, kept as a picture and reused on every frame (much faster on
   phones). key says what it looks like; draw() draws it. Buildings going up or coming apart are always drawn live. */
const SPRITES = new Map(), SPRITES_MAX = 120;
function drawSprite(key, X, Y, draw){
  const k = V.k, dpr = Math.min(2, window.devicePixelRatio || 1), id = key + "|" + k + "|" + dpr, w = Math.ceil(k*2.200), h = Math.ceil(k*2.200), ax = w/2, ay = Math.round(k*1.500);   // (ax, ay): where the middle of the building's base is
  let im = SPRITES.get(id);
  if (!im){
    im = document.createElement("canvas"); im.width = w*dpr; im.height = h*dpr;
    const save = Object.assign({}, V); V.ctx = im.getContext("2d"); V.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); V.lift = 0;
    const p = P(X, Y, 0); V.ox += ax - p[0]; V.oy += ay - p[1];
    try { draw(); } finally { Object.assign(V, save); }
    if (SPRITES.size >= SPRITES_MAX) SPRITES.clear();   // the window was resized many times
    SPRITES.set(id, im);
  }
  const [x, y] = P(X, Y, 0), snap = n => Math.round(n*dpr)/dpr;   // whole pixels keep it sharp
  V.ctx.drawImage(im, snap(x - ax), snap(y - ay), w, h);
}

/* The drawing tools for one building at (X, Y). col is the owner's color, wall, trim and win come from the look. */
function buildKit(X, Y, col, along, b, look, size){
  const S = size || LANDMARK_SIZE, c = V.ctx, flip = along !== "X", wall = look.wall || "#f4ede0", trim = look.trim || shade(wall, .45), win = look.window || "#6b4636";
  const at = (a, q, z) => flip ? P(X + q*S, Y + a*S, z*S) : P(X + a*S, Y + q*S, z*S);
  const px = n => Math.max(1, V.k*S*n);   // a line width in board units
  /* the front (end = false) and the end wall (end = true) catch the light differently, and swap on the flipped sides */
  const soft = look.soft, lit = (end, color) => shade(color, end !== flip ? (soft ? -.17 : -.3) : soft ? -.05 : -.1);   // soft: lighter shadows, for white marble
  const shape = (pts, color) => poly(pts.map(p => at(p[0], p[1], p[2])), color);
  const line = (pts, color, w) => { c.strokeStyle = color; c.lineWidth = px(w || .012); c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); pts.forEach((p, n) => { const s = at(p[0], p[1], p[2]); n ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1]); }); c.stroke(); c.lineCap = "butt"; };
  const block = (a, q, la, lq, z, h, color) => soft ? (shape([[a, q + lq, z], [a + la, q + lq, z], [a + la, q + lq, z + h], [a, q + lq, z + h]], lit(false, color)), shape([[a + la, q + lq, z], [a + la, q, z], [a + la, q, z + h], [a + la, q + lq, z + h]], lit(true, color)), shape([[a, q, z + h], [a + la, q, z + h], [a + la, q + lq, z + h], [a, q + lq, z + h]], shade(color, .3)))
    : flip ? box3(X + q*S, Y + a*S, lq*S, la*S, h*S, color, z*S) : box3(X + a*S, Y + q*S, la*S, lq*S, h*S, color, z*S);
  const round = (a, q, r, z0, z1, side, top) => flip ? cylinder(X + q*S, Y + a*S, r*S, z0*S, z1*S, side, top) : cylinder(X + a*S, Y + q*S, r*S, z0*S, z1*S, side, top);
  /* a round tower that gets narrower: r0 at the bottom, r1 at the top */
  const taper = (a, q, r0, r1, z0, z1, side, top) => { const p0 = at(a, q, z0), p1 = at(a, q, z1), x0 = r0*S*V.k*Math.SQRT2, x1 = r1*S*V.k*Math.SQRT2;
    const body = from => { c.beginPath(); c.ellipse(p0[0], p0[1], x0, x0/2, 0, 0, from); if (from === Math.PI){ c.lineTo(p1[0] - x1, p1[1]); c.ellipse(p1[0], p1[1], x1, x1/2, 0, Math.PI, 0, true); } else { c.lineTo(p1[0], p1[1] + x1/2); c.ellipse(p1[0], p1[1], x1, x1/2, 0, Math.PI/2, 0, true); } c.closePath(); c.fill(); };
    c.fillStyle = side; body(Math.PI); c.fillStyle = "rgba(0,0,0,.14)"; body(Math.PI/2);
    if (top){ c.fillStyle = top; c.beginPath(); c.ellipse(p1[0], p1[1], x1, x1/2, 0, 0, Math.PI*2); c.fill(); } };
  /* a point on a wall: the front wall at depth q = w, or the end wall at a = w. m runs along that wall. */
  const on = (end, w, m, z) => end ? at(w, m, z) : at(m, w, z);
  const panel = (end, w, m0, m1, z0, z1, color) => poly([on(end, w, m0, z0), on(end, w, m1, z0), on(end, w, m1, z1), on(end, w, m0, z1)], color);
  const arch = (end, w, m, wide, z, h, color) => poly([[-.5, 0], [.5, 0], [.5, .58], [.32, .82], [0, 1], [-.32, .82], [-.5, .58]].map(([u, v]) => on(end, w, m + u*wide, z + v*h)), color);   // pointed
  const bow = (end, w, m, wide, z, h, color) => { const r = wide/2, pts = [[-r, 0], [r, 0]]; for (let n = 0; n <= 10; n++){ const t = n/10*Math.PI; pts.push([Math.cos(t)*r, h - r + Math.sin(t)*r]); } poly(pts.map(([u, v]) => on(end, w, m + u, z + v)), color); };   // rounded
  const disc = (end, w, m, z, r, color) => { const pts = []; for (let n = 0; n < 16; n++){ const t = n/8*Math.PI; pts.push(on(end, w, m + Math.cos(t)*r, z + Math.sin(t)*r)); } poly(pts, color); };
  const spread = (from, to, n, fn) => { for (let k = 0; k < n; k++) fn(n === 1 ? (from + to)/2 : from + (to - from)*k/(n - 1), k); };
  const arches = (end, w, from, to, n, wide, z, h) => spread(from, to, n, m => { arch(end, w, m, wide*1.4, z - h*.05, h*1.16, trim); arch(end, w, m, wide, z, h, win); });
  const windows = (end, w, from, to, n, wide, z, h, color) => spread(from, to, n, m => panel(end, w, m - wide/2, m + wide/2, z, z + h, color || win));
  const clock = (end, w, m, z, r) => { disc(end, w, m, z, r*1.25, WOOD); disc(end, w, m, z, r, "#fffdf2"); const o = on(end, w, m, z), u = on(end, w, m, z + r*.75), v = on(end, w, m + r*.5, z + r*.1);
    c.strokeStyle = "#1c2a33"; c.lineWidth = px(.011); c.beginPath(); c.moveTo(u[0], u[1]); c.lineTo(o[0], o[1]); c.lineTo(v[0], v[1]); c.stroke(); };
  /* roofs. gable: a ridge along a. cross: a ridge along q, so its triangle (pediment) faces the front. hip: slopes on all four sides */
  const gable = (a0, a1, q0, q1, z, h, color, side) => { const m = (q0 + q1)/2;
    shape([[a0, q0, z], [a1, q0, z], [a1, m, z + h], [a0, m, z + h]], shade(color, -.2));
    shape([[a1, q0, z], [a1, q1, z], [a1, m, z + h]], lit(true, side || wall)); shape([[a0, q1, z], [a1, q1, z], [a1, m, z + h], [a0, m, z + h]], flip ? shade(color, -.14) : color); };
  const cross = (a0, a1, q0, q1, z, h, color, side) => { const m = (a0 + a1)/2;
    shape([[a0, q0, z], [a0, q1, z], [m, q1, z + h], [m, q0, z + h]], shade(color, -.2));
    shape([[a0, q1, z], [a1, q1, z], [m, q1, z + h]], lit(false, side || wall)); shape([[a1, q0, z], [a1, q1, z], [m, q1, z + h], [m, q0, z + h]], flip ? color : shade(color, -.14)); };
  const hip = (a0, a1, q0, q1, z, h, color, ridge) => { const m = (q0 + q1)/2, ma = (a0 + a1)/2, r = (a1 - a0)/2*(ridge == null ? .45 : ridge), R0 = [ma - r, m, z + h], R1 = [ma + r, m, z + h];
    shape([[a0, q0, z], [a1, q0, z], R1, R0], shade(color, -.25)); shape([[a0, q0, z], [a0, q1, z], R0], shade(color, -.2));
    shape([[a0, q1, z], [a1, q1, z], R1, R0], flip ? shade(color, -.18) : color); shape([[a1, q0, z], [a1, q1, z], R1], flip ? color : shade(color, -.18)); };
  /* a tip on a dome */
  const finial = (x, y, h) => { c.strokeStyle = GOLD; c.lineWidth = px(.014); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.fillStyle = GOLD; c.beginPath(); c.arc(x, y - h*.45, px(.016), 0, Math.PI*2); c.fill(); };
  const curved = (a, q, z, r, h, color, half, tip) => { const [x, y] = at(a, q, z), rx = r*S*V.k*Math.SQRT2, ry = rx/2, hh = h*S*V.k;
    if (tip) finial(x, y - hh*.94, hh*.36);
    c.fillStyle = color; c.beginPath(); c.moveTo(x, y - hh); half(x, y, rx, hh, 1); c.ellipse(x, y, rx, ry, 0, 0, Math.PI); half(x, y, rx, hh, -1); c.closePath(); c.fill();
    c.fillStyle = "rgba(0,0,0,.16)"; c.beginPath(); c.moveTo(x, y - hh); half(x, y, rx, hh, 1); c.ellipse(x, y, rx, ry, 0, 0, Math.PI/2); c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,.38)"; c.beginPath(); c.ellipse(x - rx*.45, y - hh*.4, rx*.13, hh*.15, .2, 0, Math.PI*2); c.fill(); };
  /* dome: an onion dome. cupola: a plain round one. cone: a pointed roof */
  const dome = (a, q, z, r, h, color, tip) => curved(a, q, z, r, h, color, (x, y, rx, hh, s) => s > 0 ? c.bezierCurveTo(x + rx*.25, y - hh*.74, x + rx*1.32, y - hh*.5, x + rx, y) : c.bezierCurveTo(x - rx*1.32, y - hh*.5, x - rx*.25, y - hh*.74, x, y - hh), tip !== false);
  const cupola = (a, q, z, r, h, color, tip) => curved(a, q, z, r, h, color, (x, y, rx, hh, s) => s > 0 ? c.bezierCurveTo(x + rx*.58, y - hh, x + rx, y - hh*.56, x + rx, y) : c.bezierCurveTo(x - rx, y - hh*.56, x - rx*.58, y - hh, x, y - hh), tip);
  const cone = (a, q, z, r, h, color, tip) => curved(a, q, z, r, h, color, (x, y, rx, hh, s) => s > 0 ? c.lineTo(x + rx, y) : c.lineTo(x, y - hh), tip);
  /* a small rooftop pavilion: four thin pillars under a dome */
  const pavilion = (a, q, z, color) => { const r = .042; block(a - r, q - r, r*2, r*2, z, .012, trim);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => block(a + i*r*.75 - .007, q + j*r*.75 - .007, .014, .014, z + .012, .075, trim));
    block(a - r*1.15, q - r*1.15, r*2.3, r*2.3, z + .087, .014, trim); dome(a, q, z + .1, .04, .09, color || col); };
  const pennant = (a, q, z, tall) => { const p0 = at(a, q, z), p1 = at(a, q, z + (tall || .17)), k = V.k*S; c.strokeStyle = WOOD; c.lineWidth = Math.max(1, k*.018);
    c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); poly([p1, [p1[0] + k*.14, p1[1] + k*.035], [p1[0], p1[1] + k*.08]], col); };
  /* battlements along the front (end = false) or end edge of a wall top */
  const battlements = (end, w, from, to, n, z, color) => spread(from, to, n, m => end ? block(w - .03, m - .018, .03, .036, z, .04, color) : block(m - .018, w - .03, .036, .03, z, .04, color));
  /* a leafy tree or bush */
  const tree = (a, q, z, s, color) => { const p = at(a, q, z), k = V.k*S*s; c.fillStyle = "#7a5232"; c.fillRect(p[0] - k*.12, p[1] - k*.7, k*.24, k*.7); c.fillStyle = color || "#3f9d52"; c.beginPath(); c.arc(p[0], p[1] - k*1.1, k*.72, 0, Math.PI*2); c.fill(); c.fillStyle = "rgba(255,255,255,.18)"; c.beginPath(); c.arc(p[0] - k*.2, p[1] - k*1.3, k*.34, 0, Math.PI*2); c.fill(); };
  /* the base plate in the owner's color, with a ground on it: lawn, water, sand or paving */
  const plate = (ground, f) => drop(piece(b, 0, .3), () => { block(-.42, -.29, .84, .58, 0, .035, col);
    if (ground){ shape([[-.395, -.265, .037], [.395, -.265, .037], [.395, .265, .037], [-.395, .265, .037]], ground);
      if (ground === WATER) [[-.3, .2], [.12, .235], [.2, -.21]].forEach(([a, q]) => line([[a, q, .038], [a + .1, q, .038]], "rgba(255,255,255,.75)", .011)); }
    if (f) f(); });
  const step = (from, to, fn) => drop(piece(b, from, to), fn);   // one piece of the building
  return {c, col, wall, trim, win, flip, at, px, lit, shape, line, block, round, taper, on, panel, arch, bow, disc, spread, arches, windows, clock, gable, cross, hip, dome, cupola, cone, pavilion, pennant, battlements, tree, plate, step, finial};
}

/* Draws a city's landmark. look is its LANDMARKS entry. */
function landmark(X, Y, col, along, b, look){ LANDMARK_ART[look.style](buildKit(X, Y, col, along, b, look), look); }

/* A bridge over water: the deck with its piers. draw(side) adds the part above it, once behind the deck and once in front. */
function bridge(k, deck, piers, draw){
  k.plate(WATER);
  k.step(.12, .42, () => piers.forEach(a => k.block(a - .03, -.12, .06, .24, .037, .12, "#c9c3b6")));
  k.step(.45, .85, () => draw(-.1));
  k.step(.25, .6, () => { k.block(-.44, -.1, .88, .2, .15, .035, deck); k.line([[-.4, 0, .187], [.4, 0, .187]], "#f7f2dc", .01); });
  k.step(.55, .95, () => draw(.1));
  k.step(.8, 1, () => { k.pennant(-.4, .1, .185, .2); k.pennant(.4, .1, .185, .2); });
}

const LANDMARK_ART = {
  /* ---------- palaces and forts, shared by several cities (domes and flags take the owner's color) ---------- */
  lake(k){   // a palace in the water with rooftop pavilions
    const {block, arches, round, dome, pavilion, wall, trim, col, step} = k;
    k.plate(WATER, () => block(-.345, -.215, .69, .43, .036, .045, shade(wall, -.1)));
    step(.15, .55, () => { block(-.3, -.17, .6, .34, .08, .28, wall); arches(false, .17, -.23, .23, 5, .06, .12, .17); arches(true, .3, -.1, .1, 3, .06, .12, .17); block(-.32, -.19, .64, .38, .36, .028, trim); });
    step(.55, .85, () => pavilion(-.26, -.13, .388));
    step(.35, .7, () => { block(-.15, -.1, .3, .2, .388, .18, wall); arches(false, .1, -.09, .09, 3, .05, .41, .12); arches(true, .15, -.045, .045, 2, .05, .41, .12); block(-.17, -.12, .34, .24, .568, .024, trim); });
    step(.6, .92, () => { round(0, 0, .085, .592, .64, trim, trim); dome(0, 0, .64, .1, .2, col); });
    step(.68, 1, () => { pavilion(.26, -.13, .388); pavilion(-.26, .13, .388); pavilion(.26, .13, .388); });
  },
  fort(k){   // round towers, battlements and a tall keep
    const {block, arch, arches, round, dome, pavilion, wall, trim, win, col, step} = k;
    const tower = (a, q) => { round(a, q, .088, .09, .43, wall, trim); round(a, q, .096, .33, .365, col, null); round(a, q, .104, .43, .475, shade(wall, -.06), shade(wall, .2));
      for (let n = 0; n < 8; n++){ const t = n*Math.PI/4 + .2, p = [a + Math.cos(t)*.085, q + Math.sin(t)*.085]; block(p[0] - .016, p[1] - .016, .032, .032, .475, .035, wall); } };
    k.plate(null, () => block(-.385, -.255, .77, .51, .035, .055, shade(wall, -.18)));
    step(.15, .5, () => tower(-.31, -.18));
    step(.15, .55, () => { block(-.31, -.18, .62, .36, .09, .22, wall); block(-.28, -.15, .56, .3, .31, .004, shade(wall, -.2)); });
    step(.4, .75, () => { block(-.14, -.1, .28, .19, .31, .34, shade(wall, .12)); arches(false, .09, -.07, .07, 2, .05, .36, .11); arches(false, .09, -.08, .08, 3, .04, .51, .09); arches(true, .14, -.05, .04, 2, .04, .51, .09); block(-.16, -.12, .32, .23, .65, .028, trim); });
    step(.6, .95, () => { pavilion(-.11, -.005, .678); dome(.04, -.005, .678, .075, .16, col); });
    step(.3, .6, () => { for (let n = 0; n < 7; n++) block(-.235 + n*.075, .15, .04, .03, .31, .045, wall); for (let n = 0; n < 3; n++) block(.28, -.085 + n*.07, .03, .04, .31, .045, wall);
      arch(false, .18, 0, .17, .09, .2, trim); arch(false, .18, 0, .12, .09, .165, win); arches(false, .18, -.17, .17, 2, .035, .19, .07); });
    step(.45, .8, () => { tower(.31, -.18); tower(-.31, .18); });
    step(.55, .9, () => tower(.31, .18));
    step(.75, 1, () => k.pennant(.31, .18, .49));
  },
  tiers(k){   // stacked floors of arched windows
    const {block, arches, dome, wall, trim, col, step} = k;
    const floors = [[.38, .165, .035, .25, 7, 3], [.285, .13, .31, .21, 5, 2], [.185, .095, .545, .18, 3, 1]];
    k.plate();
    floors.forEach(([A, Q, z, h, n, m], f) => {
      step(.12 + f*.15, .5 + f*.15, () => { block(-A, -Q, A*2, Q*2, z, h, wall); arches(false, Q, -A + .06, A - .06, n, .055, z + .045, h*.62); arches(true, A, -Q + .06, Q - .06, m, .05, z + .045, h*.62); block(-A - .015, -Q - .015, A*2 + .03, Q*2 + .03, z + h, .025, trim); });
      /* little domes on the step beside the floor above */
      const next = floors[f + 1]; if (next) step(.55 + f*.1, .85 + f*.1, () => { const a = (A + next[0])/2; dome(-a, 0, z + h + .025, .04, .1, col); dome(a, 0, z + h + .025, .04, .1, col); });
    });
    step(.72, 1, () => { dome(-.13, 0, .75, .045, .1, col); dome(.13, 0, .75, .045, .1, col); dome(0, 0, .75, .075, .17, col); });
  },
  royal(k, look){   // a long palace with corner towers and a tall tower in the middle
    const {block, arch, arches, round, dome, cupola, wall, trim, win, col, step} = k;
    const corner = (a, q) => { block(a - .065, q - .065, .13, .13, .07, .37, wall); [.12, .29].forEach(z => { arches(false, q + .065, a, a, 1, .05, z, .11); arches(true, a + .065, q, q, 1, .05, z, .11); }); block(a - .075, q - .075, .15, .15, .44, .02, trim); round(a, q, .042, .46, .49, trim, trim); dome(a, q, .49, .05, .12, col); };
    k.plate(LAWN, () => block(-.39, -.225, .78, .41, .037, .033, shade(wall, -.12)));
    step(.3, .65, () => corner(-.31, -.12));
    step(.12, .5, () => { block(-.31, -.13, .62, .26, .07, .29, wall); [.11, .24].forEach(z => { arches(false, .13, -.205, -.125, 2, .042, z, .09); arches(false, .13, .125, .205, 2, .042, z, .09); }); arches(true, .31, -.02, -.02, 1, .05, .15, .15); block(-.32, -.14, .64, .28, .36, .02, trim); });
    step(.42, .78, () => { block(-.095, -.1, .19, .19, .38, .27, wall); arches(false, .09, -.05, .05, 2, .048, .41, .1); arches(true, .095, -.05, .04, 2, .048, .41, .1); k.panel(false, .09, -.095, .095, .53, .542, trim); k.panel(true, .095, -.1, .09, .53, .542, trim); arches(false, .09, -.05, .05, 3, .03, .56, .065); arches(true, .095, -.05, .04, 3, .03, .56, .065); block(-.107, -.112, .214, .214, .65, .02, trim); });
    step(.62, .95, () => { [[-.085, -.09], [.085, -.09], [-.085, .08]].forEach(([a, q]) => cupola(a, q, .67, .018, .045, trim)); round(0, -.005, .065, .67, .72, trim, trim); dome(0, -.005, .72, .078, .17, look.gold ? GOLD : col); cupola(.085, .08, .67, .018, .045, trim); });
    step(.3, .65, () => { block(-.095, .12, .19, .075, .07, .23, shade(wall, .12)); [-.055, .055].forEach(a => arch(false, .195, a, .07, .075, .17, trim)); [-.055, .055].forEach(a => arch(false, .195, a, .048, .075, .14, win)); arch(false, .195, 0, .085, .075, .2, trim); arch(false, .195, 0, .06, .075, .17, win); block(-.105, .11, .21, .095, .3, .018, trim); });
    step(.45, .8, () => { corner(.31, -.12); corner(-.31, .1); });
    step(.55, .9, () => corner(.31, .1));
    step(.8, 1, () => { k.pennant(-.16, .235, .037, .2); k.pennant(.16, .235, .037, .2); });
  },

  /* ---------- one-off landmarks, in their real colors ---------- */
  taj(k){   // Taj Mahal: white marble, a great onion dome, four minarets and the long pool
    const {block, arch, round, dome, step} = k, M = "#faf8f2", G = "#dcdcd6", D = "#8f9aa5";
    const minaret = (a, q) => { k.taper(a, q, .034, .026, .085, .6, M, M); [.26, .44].forEach(z => round(a, q, .04, z, z + .016, G, M)); round(a, q, .042, .595, .615, G, M); round(a, q, .022, .615, .66, M, M); cupolaTop(a, q); };
    const cupolaTop = (a, q) => k.dome(a, q, .66, .028, .07, M);
    k.plate(LAWN, () => { block(-.39, -.26, .78, .42, .037, .05, G); k.shape([[-.04, .165, .039], [.04, .165, .039], [.04, .262, .039], [-.04, .262, .039]], WATER); [-.14, .14, .28, -.28].forEach(a => k.tree(a, .215, .037, .045, "#2f7d45")); });
    step(.35, .7, () => { minaret(-.35, -.22); });
    step(.15, .5, () => { block(-.215, -.2, .43, .3, .087, .27, M); [-.155, .155].forEach(a => [.1, .23].forEach(z => { arch(false, .1, a, .075, z, .115, G); arch(false, .1, a, .05, z, .1, D); })); [-.13, .03].forEach(q => [.1, .23].forEach(z => { arch(true, .215, q, .07, z, .115, G); arch(true, .215, q, .046, z, .1, D); })); block(-.222, -.207, .444, .314, .357, .016, G); });
    step(.55, .8, () => { [-.15, .15].forEach(a => k.pavilion(a, -.15, .373, M)); });
    step(.6, 1, () => { round(0, -.05, .105, .373, .45, M, M); round(0, -.05, .112, .44, .455, G, M); dome(0, -.05, .455, .122, .29, M); });
    step(.3, .65, () => { block(-.095, .08, .19, .045, .087, .32, M); arch(false, .125, 0, .155, .087, .295, G); arch(false, .125, 0, .115, .087, .25, D); arch(false, .125, 0, .05, .087, .11, "#5d6975"); });
    step(.65, .9, () => { [-.15, .15].forEach(a => k.pavilion(a, .055, .373, M)); });
    step(.45, .8, () => { minaret(.35, -.22); minaret(-.35, .12); });
    step(.5, .9, () => minaret(.35, .12));
    step(.8, 1, () => { k.pennant(-.39, .25, .037, .22); k.pennant(.39, .25, .037, .22); });
  },
  victoria(k){   // Victoria Memorial: white marble, a round dome with a dark angel on top, and corner towers
    const {block, bow, round, cupola, step} = k, M = "#fffdf7", G = "#e6e8e4", D = "#7c8791";
    const tower = (a, q) => { block(a - .06, q - .06, .12, .12, .07, .31, M); bow(false, q + .06, a, .055, .15, .13, D); bow(true, a + .06, q, .055, .15, .13, D); block(a - .068, q - .068, .136, .136, .38, .018, G); round(a, q, .045, .398, .44, M, M); cupola(a, q, .44, .055, .075, G, true); };
    k.plate(LAWN, () => { block(-.375, -.225, .75, .41, .037, .033, G); k.shape([[-.22, .205, .039], [.22, .205, .039], [.22, .255, .039], [-.22, .255, .039]], WATER); });
    step(.35, .7, () => tower(-.3, -.14));
    step(.15, .5, () => { block(-.3, -.15, .6, .28, .07, .21, M); k.spread(-.2, .2, 6, a => { if (Math.abs(a) > .1) bow(false, .13, a, .05, .1, .13, D); }); k.spread(-.06, .05, 2, q => bow(true, .3, q, .05, .1, .13, D)); block(-.31, -.16, .62, .3, .28, .018, G); });
    step(.45, .8, () => { block(-.14, -.13, .28, .23, .298, .09, M); k.windows(false, .1, -.1, .1, 4, .03, .32, .045, D); block(-.15, -.14, .3, .25, .388, .015, G); });
    step(.6, .95, () => { round(0, -.015, .115, .403, .5, M, M); for (let n = 0; n < 6; n++){ const t = -.3 + n*.42; const p = [Math.cos(t)*.117, -.015 + Math.sin(t)*.117]; k.line([[p[0], p[1], .415], [p[0], p[1], .485]], D, .016); } round(0, -.015, .124, .497, .515, G, M); cupola(0, -.015, .515, .122, .19, "#f4f6f3"); round(0, -.015, .028, .69, .745, M, G); });
    step(.75, 1, () => { k.line([[0, -.015, .745], [0, -.015, .83]], "#3d4a45", .022); k.line([[-.035, -.015, .815], [0, -.015, .79], [.035, -.015, .815]], "#3d4a45", .014); });
    step(.3, .65, () => { block(-.085, .12, .17, .055, .07, .27, M); bow(false, .175, 0, .115, .07, .22, G); bow(false, .175, 0, .085, .07, .185, D); block(-.093, .112, .186, .07, .34, .018, G); });
    step(.45, .8, () => { tower(.3, -.14); tower(-.3, .12); });
    step(.55, .9, () => tower(.3, .12));
    step(.8, 1, () => { k.pennant(-.39, .25, .037, .22); k.pennant(.39, .25, .037, .22); });
  },
  indiagate(k){   // India Gate: one tall sandstone arch with a stepped top
    const {block, bow, step} = k, W = "#e6bf8d", T = "#f3d8ae", D = "#8a6038";
    k.plate(LAWN, () => { block(-.3, -.19, .6, .38, .037, .035, "#d9a273"); k.tree(-.35, -.2, .037, .06); k.tree(-.355, .2, .037, .06); });
    step(.12, .42, () => block(-.235, -.12, .47, .24, .072, .05, T));
    step(.2, .65, () => { block(-.215, -.1, .43, .2, .122, .48, W); bow(false, .1, 0, .215, .122, .375, T); bow(false, .1, 0, .175, .122, .345, D); bow(false, .1, 0, .12, .122, .32, "#6b4827");
      bow(true, .215, 0, .105, .122, .25, T); bow(true, .215, 0, .075, .122, .22, D); [-.16, .16].forEach(a => k.panel(false, .1, a - .025, a + .025, .4, .425, D));
      k.panel(false, .1, -.215, .215, .525, .54, T); k.panel(true, .215, -.1, .1, .525, .54, T); });
    step(.5, .8, () => { block(-.24, -.125, .48, .25, .602, .035, T); block(-.2, -.095, .4, .19, .637, .09, W); for (let n = 0; n < 5; n++) k.panel(false, .095, -.11 + n*.05, -.085 + n*.05, .66, .695, D); block(-.215, -.11, .43, .22, .727, .02, T); });
    step(.65, .95, () => { block(-.13, -.07, .26, .14, .747, .05, W); block(-.08, -.05, .16, .1, .797, .035, T); k.taper(0, 0, .03, .055, .832, .862, W, "#b98552"); });
    step(.75, 1, () => { k.pennant(.35, -.21, .037, .34); k.pennant(.35, .21, .037, .34); });
  },
  gateway(k){   // Gateway of India: a wide basalt arch by the sea, with four turrets
    const {block, arch, round, cupola, step} = k, W = "#dfba74", T = "#f0d7a0", D = "#7d5c2e";
    const turret = (a, q) => { round(a, q, .035, .1, .6, W, T); [.3, .47].forEach(z => round(a, q, .041, z, z + .018, T, T)); round(a, q, .044, .6, .62, T, T); round(a, q, .028, .62, .67, W, T); cupola(a, q, .67, .038, .055, T, true); };
    k.plate(WATER, () => { block(-.4, -.27, .8, .42, .036, .062, "#cfc5b0"); block(-.1, .15, .2, .05, .036, .04, "#c2b79f"); });
    step(.35, .7, () => { turret(-.15, -.12); turret(.15, -.12); });
    step(.12, .5, () => { block(-.36, -.1, .72, .19, .098, .28, W); [-.25, .25].forEach(a => { arch(false, .09, a, .115, .098, .215, T); arch(false, .09, a, .08, .098, .18, D); }); arch(true, .36, -.005, .1, .098, .2, T); arch(true, .36, -.005, .065, .098, .165, D);
      k.panel(false, .09, -.36, .36, .34, .352, T); block(-.37, -.11, .74, .21, .378, .022, T); k.battlements(false, .1, -.35, .35, 13, .4, W); });
    step(.3, .7, () => { block(-.155, -.125, .31, .245, .098, .46, W); arch(false, .12, 0, .2, .098, .38, T); arch(false, .12, 0, .155, .098, .335, D); arch(false, .12, 0, .1, .098, .27, "#5d431f");
      k.panel(false, .12, -.12, .12, .5, .512, T); k.panel(true, .155, -.1, .1, .5, .512, T); arch(true, .155, 0, .07, .42, .07, D); block(-.165, -.135, .33, .265, .558, .022, T); k.battlements(false, .12, -.1, .1, 5, .58, W); });
    step(.45, .85, () => { cupola(0, 0, .58, .085, .09, T, true); });
    step(.5, .9, () => { turret(-.15, .12); turret(.15, .12); });
    step(.8, 1, () => { k.pennant(-.37, .12, .098, .2); k.pennant(.37, .12, .098, .2);
      const p = k.at(.26, .235, .05), s = k.px(.1); k.c.fillStyle = "#8a4b2a"; k.c.beginPath(); k.c.ellipse(p[0], p[1], s, s*.36, 0, 0, Math.PI); k.c.fill(); poly([[p[0], p[1]], [p[0], p[1] - s*1.300], [p[0] + s*.75, p[1] - s*.15]], "#ffffff"); });
  },
  charminar(k){   // Charminar: four great arches under four tall minarets
    const {block, arch, round, dome, step} = k, W = "#ead9ac", T = "#f8eed2", D = "#8a7346";
    const minaret = (a, q) => { round(a, q, .045, .075, .78, W, T); [.4, .52, .64].forEach(z => { round(a, q, .058, z, z + .022, T, T); round(a, q, .05, z - .02, z, shade(W, -.15), null); }); round(a, q, .058, .77, .79, T, T); round(a, q, .036, .79, .83, W, T); dome(a, q, .83, .042, .1, T); };
    k.plate("#d8cdb8", () => block(-.27, -.25, .54, .5, .037, .038, T));
    step(.35, .75, () => minaret(-.185, -.185));
    step(.12, .55, () => { block(-.185, -.185, .37, .37, .075, .34, W); [false, true].forEach(e => { arch(e, .185, 0, .235, .075, .3, T); arch(e, .185, 0, .19, .075, .265, D); arch(e, .185, 0, .12, .075, .22, "#5f4d2b"); }); block(-.2, -.2, .4, .4, .415, .022, T); });
    step(.4, .75, () => { block(-.17, -.17, .34, .34, .437, .085, W); [false, true].forEach(e => { k.spread(-.11, .11, 6, m => arch(e, .17, m, .03, .445, .065, D)); }); block(-.18, -.18, .36, .36, .522, .016, T);
      block(-.16, -.16, .32, .32, .538, .055, W); [false, true].forEach(e => k.spread(-.12, .12, 8, m => k.panel(e, .16, m - .009, m + .009, .55, .58, D))); });
    step(.5, .85, () => { minaret(.185, -.185); minaret(-.185, .185); });
    step(.6, .95, () => minaret(.185, .185));
    step(.8, 1, () => { k.pennant(-.35, .2, .037, .3); k.pennant(.35, .2, .037, .3); });
  },
  hawa(k){   // Hawa Mahal: a pink wall like a crown, full of little windows
    const {block, dome, panel, step} = k, W = "#e58a72", T = "#fbe3cf", D = "#8f4034";
    const rows = [[.38, .035, 9], [.38, .18, 9], [.31, .325, 7], [.225, .46, 5], [.135, .585, 3]], H = [.145, .145, .135, .125, .115];
    k.plate("#e9cdb0");
    rows.forEach(([A, z, n], f) => step(.1 + f*.12, .45 + f*.12, () => { const h = H[f], deep = .13 - f*.013; block(-A, -deep, A*2, deep*2, z, h, W);
      k.spread(-A + .045, A - .045, n, m => { panel(false, deep, m - .032, m + .032, z + .015, z + h*.78, T); k.arch(false, deep, m, .042, z + .025, h*.62, D); k.line([[m, deep, z + .03], [m, deep, z + h*.6]], T, .005); });
      k.spread(-deep + .05, deep - .05, f < 3 ? 2 : 1, m => { k.arch(true, A, m, .06, z + .018, h*.72, T); k.arch(true, A, m, .04, z + .025, h*.58, D); });
      block(-A - .01, -deep - .01, A*2 + .02, deep*2 + .02, z + h - .015, .018, T); }));
    /* little domes along each step of the crown */
    step(.62, .9, () => { [[.345, .328], [.268, .463], [.18, .588]].forEach(([a, z]) => [-a, a].forEach(m => dome(m, 0, z, .027, .07, T))); });
    step(.72, 1, () => { [-.09, 0, .09].forEach((a, n) => dome(a, 0, .7, n === 1 ? .04 : .03, n === 1 ? .1 : .07, T)); k.pennant(0, 0, .82, .14); });
  },
  golghar(k){   // Golghar: a giant beehive with a stair winding up its side
    const {cupola, arch, step, c, at} = k, W = "#efe0bd", T = "#fff6df";
    k.plate(LAWN, () => { k.round(0, 0, .25, .037, .07, "#cdb98f", "#dfcda6"); k.tree(-.36, .2, .037, .06); k.tree(.36, -.21, .037, .06); });
    step(.15, .7, () => cupola(0, 0, .07, .225, .62, W));
    step(.5, .9, () => { const s = LANDMARK_SIZE*V.k;
      /* the stair climbs across the face, from the bottom left to the top */
      [["#b89d69", .05, 0], [T, .03, -.008]].forEach(([color, w, up]) => { c.strokeStyle = color; c.lineWidth = s*w; c.beginPath(); for (let n = 0; n <= 24; n++){ const u = n/24, z = .1 + u*.57, r = .3*Math.sqrt(Math.max(0, 1 - Math.pow((z - .07)/.63, 2.300))), t = 2.900 - u*2.500, p = at(0, 0, z - up); const x = p[0] + Math.cos(t)*r*s, y = p[1] + Math.sin(t)*r*s*.42; n ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); });
      c.strokeStyle = "#a58a58"; c.lineWidth = k.px(.007); for (let n = 1; n < 24; n++){ const u = n/24, z = .1 + u*.57, r = .3*Math.sqrt(Math.max(0, 1 - Math.pow((z - .07)/.63, 2.300))), t = 2.900 - u*2.500, p = at(0, 0, z), x = p[0] + Math.cos(t)*r*s, y = p[1] + Math.sin(t)*r*s*.42; c.beginPath(); c.moveTo(x, y - s*.018); c.lineTo(x + s*.006, y + s*.018); c.stroke(); } });
    step(.6, .95, () => { arch(false, .225, .06, .13, .075, .18, T); arch(false, .225, .06, .085, .075, .14, "#6b5430"); k.round(0, 0, .035, .675, .725, T, T); });
    step(.75, 1, () => k.pennant(0, 0, .725, .18));
  },
  rumi(k){   // Rumi Darwaza: one huge pointed gateway with a fan of buds along the top
    const {block, arch, round, dome, step} = k, W = "#ecd5a0", T = "#fbeecb", D = "#8a6a3a";
    const turret = (a, q, top) => { round(a, q, .042, .06, top, W, T); round(a, q, .05, top - .12, top - .1, T, T); round(a, q, .05, top, top + .018, T, T); dome(a, q, top + .018, .042, .1, T); };
    k.plate("#d9cbb0");
    step(.12, .5, () => { block(-.37, -.1, .74, .2, .037, .3, W); [-.275, .275].forEach(a => [.06, .19].forEach(z => { arch(false, .1, a, .09, z, .125, T); arch(false, .1, a, .06, z, .1, D); })); k.spread(-.045, .045, 2, q => arch(true, .37, q, .06, .08, .16, D)); block(-.38, -.11, .76, .22, .337, .018, T); k.battlements(false, .1, -.35, .35, 11, .355, W); });
    step(.35, .75, () => { block(-.2, -.12, .4, .24, .037, .5, W); [[.36, .57, T], [.31, .525, "#d8b36c"], [.255, .47, T], [.2, .41, "#caa25c"], [.14, .33, D]].forEach(([w, h, color]) => arch(false, .12, 0, w, .037, h, color)); arch(true, .2, 0, .11, .3, .16, T); arch(true, .2, 0, .075, .3, .13, D); block(-.21, -.13, .42, .26, .537, .016, T); });
    step(.5, .85, () => { k.round(0, -.04, .05, .553, .77, W, T); dome(0, -.04, .77, .055, .12, T); });
    step(.6, .92, () => { const fan = (rx, rz, color) => { const pts = []; for (let n = 0; n <= 14; n++){ const t = Math.PI*n/14; pts.push([Math.cos(t)*rx, .11, .553 + Math.sin(t)*rz]); } k.shape(pts, color); };
      for (let n = 0; n <= 10; n++){ const t = Math.PI*(n + .5)/11, a = Math.cos(t), z = Math.sin(t); k.line([[a*.165, .11, .553 + z*.13], [a*.2, .11, .553 + z*.165]], "#c99f55", .022); const p = k.at(a*.205, .11, .553 + z*.175); k.c.fillStyle = T; k.c.beginPath(); k.c.arc(p[0], p[1], k.px(.018), 0, Math.PI*2); k.c.fill(); }
      fan(.18, .145, T); fan(.15, .118, "#d8b36c"); fan(.115, .09, T); fan(.075, .058, "#caa25c"); });
    step(.5, .85, () => { turret(-.36, .1, .4); turret(-.2, .12, .56); });
    step(.6, .95, () => { turret(.2, .12, .56); turret(.36, .1, .4); });
    step(.8, 1, () => { k.pennant(-.36, .22, .037, .22); k.pennant(.36, .22, .037, .22); });
  },
  soudha(k){   // Vidhana Soudha: granite, a row of tall columns, corner domes and a big dome in the middle
    const {block, round, dome, cupola, step} = k, W = "#dcd6c8", T = "#f2eee3", D = "#6f7377";
    const corner = (a, q) => { block(a - .055, q - .055, .11, .11, .393, .07, W); round(a, q, .04, .463, .49, T, T); cupola(a, q, .49, .05, .075, T, true); };
    k.plate(LAWN, () => block(-.395, -.25, .79, .4, .037, .03, "#c8bfae"));
    step(.12, .5, () => { block(-.37, -.2, .74, .31, .067, .305, W); [.1, .195, .29].forEach(z => { k.spread(-.33, -.18, 4, a => k.windows(false, .11, a, a, 1, .022, z, .055, D)); k.spread(.18, .33, 4, a => k.windows(false, .11, a, a, 1, .022, z, .055, D)); k.windows(true, .37, -.15, .06, 5, .022, z, .055, D); });
      [.17, .265].forEach(z => { k.panel(false, .11, -.37, .37, z, z + .01, T); k.panel(true, .37, -.2, .11, z, z + .01, T); }); block(-.385, -.215, .77, .34, .372, .021, T); });
    step(.45, .75, () => { corner(-.315, -.145); corner(.315, -.145); });
    step(.6, .95, () => { block(-.11, -.13, .22, .19, .393, .11, W); k.windows(false, .06, -.08, .08, 5, .018, .41, .065, D); k.windows(true, .11, -.09, .03, 4, .018, .41, .065, D); block(-.12, -.14, .24, .21, .503, .018, T); round(0, -.035, .085, .521, .575, W, T); cupola(0, -.035, .575, .1, .145, T); });
    step(.75, 1, () => { round(0, -.035, .02, .715, .74, GOLD, GOLD); const p = k.at(0, -.035, .775); k.c.fillStyle = GOLD; k.c.beginPath(); k.c.arc(p[0], p[1], k.px(.032), 0, Math.PI*2); k.c.fill(); });
    step(.3, .65, () => { [.067, .087, .107].forEach((z, n) => block(-.2 + n*.012, .11, .4 - n*.024, .13 - n*.022, z, .02, n % 2 ? W : T)); k.panel(false, .112, -.155, .155, .127, .35, D); });
    step(.45, .8, () => { k.spread(-.145, .145, 7, a => block(a - .012, .155, .024, .024, .127, .235, T)); block(-.17, .105, .34, .085, .362, .035, T); });
    step(.6, .9, () => { corner(-.315, .055); corner(.315, .055); });
    step(.8, 1, () => { k.pennant(-.38, .24, .037, .22); k.pennant(.38, .24, .037, .22); });
  },
  station(k){   // Chennai Central: red brick with white arches and a tall clock tower
    const {block, bow, hip, step} = k, W = "#b8483c", T = "#fff3e2", D = "#4c3035";
    const end = a => { block(a - .065, -.16, .13, .3, .06, .31, W); [.1, .23].forEach(z => { bow(false, .14, a, .08, z, .1, T); bow(false, .14, a, .052, z, .08, D); }); if (a > 0) [.1, .23].forEach(z => k.spread(-.1, .08, 3, q => { bow(true, a + .065, q, .06, z, .1, T); bow(true, a + .065, q, .038, z, .08, D); })); block(a - .072, -.167, .144, .314, .37, .016, T); hip(a - .075, a + .075, -.17, .15, .386, .13, "#7f8f9c", 0); };
    k.plate("#cfd3d6", () => { k.shape([[-.38, .2, .038], [.38, .2, .038], [.38, .25, .038], [-.38, .25, .038]], "#7a7f86"); k.line([[-.36, .225, .039], [.36, .225, .039]], "#fff", .008); });
    step(.15, .5, () => end(-.315));
    step(.12, .5, () => { block(-.25, -.13, .5, .25, .037, .27, W); k.spread(-.2, .2, 7, a => { if (Math.abs(a) < .08) return; [.07, .18].forEach(z => { bow(false, .12, a, .055, z, .09, T); bow(false, .12, a, .036, z, .074, D); }); }); k.panel(false, .12, -.25, .25, .165, .175, T); block(-.255, -.135, .51, .26, .307, .016, T); });
    step(.4, .8, () => { block(-.075, -.04, .15, .17, .037, .58, W); bow(false, .13, 0, .1, .037, .16, T); bow(false, .13, 0, .07, .037, .135, D); [.23, .345].forEach(z => { bow(false, .13, 0, .06, z, .09, T); bow(false, .13, 0, .038, z, .075, D); });
      [.21, .46].forEach(z => { k.panel(false, .13, -.075, .075, z, z + .012, T); k.panel(true, .075, -.04, .13, z, z + .012, T); }); k.clock(false, .13, 0, .54, .042); k.clock(true, .075, .045, .54, .042); block(-.085, -.05, .17, .19, .617, .02, T); });
    step(.65, 1, () => { [[-.07, -.035], [.07, -.035], [-.07, .125], [.07, .125]].forEach(([a, q]) => block(a - .014, q - .014, .028, .028, .637, .06, T)); block(-.06, -.025, .12, .14, .637, .06, W); hip(-.075, .075, -.04, .13, .697, .15, "#7f8f9c", 0); k.pennant(0, .045, .84, .13); });
    step(.35, .75, () => end(.315));
  },
  clocktower(k, look){   // a town clock tower: look.wall and look.cap set the colors
    const {block, arch, cupola, step, wall, trim} = k, D = "#5c4434", cap = look.cap;
    k.plate("#d6d0c2", () => { [[0, .037, .25], [.03, .062, .21]].forEach(([, z, r]) => k.round(0, 0, r, z, z + .025, "#b9b1a0", "#cfc7b6")); k.tree(-.36, .19, .037, .06); k.tree(.36, -.2, .037, .06); k.tree(-.36, -.2, .037, .05); });
    step(.12, .45, () => { block(-.145, -.145, .29, .29, .087, .2, wall); [false, true].forEach(e => { arch(e, .145, 0, .16, .087, .17, trim); arch(e, .145, 0, .115, .087, .14, D); }); block(-.16, -.16, .32, .32, .287, .022, trim); });
    step(.3, .65, () => { block(-.115, -.115, .23, .23, .309, .22, wall); [false, true].forEach(e => { k.spread(-.05, .05, 2, m => { arch(e, .115, m, .06, .335, .15, trim); arch(e, .115, m, .038, .34, .125, D); }); }); block(-.128, -.128, .256, .256, .529, .02, trim); });
    step(.45, .8, () => { block(-.1, -.1, .2, .2, .549, .19, wall); [false, true].forEach(e => k.clock(e, .1, 0, .645, .062)); block(-.118, -.118, .236, .236, .739, .022, trim); });
    step(.65, .95, () => { [[-.09, -.09], [.09, -.09], [-.09, .09]].forEach(([a, q]) => k.cone(a, q, .761, .02, .075, cap)); cupola(0, 0, .761, .085, .12, cap, true); k.cone(.09, .09, .761, .02, .075, cap); });
    step(.8, 1, () => k.pennant(.3, .19, .037, .34));
  },
  bridge(k, look){   // look.kind: cantilever (Howrah), truss, cable or suspension
    const steel = look.wall, lat = (q, pts, deckZ, w) => { for (let n = 0; n < pts.length - 1; n++){ const [a0, z0] = pts[n], [a1, z1] = pts[n + 1]; k.line([[a0, q, z0], [a1, q, z1]], steel, w); k.line([[a1, q, deckZ], [a1, q, z1]], steel, .012); k.line(n % 2 ? [[a0, q, z0], [a1, q, deckZ]] : [[a0, q, deckZ], [a1, q, z1]], steel, .012); } k.line([[pts[0][0], q, deckZ], [pts[pts.length - 1][0], q, deckZ]], steel, w); };
    if (look.kind === "cantilever") return bridge(k, "#8b98a3", [-.24, .24], q => {
      lat(q, [[-.43, .2], [-.36, .32], [-.3, .46], [-.24, .66], [-.18, .5], [-.12, .4], [-.06, .345], [0, .33], [.06, .345], [.12, .4], [.18, .5], [.24, .66], [.3, .46], [.36, .32], [.43, .2]], .185, .024);
      [-.24, .24].forEach(a => { k.line([[a, q, .15], [a, q, .67]], shade(steel, -.15), .034); if (q > 0){ k.line([[a, -q, .66], [a, q, .66]], steel, .02); k.line([[a, -q, .5], [a, q, .5]], steel, .014); } }); });
    if (look.kind === "truss") return bridge(k, "#7d8790", [-.4, -.14, .14, .4], q => {
      [-.28, 0, .28].forEach(m => { lat(q, [[m - .13, .2], [m - .087, .36], [m - .043, .4], [m, .41], [m + .043, .4], [m + .087, .36], [m + .13, .2]], .185, .022); if (q > 0) [-.087, 0, .087].forEach(u => k.line([[m + u, -q, .37], [m + u, q, .37]], steel, .011)); }); });
    if (look.kind === "cable") return bridge(k, "#a9b2b9", [-.2, .2], q => {
      [-.2, .2].forEach(a => { for (let n = 1; n <= 5; n++){ const z = .42 + n*.055; [-1, 1].forEach(s => { const e = a + s*n*(s*a > 0 ? .044 : .038); k.line([[a, q*.15, z], [e, q, .187]], look.cable, .008); }); }
        k.line([[a, q, .1], [a, q*.95, .36], [a, 0, .5], [a, 0, .78]], steel, .04); }); });
    return bridge(k, "#b98a56", [-.3, .3], q => {   // suspension
      [-.3, .3].forEach(a => k.line([[a, q, .1], [a, q, .62]], steel, .04));
      const sag = a => Math.abs(a) <= .3 ? .25 + .35*Math.pow(a/.3, 2) : .6 - (Math.abs(a) - .3)*3; const pts = []; for (let n = 0; n <= 28; n++){ const a = -.43 + n*.86/28; pts.push([a, q, Math.max(.19, sag(a))]); } k.line(pts, look.cable, .016);
      for (let n = -6; n <= 6; n++){ const a = n*.044; k.line([[a, q, .187], [a, q, sag(a)]], look.cable, .007); } k.line([[-.43, q, .22], [.43, q, .22]], look.cable, .01);
      if (q > 0) [-.3, .3].forEach(a => { k.line([[a, -q, .6], [a, q, .6]], steel, .03); k.line([[a, -q, .45], [a, q, .45]], steel, .02); }); });
  },
  lighthouse(k, look){   // look.wall with bands of look.band, on rocks by the sea
    const {round, taper, cupola, block, step, wall} = k, band = look.band;
    k.plate(WATER, () => { k.round(0, -.01, .235, .036, .075, "#9a8d7c", "#b5a994"); [[-.23, .12, .05], [.2, .14, .045], [.25, -.08, .04], [-.26, -.07, .04]].forEach(([a, q, r]) => round(a, q, r, .036, .06, "#7d7265", "#998d7d")); });
    step(.12, .45, () => { block(-.3, -.11, .17, .17, .06, .14, "#fff6e6"); k.windows(false, .06, -.255, -.175, 2, .035, .11, .045, "#6f8ea3"); k.hip(-.315, -.115, -.125, .075, .2, .085, k.col, .2); });
    const rad = z => .115 - (z - .075)*.09;
    step(.2, .7, () => { const n = 5, z0 = .075, h = .55/n; for (let f = 0; f < n; f++) taper(.05, 0, rad(z0 + f*h), rad(z0 + (f + 1)*h), z0 + f*h, z0 + (f + 1)*h + .002, f % 2 ? band : wall, null);
      k.bow(false, .112, .06, .06, .077, .12, "#5b4636"); [.3, .48].forEach(z => k.bow(false, rad(z), .05, .03, z, .05, "#42586a")); });
    step(.55, .88, () => { round(.05, 0, .095, .625, .65, "#3e4a54", "#5f6d78"); for (let n = 0; n < 9; n++){ const t = -.4 + n*.4; k.line([[.05 + Math.cos(t)*.09, Math.sin(t)*.09, .65], [.05 + Math.cos(t)*.09, Math.sin(t)*.09, .69]], "#3e4a54", .007); }
      round(.05, 0, .05, .65, .745, "#ffe58a", null); const g = k.at(.05, .02, .69); k.c.fillStyle = "rgba(255,240,150,.4)"; k.c.beginPath(); k.c.arc(g[0], g[1], k.px(.12), 0, Math.PI*2); k.c.fill(); [-.2, .5, 1.200, 1.900].forEach(t => k.line([[.05 + Math.cos(t)*.051, Math.sin(t)*.051, .65], [.05 + Math.cos(t)*.051, Math.sin(t)*.051, .745]], "#3e4a54", .01)); });
    step(.7, 1, () => { round(.05, 0, .062, .745, .76, "#3e4a54", "#5f6d78"); cupola(.05, 0, .76, .058, .085, band, true); k.pennant(.33, .16, .037, .26); });
  },
  toytrain(k, look){   // a hill station with a little steam train: look.train is the engine color
    const {block, round, gable, step} = k, E = look.train, wheel = (a, z, r) => { k.disc(false, .205, a, z, r, "#23282c"); k.disc(false, .205, a, z, r*.45, "#c9a24a"); };
    k.plate(LAWN, () => { [[-.33, -.2, .1], [.31, -.21, .09]].forEach(([a, q, s]) => { const p = k.at(a, q, .037); for (let n = 0; n < 3; n++){ const w = k.px(s*(1.100 - n*.28)), y = p[1] - k.px(s*(.5 + n*.95)); poly([[p[0] - w, y], [p[0], y - k.px(s*1.700)], [p[0] + w, y]], shade("#2f8f4e", n*.07)); } });
      k.shape([[-.4, .08, .038], [.4, .08, .038], [.4, .23, .038], [-.4, .23, .038]], "#b7aa96"); for (let n = 0; n < 12; n++) k.line([[-.37 + n*.067, .095, .039], [-.37 + n*.067, .215, .039]], "#7a5b3e", .016); [.12, .195].forEach(q => k.line([[-.4, q, .045], [.4, q, .045]], "#5f6a72", .012)); });
    step(.12, .5, () => { block(-.22, -.19, .46, .2, .037, .22, look.wall); k.windows(false, .01, -.16, .18, 5, .04, .11, .075, "#4e6a7c"); k.panel(false, .01, -.015, .035, .037, .19, "#6b4636"); k.windows(true, .24, -.13, -.05, 2, .04, .11, .075, "#4e6a7c"); });
    step(.35, .7, () => { gable(-.26, .28, -.23, .06, .257, .16, k.col, look.wall); block(.12, -.13, .05, .05, .35, .12, "#b5533c"); k.clock(true, .28, -.085, .315, .032); });
    /* two coaches, then the engine in front */
    [-.29, -.07].forEach((a, n) => step(.4 + n*.12, .72 + n*.12, () => { block(a - .095, .11, .19, .095, .07, .115, n ? shade(E, .25) : E); k.windows(false, .205, a - .06, a + .06, 3, .04, .115, .045, "#fff0bd"); k.panel(false, .205, a - .095, a + .095, .088, .098, "#fff0bd"); block(a - .103, .102, .206, .111, .185, .016, "#f3ead6"); wheel(a - .055, .068, .024); wheel(a + .055, .068, .024); }));
    step(.65, .95, () => { block(.05, .11, .32, .09, .065, .04, "#2b3035"); block(.06, .11, .1, .095, .1, .13, E); k.panel(false, .205, .085, .135, .155, .205, "#fff0bd"); block(.05, .1, .12, .115, .23, .016, "#2b3035"); block(.16, .12, .18, .075, .105, .085, E); k.panel(false, .195, .16, .34, .145, .155, GOLD); round(.3, .157, .022, .19, .27, "#2b3035", "#50565b"); round(.22, .157, .02, .19, .215, GOLD, GOLD); k.disc(true, .34, .157, .15, .028, "#fff0bd");
      wheel(.1, .075, .032); wheel(.2, .075, .032); wheel(.3, .07, .025); });
    step(.8, 1, () => { const p = k.at(.3, .157, .3); [[0, 0, .03], [-.03, -.05, .04], [-.075, -.1, .05]].forEach(([dx, dy, r]) => { k.c.fillStyle = "rgba(255,255,255,.85)"; k.c.beginPath(); k.c.arc(p[0] + k.px(1)*dx, p[1] + k.px(1)*dy, k.px(r), 0, Math.PI*2); k.c.fill(); }); k.pennant(-.23, -.1, .41, .16); });
  },
  houseboat(k, look){   // look.roof "thatch": Kerala's curved cane roof. Otherwise Kashmir's carved wooden boat
    const {block, shape, panel, step, at, c} = k, thatch = look.roof === "thatch", hull = look.hull;
    k.plate(WATER, () => { [[-.33, -.2], [.3, .22], [-.2, .235], [.36, -.2]].forEach(([a, q]) => { const p = at(a, q, .039); c.fillStyle = "#4da257"; c.beginPath(); c.ellipse(p[0], p[1], k.px(.034), k.px(.017), 0, 0, Math.PI*2); c.fill(); c.fillStyle = "#ff9cc2"; c.beginPath(); c.arc(p[0], p[1] - k.px(.01), k.px(.011), 0, Math.PI*2); c.fill(); }); });
    /* the hull, with both ends curving up */
    step(.12, .45, () => { const q0 = -.13, q1 = .13, side = [[-.4, .16], [-.33, .085], [-.28, .04], [.28, .04], [.33, .085], [.4, .16], [.3, .115], [-.3, .115]];
      shape([[-.4, 0, .16], [-.3, q0, .115], [.3, q0, .115], [.4, 0, .16], [.3, q1, .115], [-.3, q1, .115]], shade(hull, .25)); shape([[-.4, 0, .16], [-.28, q1, .04], [.28, q1, .04], [.4, 0, .16], [.3, q1, .115], [-.3, q1, .115]], k.lit(false, hull)); k.line([[-.4, 0, .16], [-.3, q1, .117], [.3, q1, .117], [.4, 0, .16]], shade(hull, .45), .012); });
    if (thatch){
      step(.3, .65, () => { block(-.24, -.095, .48, .19, .115, .15, look.wall); k.spread(-.19, .19, 5, a => { panel(false, .095, a - .03, a + .03, .15, .235, "#5b3d22"); panel(false, .095, a - .024, a - .002, .155, .23, "#cfeaf2"); panel(false, .095, a + .002, a + .024, .155, .23, "#cfeaf2"); }); });
      step(.5, .9, () => { const span = (a0, a1, high, color) => { const n = 8, ring = a => { const pts = []; for (let m = 0; m <= n; m++){ const t = Math.PI*m/n; pts.push([a, -Math.cos(t)*.125, .255 + Math.sin(t)*high]); } return pts; }, A = ring(a0), B = ring(a1);
          for (let m = 0; m < n; m++) shape([A[m], B[m], B[m + 1], A[m + 1]], shade(color, m < 4 ? .1 - m*.02 : -.02 - (m - 4)*.07)); shape(B, shade(color, -.42)); k.line(B, shade(color, .2), .012); for (let u = a0 + .04; u < a1; u += .045) k.line(ring(u).slice(3), shade(color, -.25), .005); };
        span(-.27, -.09, .16, "#c99a56"); span(-.09, .09, .2, "#d8aa64"); span(.09, .27, .16, "#c99a56"); });
    } else {
      step(.3, .65, () => { block(-.27, -.1, .54, .2, .115, .2, look.wall); k.spread(-.2, .2, 5, a => { k.arch(false, .1, a, .08, .145, .15, "#e9bb7b"); k.arch(false, .1, a, .054, .15, .12, "#4b2d1b"); }); k.spread(-.045, .045, 2, q => k.arch(true, .27, q, .05, .145, .13, "#e9bb7b")); panel(false, .1, -.27, .27, .125, .137, "#e9bb7b"); });
      step(.5, .85, () => { block(-.3, -.125, .6, .25, .315, .022, "#d99f5e"); k.spread(-.285, .285, 15, a => { const p = [[a - .015, .125, .315], [a + .015, .125, .315], [a, .125, .283]]; shape(p, "#e9bb7b"); }); k.gable(-.29, .29, -.115, .115, .337, .075, k.col, look.wall); });
      step(.65, .95, () => { block(.29, -.08, .07, .16, .12, .016, "#d99f5e"); [-.07, .065].forEach(q => block(.345, q, .012, .012, .13, .15, "#8a5530")); block(.28, -.09, .09, .18, .28, .016, k.col); });
    }
    step(.75, 1, () => { k.pennant(-.35, .02, .13, .3); /* a little rowing boat */ const p = at(-.12, .235, .045), s = k.px(.075); c.fillStyle = "#7a4a28"; c.beginPath(); c.ellipse(p[0], p[1], s, s*.36, 0, 0, Math.PI); c.fill(); c.fillStyle = k.col; c.fillRect(p[0] - s*.35, p[1] - s*.55, s*.7, s*.14); c.fillRect(p[0] - s*.3, p[1] - s*.5, s*.06, s*.5); c.fillRect(p[0] + s*.25, p[1] - s*.5, s*.06, s*.5); });
  },
  nets(k){   // Fort Kochi's big fishing nets, hanging from wooden frames over the water
    const {block, line, step, shape} = k, W = "#8a5f38";
    const net = (m, from) => {
      step(from, from + .3, () => { block(m - .12, -.23, .24, .13, .06, .025, "#b98a56"); [[-.1, -.21], [.1, -.21], [-.1, -.12], [.1, -.12]].forEach(([a, q]) => line([[m + a, q, .036], [m + a, q, .085]], W, .02)); });
      step(from + .15, from + .5, () => { const top = [m, .035, .66]; line([[m - .09, -.11, .085], top], W, .03); line([[m + .09, -.11, .085], top], W, .03); line([[m, -.22, .36], [m, -.1, .3], top], W, .02); line([[m - .052, -.048, .33], [m + .052, -.048, .33]], W, .02);
        [[-.04, 0], [.03, 0]].forEach(([a]) => { const p = k.at(m + a, -.21, .2); k.c.fillStyle = "#857a6c"; k.c.beginPath(); k.c.arc(p[0], p[1], k.px(.024), 0, Math.PI*2); k.c.fill(); line([[m, -.21, .35], [m + a, -.21, .22]], "#5b4636", .007); }); });
      step(from + .3, from + .65, () => { const top = [m, .035, .62], C = [[m - .165, -.06, .3], [m + .165, -.06, .3], [m + .165, .22, .3], [m - .165, .22, .3]], low = [m, .08, .155];
        for (let n = 0; n < 4; n++) shape([C[n], C[(n + 1) % 4], low], n < 2 ? "rgba(58,140,150,.42)" : "rgba(95,185,190,.5)");
        const mix = (p, r, t) => p.map((v, n) => v + (r[n] - v)*t); for (let n = 0; n < 4; n++){ const A = C[n], B = C[(n + 1) % 4]; [.25, .5, .75].forEach(t => line([mix(A, B, t), low], "rgba(235,255,255,.75)", .005)); [.35, .68].forEach(t => line([mix(A, low, t), mix(B, low, t)], "rgba(235,255,255,.75)", .005)); line([A, B], "#f4fdfd", .009); }
        C.forEach(p => line([top, [(top[0] + p[0])/2 + (p[0] - m)*.22, (top[1] + p[1])/2, .535], p], W, .016)); });
    };
    k.plate(WATER, () => { k.shape([[-.395, -.265, .038], [.395, -.265, .038], [.395, -.15, .038], [-.395, -.15, .038]], SAND); });
    net(-.2, .1); net(.2, .3);
    step(.8, 1, () => { k.pennant(0, -.2, .037, .42); });
  },
  submarine(k){   // a real submarine, now a museum on the beach
    const {block, shape, line, step, c, at} = k, H = "#39434c", L = "#5a6873";
    k.plate(SAND, () => { k.shape([[-.395, .16, .038], [.395, .2, .038], [.395, .265, .038], [-.395, .265, .038]], WATER); k.line([[-.395, .16, .039], [-.1, .185, .039], [.15, .178, .039], [.395, .2, .039]], "#fff", .014); });
    step(.12, .4, () => [-.24, -.02, .2].forEach(a => block(a - .025, -.1, .05, .2, .037, .07, "#c9c2b4")));
    /* the hull: a long rounded tube with a pointed tail, drawn as rings */
    step(.2, .65, () => { const ring = (a, r) => { const o = []; for (let n = 0; n <= 12; n++){ const t = Math.PI*(n/12*1.250 - .2); o.push([a, Math.cos(t)*r, .18 + Math.sin(t)*r]); } return o; };
      const R = [[-.41, .012], [-.35, .045], [-.27, .077], [-.16, .095], [0, .1], [.16, .1], [.28, .09], [.35, .068], [.385, .038], [.4, .01]].map(([a, r]) => ring(a, r));
      for (let n = 0; n < R.length - 1; n++) for (let m = 11; m >= 0; m--) shape([R[n][m], R[n + 1][m], R[n + 1][m + 1], R[n][m + 1]], m < 2 ? "#a8473c" : shade(H, m < 8 ? -.1 + m*.05 : .3 - (m - 7)*.08)); });
    step(.45, .75, () => { shape([[-.4, 0, .2], [-.31, 0, .24], [-.35, 0, .34], [-.4, 0, .34]], L); shape([[-.39, .02, .185], [-.31, .07, .185], [-.33, .16, .185], [-.39, .16, .185]], L); line([[-.15, .03, .278], [.3, .03, .27]], "#87959f", .014); });
    step(.5, .85, () => { block(-.06, -.035, .2, .07, .265, .15, L); block(-.045, -.03, .16, .06, .415, .012, "#7d8b96"); k.spread(-.02, .1, 4, a => k.disc(false, .035, a, .37, .013, "#cfe6f2")); block(.115, -.045, .05, .09, .33, .01, "#7d8b96"); });
    step(.7, 1, () => { line([[.02, 0, .425], [.02, 0, .6]], "#8794a0", .016); line([[.02, 0, .6], [.055, 0, .6]], "#8794a0", .016); line([[.07, 0, .425], [.07, 0, .53]], "#8794a0", .012); k.pennant(-.03, 0, .425, .2); k.pennant(.35, .13, .037, .3); });
    step(.6, .95, () => { const s = [[-.3, .1, .05], [-.3, .16, .05]]; block(-.335, .11, .06, .05, .037, .05, "#fff6e6"); k.hip(-.35, -.26, .095, .175, .087, .05, k.col, 0); });
  },
  lodge(k){   // Shimla's Viceregal Lodge: a grey stone mansion with a tower, in the hills
    const {block, cross, gable, panel, step} = k, W = "#aab0ad", T = "#dfe2dc", D = "#42525c", R = "#59656e";
    const wide = (a, n, from) => { k.spread(a - .035, a + .035, 2, m => [.1, .22].forEach(z => { panel(false, n, m - .024, m + .024, z - .006, z + .081, T); panel(false, n, m - .016, m + .016, z, z + .075, D); })); };
    k.plate(LAWN, () => { block(-.375, -.23, .75, .39, .037, .03, "#93a27d"); [[-.36, .215], [.37, .21], [.1, .235], [-.14, .235]].forEach(([a, q]) => k.tree(a, q, .037, .05, "#2f7d45")); });
    step(.15, .5, () => { block(-.35, -.2, .7, .27, .067, .25, W); [.1, .22].forEach(z => k.spread(-.3, .3, 10, a => panel(false, .07, a - .014, a + .014, z, z + .065, D))); [.1, .22].forEach(z => k.spread(-.14, .01, 4, q => panel(true, .35, q - .015, q + .015, z, z + .065, D))); panel(false, .07, -.35, .35, .197, .206, T); panel(true, .35, -.2, .07, .197, .206, T); });
    step(.4, .75, () => gable(-.365, .365, -.215, .085, .317, .12, R, W));
    step(.5, .85, () => { [-.2, .15].forEach(a => block(a, -.12, .04, .04, .37, .13, "#8f7a6c")); block(-.08, -.15, .16, .17, .317, .33, W); [.48, .56].forEach(z => { panel(false, .02, -.04, -.012, z - .03, z + .02, D); panel(false, .02, .012, .04, z - .03, z + .02, D); }); panel(true, .08, -.09, -.04, .46, .54, D); block(-.088, -.158, .176, .186, .647, .016, T); k.battlements(false, .025, -.065, .065, 4, .663, W); k.battlements(true, .085, -.13, -.01, 4, .663, W); });
    step(.35, .7, () => [-.25, .25].forEach(a => { block(a - .075, .03, .15, .1, .067, .25, W); wide(a, .13); cross(a - .09, a + .09, -.03, .145, .317, .13, R, W); k.disc(false, .145, a, .36, .018, D); }));
    step(.45, .8, () => { block(-.09, .07, .18, .06, .067, .02, T); k.spread(-.075, .075, 4, a => block(a - .009, .11, .018, .018, .087, .12, T)); k.bow(false, .071, 0, .05, .087, .1, "#5b3d2a"); block(-.1, .06, .2, .08, .207, .022, T); });
    step(.75, 1, () => k.pennant(0, -.06, .663, .2));
  },
  threegates(k){   // Teen Darwaza: three arches in a row with carved buttresses
    const {block, arch, round, step} = k, W = "#d6a56c", T = "#efcf9f", D = "#6e4c2b";
    k.plate("#d9cbb0");
    step(.12, .6, () => { block(-.37, -.12, .74, .23, .037, .42, W); [[-.245, .145, .27], [0, .175, .32], [.245, .145, .27]].forEach(([a, w, h]) => { arch(false, .11, a, w*1.250, .037, h*1.130, T); arch(false, .11, a, w, .037, h, D); arch(false, .11, a, w*.62, .037, h*.84, "#50361e"); });
      arch(true, .37, -.005, .12, .037, .25, T); arch(true, .37, -.005, .085, .037, .21, D); k.panel(false, .11, -.37, .37, .4, .412, T); k.panel(true, .37, -.12, .11, .4, .412, T); });
    step(.4, .75, () => { block(-.385, -.135, .77, .26, .457, .022, T); block(-.37, -.12, .74, .23, .479, .05, W); k.battlements(false, .11, -.35, .35, 14, .529, W); k.battlements(true, .37, -.1, .08, 4, .529, W); });
    step(.5, .9, () => [-.37, -.125, .125, .37].forEach(a => { round(a, .115, .034, .037, .52, W, T); [.12, .22, .32, .42].forEach(z => round(a, .115, .04, z, z + .018, T, T)); k.cone(a, .115, .52, .036, .09, T); }));
    step(.7, 1, () => { k.hip(-.12, .12, -.08, .08, .53, .11, k.col, .4); k.pennant(0, 0, .62, .16); });
  },
  thoranam(k){   // Warangal's carved stone arch, the Kakatiya gateway
    const {block, step, line} = k, W = "#9d8f86", T = "#c4b8ad", D = "#6f635b";
    const pillar = (a, w) => { block(a - w, -w*1.1, w*2, w*2.200, .067, .05, T); block(a - w*.72, -w*.8, w*1.440, w*1.600, .117, .34, W); [.2, .37].forEach(z => block(a - w*.8, -w*.88, w*1.600, w*1.760, z, .014, T)); block(a - w, -w*1.100, w*2, w*2.200, .457, .03, T); };
    k.plate(LAWN, () => { block(-.36, -.16, .72, .34, .037, .03, "#b5a99c"); k.tree(-.36, .225, .037, .05); k.tree(.365, -.22, .037, .05); });
    step(.12, .5, () => { pillar(-.28, .05); pillar(-.135, .058); });
    step(.2, .58, () => { pillar(.135, .058); pillar(.28, .05); });
    step(.4, .75, () => { block(-.36, -.07, .72, .14, .487, .05, W); k.spread(-.33, .33, 12, a => k.panel(false, .07, a - .012, a + .012, .495, .528, T)); block(-.385, -.085, .77, .17, .537, .022, T); [-.385, .385].forEach(a => line([[a, .085, .55], [a + Math.sign(a)*.03, .085, .6]], T, .03)); });
    step(.55, .88, () => { block(-.2, -.06, .4, .12, .559, .085, W); k.disc(false, .06, 0, .6, .034, T); k.disc(false, .06, 0, .6, .018, D); k.spread(-.155, .155, 6, a => { if (Math.abs(a) > .05) k.panel(false, .06, a - .015, a + .015, .575, .63, D); }); block(-.215, -.075, .43, .15, .644, .022, T); });
    step(.65, 1, () => { [-.16, -.08, 0, .08, .16].forEach((a, n) => k.cone(a, 0, .666, n === 2 ? .032 : .022, n === 2 ? .12 : .08, T)); [-.3, .3].forEach(a => k.cone(a, 0, .559, .028, .09, T)); k.pennant(-.22, .225, .037, .2); k.pennant(.2, .225, .037, .2); });
  },
  wada(k){   // Pune's Shaniwar Wada: a spiked gate between stone bastions, with a wooden gallery above
    const {block, arch, round, step, panel} = k, W = "#8f8375", B = "#c47a50", T = "#e8d8bd", D = "#4b3422";
    const bastion = a => { k.taper(a, .03, .135, .115, .037, .3, W, null); [.11, .2].forEach(z => round(a, .03, .13 - (z - .037)*.076, z, z + .008, shade(W, -.2), null)); round(a, .03, .115, .3, .43, B, T); round(a, .03, .12, .425, .442, T, B); for (let n = 0; n < 9; n++){ const t = -.5 + n*.36; block(a + Math.cos(t)*.1 - .014, .03 + Math.sin(t)*.1 - .014, .028, .028, .442, .04, B); } };
    k.plate(LAWN, () => k.shape([[-.06, .1, .039], [.06, .1, .039], [.08, .262, .039], [-.08, .262, .039]], "#d8c9a8"));
    step(.12, .5, () => { block(-.39, -.16, .78, .16, .037, .25, W); block(-.39, -.16, .78, .16, .287, .08, B); k.battlements(false, 0, -.37, .37, 14, .367, B); });
    step(.35, .75, () => bastion(-.25));
    step(.3, .7, () => { block(-.145, -.12, .29, .24, .037, .3, W); arch(false, .12, 0, .18, .037, .28, T); arch(false, .12, 0, .135, .037, .235, "#7a4a28"); k.line([[0, .12, .04], [0, .12, .25]], D, .008); for (let r = 0; r < 4; r++) k.spread(-.045, .045, 4, a => k.disc(false, .12, a, .075 + r*.037, .005, GOLD)); block(-.155, -.13, .31, .26, .337, .022, T); });
    step(.5, .85, () => { block(-.125, -.1, .25, .19, .359, .12, "#6b4327"); k.spread(-.11, .11, 5, a => { panel(false, .09, a - .008, a + .008, .359, .479, T); }); k.spread(-.082, .082, 4, a => arch(false, .09, a, .04, .385, .085, "#2f1f14")); k.spread(-.07, .06, 3, q => arch(true, .125, q, .045, .385, .085, T)); block(-.14, -.115, .28, .22, .479, .018, T); });
    step(.6, .95, () => k.hip(-.155, .155, -.13, .12, .497, .1, k.col, .5));
    step(.45, .85, () => bastion(.25));
    step(.8, 1, () => { k.pennant(0, 0, .59, .24); });
  },
  lehpalace(k){   // Leh Palace: plain, leaning mud walls stacked up a bare hill, with prayer flags
    const {shape, panel, step, line, lit} = k, W = "#dcc7a3", T = "#f6ead0", D = "#4a3626";
    /* a storey whose walls lean inward */
    const tier = (a0, a1, q0, q1, z, h) => { const i = h*.1;
      shape([[a0, q1, z], [a1, q1, z], [a1 - i, q1 - i, z + h], [a0 + i, q1 - i, z + h]], lit(false, W)); shape([[a1, q0, z], [a1, q1, z], [a1 - i, q1 - i, z + h], [a1 - i, q0 + i, z + h]], lit(true, W));
      shape([[a0 + i, q0 + i, z + h], [a1 - i, q0 + i, z + h], [a1 - i, q1 - i, z + h], [a0 + i, q1 - i, z + h]], shade(W, .15)); const t = .02; k.block(a0 + i - .006, q0 + i - .006, a1 - a0 - i*2 + .012, q1 - q0 - i*2 + .012, z + h, t, "#8a4a35"); return i; };
    const rows = (q1, a0, a1, z, n) => k.spread(a0, a1, n, a => { panel(false, q1, a - .02, a + .02, z - .006, z + .066, T); panel(false, q1, a - .014, a + .014, z, z + .05, D); panel(false, q1, a - .024, a + .024, z + .06, z + .07, "#8a4a35"); });
    k.plate("#c9b48f", () => { shape([[-.41, .26, .037], [.41, .26, .037], [.36, .2, .13], [-.35, .2, .13]], "#a98f69"); shape([[.41, -.26, .037], [.41, .26, .037], [.36, .2, .13], [.35, -.22, .13]], "#8d7553"); shape([[-.35, -.22, .13], [.35, -.22, .13], [.36, .2, .13], [-.35, .2, .13]], "#bfa67e"); [[-.3, .24], [.1, .235], [.25, .245]].forEach(([a, q]) => { const p = k.at(a, q, .06); k.c.fillStyle = "#8d7553"; k.c.beginPath(); k.c.ellipse(p[0], p[1], k.px(.03), k.px(.018), 0, 0, Math.PI*2); k.c.fill(); }); });
    step(.15, .5, () => { tier(-.33, .33, -.19, .17, .13, .2); rows(.162, -.25, .25, .2, 8); k.spread(-.1, .08, 4, q => panel(true, .322, q - .014, q + .014, .2, .25, D)); });
    step(.35, .7, () => { tier(-.24, .3, -.17, .11, .35, .17); rows(.1, -.16, .22, .4, 6); k.spread(-.08, .04, 3, q => panel(true, .29, q - .014, q + .014, .4, .45, D)); });
    step(.5, .85, () => { tier(-.14, .25, -.15, .05, .54, .15); rows(.04, -.07, .18, .58, 4); panel(false, .042, .03, .09, .565, .655, "#8a4a35"); panel(false, .043, .04, .08, .57, .645, "#f0b429"); });
    step(.62, .95, () => { tier(0, .18, -.13, 0, .71, .09); });
    step(.75, 1, () => { const A = [-.38, .22, .28], B = [.09, -.06, .83], pts = []; for (let n = 0; n <= 10; n++){ const t = n/10; pts.push([A[0] + (B[0] - A[0])*t, A[1] + (B[1] - A[1])*t, A[2] + (B[2] - A[2])*t - Math.sin(Math.PI*t)*.06]); }
      line([[-.38, .22, .05], A], WOOD, .014); line(pts, "#f6ead0", .006); const F = ["#2f7fe0", "#ffffff", "#e5484d", "#25a86a", "#f0b429"]; pts.slice(1, 10).forEach((p, n) => { const s = k.at(...p), w = k.px(.026); k.c.fillStyle = F[n % 5]; k.c.fillRect(s[0] - w/2, s[1], w, w*.9); }); k.pennant(.09, -.06, .82, .15); });
  }
};

/* ================= HOUSE 3, REGION BY REGION =================
   look is the region's REGION_HOUSES entry: style picks the drawing, wall, trim and window the colors.
   Roofs, awnings or flags take the owner's color, so you can still see whose it is. */
function regionHouse(X, Y, col, along, b, look){ HOUSE_ART[look.style](buildKit(X, Y, col, along, b, look, HOUSE_SIZE), look); }
const HOUSE_SIZE = 1;
const HOUSE_ART = {
  towers(k, look){   // two glass towers with a cafe between them
    const {block, step, col, win} = k, glass = look.wall;
    const tower = (a, q, w, h) => { block(a - w, q - w, w*2, w*2, .035, h, glass); [false, true].forEach(e => { const W = e ? a + w : q + w, m = e ? q : a;
        for (let z = .085; z < h; z += .075) k.panel(e, W, m - w, m + w, z, z + .012, "#ffffff"); [-.34, .34].forEach(u => k.panel(e, W, m + u*w*2 - .004, m + u*w*2 + .004, .035, .035 + h, "rgba(255,255,255,.65)")); });
      k.shape([[a - w*.9, q + w, .1], [a - w*.3, q + w, .1], [a + w*.5, q + w, h], [a - w*.1, q + w, h]], "rgba(255,255,255,.22)"); block(a - w - .012, q - w - .012, w*2 + .024, w*2 + .024, .035 + h, .03, col); };
    k.plate("#cfd6da", () => { k.tree(.36, .2, .037, .05); k.tree(-.05, .22, .037, .05); });
    step(.15, .6, () => tower(-.21, -.03, .125, .52));
    step(.5, .8, () => k.line([[-.21, -.03, .585], [-.21, -.03, .7]], "#8794a0", .014));
    step(.35, .7, () => { block(-.1, -.02, .22, .12, .035, .1, "#fff6e6"); k.windows(false, .1, -.04, .07, 2, .08, .05, .055, win); });
    step(.45, .85, () => tower(.22, -.02, .105, .36));
    step(.75, 1, () => { block(-.1, .1, .22, .05, .13, .016, col); k.pennant(.22, -.02, .425, .14); });
  },
  haveli(k, look){   // a sandstone mansion with hanging balconies and a rooftop pavilion
    const {block, arch, arches, step, wall, trim, col, win} = k;
    k.plate(null, () => block(-.39, -.24, .78, .46, .035, .025, shade(wall, -.15)));
    step(.12, .5, () => { block(-.34, -.18, .68, .33, .06, .2, wall); arches(false, .15, -.26, -.14, 2, .055, .1, .12); arches(false, .15, .14, .26, 2, .055, .1, .12); arches(true, .34, -.1, .07, 2, .055, .1, .12); arch(false, .15, 0, .145, .06, .185, trim); arch(false, .15, 0, .1, .06, .15, win); block(-.355, -.195, .71, .36, .26, .02, trim); });
    step(.35, .72, () => { block(-.25, -.15, .5, .26, .28, .16, wall); arches(true, .25, -.07, .05, 2, .05, .31, .1); block(-.265, -.165, .53, .29, .44, .02, trim); });
    /* hanging balconies */
    step(.5, .85, () => [-.14, .14].forEach(a => { block(a - .065, .11, .13, .05, .3, .025, trim); block(a - .055, .11, .11, .04, .325, .09, shade(wall, .12)); k.spread(a - .03, a + .03, 2, m => arch(false, .15, m, .038, .335, .07, win)); block(a - .07, .1, .14, .065, .415, .014, col); k.cupola(a, .13, .429, .038, .045, col); }));
    step(.65, 1, () => { k.pavilion(-.19, -.1, .46); k.pavilion(.19, -.1, .46); k.battlements(false, .11, -.06, .06, 3, .46, trim); k.pennant(.3, .1, .28, .2); });
  },
  chalet(k, look){   // a stone and timber mountain house, snow on its steep roof
    const {block, cross, panel, step, wall, col, win, shape} = k;
    k.plate(LAWN, () => { [[-.36, -.16, .075], [.37, -.18, .06], [.36, .15, .06]].forEach(([a, q, s]) => { const p = k.at(a, q, .037); for (let n = 0; n < 3; n++){ const w = k.px(s*(1.100 - n*.28)), y = p[1] - k.px(s*(.5 + n*.95)); poly([[p[0] - w, y], [p[0], y - k.px(s*1.700)], [p[0] + w, y]], shade("#2f8f4e", n*.07)); } }); });
    step(.12, .45, () => { block(-.26, -.17, .5, .33, .037, .14, "#a7a59c"); [[-.2, .08], [-.1, .13], [.06, .07], [.17, .12], [-.02, .05]].forEach(([a, z]) => panel(false, .16, a - .03, a + .03, z, z + .025, "#8f8d85")); panel(false, .16, .03, .1, .037, .155, "#5b3d2a"); k.windows(true, .24, -.09, .07, 2, .06, .075, .06, win); });
    step(.3, .65, () => { block(-.27, -.18, .52, .35, .177, .15, wall); for (let z = .205; z < .32; z += .03){ k.line([[-.27, .17, z], [.25, .17, z]], shade(wall, -.35), .006); } k.spread(-.16, .14, 3, a => { panel(false, .17, a - .042, a + .042, .215, .3, "#fff6e6"); panel(false, .17, a - .032, a + .032, .222, .293, win); }); k.windows(true, .25, -.09, .08, 2, .06, .22, .07, win); });
    step(.5, .85, () => { block(.1, -.12, .055, .055, .42, .26, "#8d8378"); cross(-.335, .315, -.23, .225, .31, .34, col, wall); k.disc(false, .226, -.01, .44, .045, "#fff6e6"); k.disc(false, .226, -.01, .44, .034, win); });
    step(.65, .95, () => { /* snow along the ridge and the edges */ shape([[-.1, -.23, .555], [-.01, -.23, .652], [-.01, .228, .652], [-.1, .228, .555]], "#ffffff"); shape([[.08, -.23, .555], [-.01, -.23, .652], [-.01, .228, .652], [.03, .228, .605], [.055, .1, .58], [.07, 0, .567], [.06, -.12, .575]], "#f1f7fb"); k.line([[-.335, .228, .31], [-.01, .228, .65], [.315, .228, .31]], "#ffffff", .026); });
    step(.75, 1, () => { block(-.22, .17, .43, .055, .185, .014, "#8a5a34"); k.spread(-.21, .2, 9, a => k.line([[a, .225, .199], [a, .225, .245]], "#8a5a34", .01)); k.line([[-.21, .225, .245], [.2, .225, .245]], "#8a5a34", .012); k.pennant(.3, .24, .037, .2); });
  },
  stilts(k, look){   // a bamboo house on stilts under a big thatched roof
    const {block, line, panel, step, wall, col, win, hip} = k, B = "#8f6a3c";
    k.plate(LAWN, () => { [[-.37, -.18], [.37, .18]].forEach(([a, q]) => { for (let n = -2; n <= 2; n++) line([[a, q, .037], [a + n*.018, q, .33 - Math.abs(n)*.05]], n % 2 ? "#4f9d4a" : "#6cb85c", .012); }); });
    step(.1, .4, () => { [-.15, .13].forEach(q => k.spread(-.27, .27, 5, a => line([[a, q, .037], [a, q, .17]], B, .024))); });
    step(.22, .55, () => { block(-.31, -.18, .62, .37, .165, .022, "#b98a56"); });
    step(.35, .7, () => { block(-.25, -.15, .5, .25, .187, .16, wall); for (let n = 0; n < 12; n++) k.line([[-.23 + n*.042, .1, .19], [-.23 + n*.042, .1, .345]], shade(wall, -.22), .006); panel(false, .1, -.04, .04, .187, .325, "#5b3d2a"); k.windows(false, .1, -.16, .16, 2, .07, .235, .07, win); k.windows(true, .25, -.025, -.025, 1, .09, .235, .07, win); });
    step(.5, .9, () => { hip(-.35, .35, -.23, .205, .335, .28, "#d6ab5e", .62); for (let n = 0; n <= 10; n++) line([[-.32 + n*.064, .2, .345], [-.2 + n*.04, -.005, .6]], "#b98a42", .006); line([[-.225, -.0125, .615], [.225, -.0125, .615]], col, .045); [[-.225, -1], [.225, 1]].forEach(([a, s]) => { line([[a, -.0125, .6], [a + s*.04, -.0125, .68]], "#8f6a3c", .016); line([[a, -.0125, .6], [a - s*.015, -.0125, .69]], "#8f6a3c", .016); }); });
    step(.65, 1, () => { k.spread(-.29, .29, 9, a => { if (Math.abs(a) > .06) line([[a, .18, .187], [a, .18, .235]], B, .01); }); line([[-.3, .18, .235], [-.06, .18, .235]], B, .012); line([[.06, .18, .235], [.3, .18, .235]], B, .012); [-.035, .035].forEach(a => line([[a, .255, .04], [a, .185, .185]], B, .014)); [.07, .11, .15].forEach((z, n) => line([[-.035, .242 - n*.02, z], [.035, .242 - n*.02, z]], B, .012)); panel(false, .102, -.045, .045, .3, .33, col); k.pennant(.33, .23, .037, .2); });
  },
  deco(k, look){   // an Art Deco block with a rounded corner, long balconies and a stepped tower
    const {block, round, panel, step, wall, trim, col, win} = k;
    k.plate("#d6d2c6");
    step(.12, .55, () => { block(-.33, -.17, .56, .31, .035, .4, wall); [.09, .215, .34].forEach(z => { k.windows(false, .14, -.27, .13, 5, .055, z, .065, win); k.windows(true, .23, -.1, -.1, 1, .07, z, .065, win); }); });
    step(.3, .65, () => { [.035, .165, .29].forEach((z, f) => { const top = [.165, .29, .415][f]; round(.2, 0, .14, z, top, wall, null); round(.2, 0, .142, z + .045, z + .105, win, null); [.25, .85, 1.450, 2.050].forEach(t => k.line([[.2 + Math.cos(t - .45)*.143, Math.sin(t - .45)*.143, z + .045], [.2 + Math.cos(t - .45)*.143, Math.sin(t - .45)*.143, z + .105]], trim, .008)); round(.2, 0, .152, top, top + .02, trim, trim); panel(false, .14, -.33, .08, top, top + .02, trim); }); });
    step(.5, .8, () => { [.17, .295].forEach(z => { block(-.29, .14, .2, .05, z - .015, .014, trim); panel(false, .19, -.29, -.09, z, z + .035, col); }); block(-.345, -.185, .5, .34, .435, .02, trim); round(.2, 0, .155, .435, .455, trim, trim); });
    step(.6, .95, () => { block(-.08, -.11, .18, .16, .455, .11, wall); k.spread(-.04, .06, 3, a => panel(false, .05, a - .01, a + .01, .47, .55, col)); block(-.05, -.085, .12, .11, .565, .06, wall); block(-.065, -.1, .15, .14, .625, .016, col); k.line([[.01, -.03, .64], [.01, -.03, .74]], "#8794a0", .014); });
    step(.75, 1, () => { block(-.06, .14, .13, .09, .13, .018, col); panel(false, .141, -.035, .045, .035, .13, "#5b3d2a"); k.pennant(.33, .2, .037, .22); });
  },
  tiled(k, look){   // layered sloping roofs over a pillared veranda (the coast of the south)
    const {block, hip, step, panel, wall, trim, col, win} = k;
    k.plate(LAWN, () => { block(-.36, -.22, .72, .44, .037, .025, look.floor || "#b5674a"); });
    step(.12, .45, () => { block(-.27, -.16, .54, .28, .062, .17, wall); panel(false, .12, -.035, .035, .062, .2, "#6b4327"); k.windows(false, .12, -.19, -.1, 2, .045, .12, .075, win); k.windows(false, .12, .1, .19, 2, .045, .12, .075, win); k.windows(true, .27, -.09, .05, 2, .05, .12, .075, win); });
    step(.3, .6, () => { k.spread(-.33, .33, look.pillars || 6, a => { k.round(a, .19, .014, .062, .215, trim, trim); }); k.spread(-.17, .07, 3, q => k.round(.33, q, .014, .062, .215, trim, trim)); });
    step(.45, .78, () => { hip(-.4, .4, -.265, .25, .215, .17, shade(col, -.06), .5); });
    step(.6, .9, () => { block(-.18, -.095, .36, .16, .3, .13, wall); k.spread(-.12, .12, 4, a => { panel(false, .065, a - .022, a + .022, .34, .405, win); k.line([[a, .065, .34], [a, .065, .405]], trim, .006); }); k.windows(true, .18, -.05, .03, 2, .035, .34, .065, win); });
    step(.72, 1, () => { if (look.gable){ k.gable(-.25, .25, -.15, .12, .43, .16, col, look.gable); k.disc(true, .25, -.015, .47, .022, win); } else hip(-.25, .25, -.15, .12, .43, .16, col, .5); k.finial(...k.at(-.12, -.015, .585), k.px(.06)); k.finial(...k.at(.12, -.015, .585), k.px(.06)); k.pennant(-.36, .25, .037, .18); });
  },
  villa(k, look){   // a colorful colonial villa: shutters, white trim, a balcony and an arched porch
    const {block, bow, hip, step, panel, wall, trim, col} = k, sh = look.shutter;
    const shut = (end, w, m, z) => { panel(end, w, m - .036, m + .036, z - .006, z + .096, trim); panel(end, w, m - .028, m, z, z + .09, sh); panel(end, w, m, m + .028, z, z + .09, shade(sh, -.18)); };
    k.plate("#e3d8bf", () => { k.tree(-.37, .18, .037, .055); k.tree(.37, .19, .037, .045, "#d2588e"); });
    step(.12, .5, () => { block(-.3, -.19, .6, .32, .037, .36, wall); [.085, .255].forEach(z => { [-.235, -.135, .135, .235].forEach(a => shut(false, .13, a, z)); [-.11, .04].forEach(q => shut(true, .3, q, z)); }); shut(false, .13, 0, .255); panel(false, .13, -.3, .3, .212, .226, trim); panel(true, .3, -.19, .13, .212, .226, trim); [-.295, .295].forEach(a => panel(false, .131, a - .012, a + .012, .037, .397, trim)); block(-.32, -.21, .64, .36, .397, .022, trim); });
    step(.45, .82, () => { if (look.flat){ block(-.3, -.19, .6, .32, .419, .01, wall); k.spread(-.28, .28, 15, a => block(a - .007, .1, .014, .014, .419, .055, trim)); block(-.31, .095, .62, .025, .474, .014, trim); k.spread(-.16, .09, 7, q => block(.28, q - .007, .014, .014, .419, .055, trim)); block(.275, -.19, .025, .31, .474, .014, trim); k.cross(-.11, .11, .03, .135, .419, .13, col, wall); } else hip(-.345, .345, -.235, .175, .419, .19, col, .55); });
    step(.35, .7, () => { block(-.1, .13, .2, .09, .037, .165, wall); bow(false, .22, 0, .125, .037, .14, trim); bow(false, .22, 0, .09, .037, .118, "#4b3422"); bow(true, .1, .175, .055, .037, .12, "#4b3422"); });
    step(.6, .92, () => { block(-.115, .12, .23, .115, .202, .016, trim); k.spread(-.1, .1, 7, a => k.line([[a, .23, .218], [a, .23, .27]], trim, .01)); k.line([[-.11, .23, .27], [.11, .23, .27]], trim, .014); k.line([[.11, .13, .27], [.11, .23, .27]], trim, .014); });
    step(.75, 1, () => k.pennant(look.flat ? -.28 : .3, look.flat ? -.1 : .23, look.flat ? .43 : .037, .24));
  },
  farmhouse(k, look){   // a Punjab farmhouse, with a water tank shaped like a football on the roof
    const {block, step, panel, wall, trim, col, win, c} = k;
    k.plate("#cfe08a", () => { for (let n = 0; n < 9; n++){ const a = -.36 + n*.09; k.line([[a, .225, .037], [a, .225, .1]], "#d9a92e", .016); } });
    step(.12, .5, () => { block(-.33, -.19, .66, .34, .037, .2, wall); k.windows(false, .15, -.25, -.14, 2, .065, .11, .08, win); k.windows(false, .15, .16, .26, 2, .065, .11, .08, win); panel(false, .15, -.06, .03, .037, .19, "#6b4327"); k.windows(true, .33, -.1, .06, 2, .07, .11, .08, win); block(-.345, -.205, .69, .37, .237, .022, trim); });
    step(.35, .7, () => { block(-.3, -.17, .38, .24, .259, .17, shade(wall, .12)); k.windows(false, .07, -.24, .01, 3, .06, .31, .08, win); k.windows(true, .08, -.06, -.06, 1, .08, .31, .08, win); block(-.315, -.185, .41, .27, .429, .02, trim); });
    step(.5, .85, () => { k.spread(.13, .31, 5, a => k.line([[a, .14, .259], [a, .14, .315]], trim, .011)); k.line([[.11, .14, .315], [.32, .14, .315]], trim, .014); block(-.09, .15, .15, .07, .205, .018, col); [-.075, .04].forEach(a => block(a, .2, .014, .014, .037, .168, trim)); panel(false, .151, -.33, .33, .222, .236, col); panel(false, .071, -.3, .08, .413, .428, col); });
    step(.6, 1, () => { [[-.16, -.08], [-.06, -.08], [-.16, .01], [-.06, .01]].forEach(([a, q]) => k.line([[a, q, .449], [a, q, .49]], "#7d858b", .012)); const p = k.at(-.11, -.035, .575), r = k.px(.12); c.fillStyle = "#ffffff"; c.beginPath(); c.arc(p[0], p[1], r, 0, Math.PI*2); c.fill();
      c.save(); c.clip(); c.fillStyle = "#23282c"; [[0, 0, .3], [-.95, -.25, .34], [.95, -.25, .34], [-.6, .85, .34], [.6, .85, .34], [0, -1, .32]].forEach(([x, y, s]) => { c.beginPath(); for (let n = 0; n < 5; n++){ const t = -Math.PI/2 + n*Math.PI*.4; c.lineTo(p[0] + r*(x + Math.cos(t)*s), p[1] + r*(y + Math.sin(t)*s)); } c.closePath(); c.fill(); });
      c.fillStyle = "rgba(0,0,0,.12)"; c.beginPath(); c.arc(p[0] + r*.75, p[1] + r*.3, r, 0, Math.PI*2); c.fill(); c.restore(); c.strokeStyle = "#5f676d"; c.lineWidth = k.px(.008); c.beginPath(); c.arc(p[0], p[1], r, 0, Math.PI*2); c.stroke(); k.pennant(.24, .02, .259, .24); });
  },
  painted(k, look){   // a mud house with white painted patterns under thatch
    const {block, hip, step, panel, line, wall, col} = k, Wh = "#fff8ea";
    k.plate("#d9b98a", () => { k.tree(.37, -.2, .037, .07); k.round(.35, .2, .03, .037, .085, "#b5653c", "#8a4a2a"); k.round(.28, .235, .022, .037, .07, "#b5653c", "#8a4a2a"); });
    step(.12, .5, () => { block(-.35, -.19, .65, .37, .037, .035, shade(wall, -.25)); block(-.31, -.16, .57, .3, .072, .24, wall);
      panel(false, .14, -.06, .02, .072, .225, look.window || "#3f6f8f"); line([[-.02, .14, .075], [-.02, .14, .225]], "#fff8ea", .006); panel(false, .14, -.31, .26, .075, .1, look.band); panel(true, .26, -.16, .14, .075, .1, look.band); });
    step(.35, .7, () => { /* the paintings */ [-.235, -.135].forEach(a => { for (let n = 0; n < 8; n++){ const t = n*Math.PI/4; line([[a, .141, .18], [a + Math.cos(t)*.034, .141, .18 + Math.sin(t)*.034]], Wh, .009); } k.disc(false, .141, a, .18, .014, look.band); });
      [.09, .14, .19].forEach(a => { line([[a, .141, .12], [a, .141, .19]], Wh, .009); line([[a - .02, .141, .205], [a, .141, .165], [a + .02, .141, .205]], Wh, .008); k.disc(false, .141, a, .222, .012, Wh); }); for (let n = 0; n < 13; n++) k.disc(false, .141, -.29 + n*.044, .112, .006, Wh);
      k.spread(-.11, .09, 4, q => { line([[.261, q - .022, .14], [.261, q, .19], [.261, q + .022, .14]], Wh, .009); k.disc(true, .261, q, .215, .01, Wh); }); });
    step(.5, .9, () => { hip(-.37, .32, -.22, .185, .312, .24, look.thatch || "#c9a05a", .45); for (let n = 0; n <= 10; n++) line([[-.345 + n*.064, .181, .32], [-.18 + n*.031, -.015, .54]], "rgba(120,80,30,.45)", .006); line([[-.365, .185, .315], [.315, .185, .315]], shade(look.thatch || "#c9a05a", -.25), .016); line([[-.18, -.0175, .553], [.13, -.0175, .553]], col, .05); });
    step(.75, 1, () => { k.pennant(-.025, -.0175, .56, .2); panel(false, .143, -.07, .03, .228, .25, col); });
  },
  terrace(k, look){   // a white stepped house with roof gardens
    const {block, step, panel, wall, trim, col, win, tree} = k;
    const rail = (q, a0, a1, z) => { panel(false, q, a0, a1, z, z + .04, "rgba(170,220,235,.7)"); k.line([[a0, q, z + .04], [a1, q, z + .04]], "#8fa5b0", .008); };
    k.plate(LAWN, () => { k.shape([[.08, .17, .039], [.37, .17, .039], [.37, .25, .039], [.08, .25, .039]], WATER); k.tree(-.37, .2, .037, .06); });
    step(.12, .5, () => { block(-.34, -.2, .68, .34, .037, .17, wall); k.windows(false, .14, -.22, .22, 3, .12, .08, .09, win); panel(false, .14, -.07, -.015, .037, .17, "#8a5a34"); k.windows(true, .34, -.08, .05, 2, .09, .08, .09, win); block(-.355, -.215, .71, .37, .207, .02, col); });
    step(.32, .68, () => { block(-.34, -.2, .46, .27, .227, .15, wall); k.windows(false, .07, -.25, .04, 3, .075, .265, .085, win); k.windows(true, .12, -.06, -.06, 1, .13, .265, .085, win); block(-.35, -.21, .48, .29, .377, .018, trim); });
    step(.5, .82, () => { block(-.34, -.2, .24, .2, .395, .13, wall); k.windows(false, 0, -.28, -.16, 2, .065, .425, .075, win); k.windows(true, -.1, -.1, -.1, 1, .1, .425, .075, win); block(-.355, -.215, .27, .23, .525, .022, col); });
    step(.65, 1, () => { rail(.06, -.09, .11, .395); rail(.14, .14, .34, .227); tree(.2, -.1, .227, .045); tree(.28, -.1, .227, .05, "#5bb04f"); tree(.28, .03, .227, .04, "#e0739c"); tree(-.02, -.1, .395, .04); block(-.3, -.14, .1, .07, .547, .012, "#2c5577"); k.pennant(.05, -.02, .395, .2); });
  }
};
