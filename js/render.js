"use strict";
/* ================= DRAWING KIT (isometric, plane units) ================= */
const D = 1.6, ROAD = .42, S = 2*D + 7, TH = .32;
const V = {ctx:null, k:40, ox:0, oy:0, lift:0};
const HUB_AT = .63;   // where the move buttons sit on the board: .5 is the middle, higher is toward the front
function P(X, Y, Z){ return [V.ox + (X - Y)*V.k, V.oy + (X + Y)*V.k/2 - ((Z||0) + V.lift)*V.k]; }
/* Tiles are raised blocks. TILE_H is their height above the road, TILE_DIP how far one sinks when a character lands. */
const TILE_H = .14, TILE_DIP = .08, TILE_REST = .025;
/* Opacity of characters waiting for their turn, and of players stranded on Lost Island (also drawn grey) */
const IDLE_ALPHA = .6, STUCK_ALPHA = .5;
function poly(pts, fill, stroke, lw){ const c = V.ctx; c.beginPath(); pts.forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); if (fill){ c.fillStyle = fill; c.fill(); } if (stroke){ c.strokeStyle = stroke; c.lineWidth = lw||1; c.lineJoin = "round"; c.stroke(); } }
/* ================= ASSET LOADER ================= */
const IMG = {};
function loadAssets(){
  Object.entries(ASSETS).forEach(([kind, slots]) => Object.entries(slots).forEach(([key, path]) => {
    if (!path) return; const im = new Image(); im.onerror = () => console.warn("Asset not found:", path); im.src = path; IMG[kind + ":" + key] = im;
  }));
}
function assetReady(kind, key){ const im = IMG[kind + ":" + key]; return im && im.complete && im.naturalWidth ? im : null; }
/* Draws an image with its bottom-center on screen point (x, y). Returns false when no image is set. */
function drawAsset(kind, key, x, y, h, c){
  const im = assetReady(kind, key); if (!im) return false;
  const w = h * im.naturalWidth / im.naturalHeight; (c || V.ctx).drawImage(im, x - w/2, y - h, w, h); return true;
}
loadAssets();

function rect3(X0, Y0, X1, Y1, z, fill, stroke, lw){ poly([P(X0,Y0,z), P(X1,Y0,z), P(X1,Y1,z), P(X0,Y1,z)], fill, stroke, lw); }
/* Lightens (amt > 0) or darkens (amt < 0) a color. Takes "#rrggbb", "#rgb" or "rgb(r,g,b)". */
function shade(hex, amt){ let r, g, b; const m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(hex);
  if (m){ r = +m[1]; g = +m[2]; b = +m[3]; } else { let c = hex.replace("#",""); if (c.length === 3) c = c.split("").map(x => x+x).join(""); const n = parseInt(c, 16); r = n>>16; g = (n>>8)&255; b = n&255; }
  const f = amt < 0 ? 0 : 255, p = Math.abs(amt); r = Math.round(r + (f-r)*p); g = Math.round(g + (f-g)*p); b = Math.round(b + (f-b)*p); return `rgb(${r},${g},${b})`; }
function box3(X, Y, w, d, h, col, z){ z = z || 0;
  poly([P(X,Y+d,z), P(X+w,Y+d,z), P(X+w,Y+d,z+h), P(X,Y+d,z+h)], shade(col, -.12));
  poly([P(X+w,Y+d,z), P(X+w,Y,z), P(X+w,Y,z+h), P(X+w,Y+d,z+h)], shade(col, -.32));
  poly([P(X,Y,z+h), P(X+w,Y,z+h), P(X+w,Y+d,z+h), P(X,Y+d,z+h)], shade(col, .14));
}
/* ---------- Construction ----------
   New buildings are put together piece by piece: each piece drops in from above and lands with a little bounce.
   b is the build progress from 0 to 1 (leave it out for a finished building). piece(b, from, to) is how far one
   piece is along, and drop() draws it lifted by how much it still has to fall. */
const DROP_HEIGHT = 1.1;   // how high (board units) a piece starts above where it lands
const piece = (b, from, to) => b == null ? 1 : Math.max(0, Math.min(1, (b - from)/(to - from)));
/* Taking a building apart runs the same pieces in reverse. While V.breaking is set (see unbuild), a piece that is
   leaving floats up BREAK_RISE, drifts a little to one side (BREAK_DRIFT, in turn per piece) and fades out. */
const BREAK_RISE = 1.5, BREAK_DRIFT = [-.5, .45, -.3, .6, -.55, .35, -.4, .5];
function drop(u, fn){
  if (u <= 0) return; if (u >= 1) return fn();
  if (V.breaking){ const g = 1 - u, n = V.breaking.n++, c = V.ctx, keep = V.lift;
    c.save(); c.globalAlpha *= Math.min(1, u*1.6); c.translate(BREAK_DRIFT[n % BREAK_DRIFT.length]*g*V.k*.6, 0);
    V.lift = (keep || 0) + g*.25 + g*g*BREAK_RISE; fn(); V.lift = keep; c.restore(); return; }
  const fall = u < .75 ? 1 - Math.pow(u/.75, 2) : -Math.sin((u - .75)/.25*Math.PI)*.06;   // falls, then a small bounce
  const keep = V.lift, a = V.ctx.globalAlpha; V.lift = (keep || 0) + fall*DROP_HEIGHT; V.ctx.globalAlpha = a*Math.min(1, u*5);
  fn(); V.lift = keep; V.ctx.globalAlpha = a;
}
/* A house on a thin base plate in the owner's color. Built as: plate, then walls, then roof. */
function house(cx, cy, s, wall, roof, b){
  const w = s, d = s*.85, h = s*.55, X = cx - w/2, Y = cy - d/2, r = h + s*.42, ov = s*.08, pl = s*.12;
  drop(piece(b, 0, .35), () => box3(X - pl, Y - pl, w + pl*2, d + pl*2, .035, roof));
  drop(piece(b, .2, .65), () => {
    box3(X, Y, w, d, h, wall);
    poly([P(X+w*.38, Y+d, 0), P(X+w*.62, Y+d, 0), P(X+w*.62, Y+d, h*.62), P(X+w*.38, Y+d, h*.62)], shade(roof, -.25));
    poly([P(X+w, Y+d*.3, h*.35), P(X+w, Y+d*.7, h*.35), P(X+w, Y+d*.7, h*.72), P(X+w, Y+d*.3, h*.72)], "#bfe3f5");
  });
  drop(piece(b, .5, 1), () => {
    poly([P(X-ov, Y-ov, h), P(X+w+ov, Y-ov, h), P(X+w+ov, Y+d/2, r), P(X-ov, Y+d/2, r)], shade(roof, -.2));
    poly([P(X+w, Y, h), P(X+w, Y+d, h), P(X+w, Y+d/2, r)], shade(wall, -.3));
    poly([P(X-ov, Y+d+ov, h), P(X+w+ov, Y+d+ov, h), P(X+w+ov, Y+d/2, r), P(X-ov, Y+d/2, r)], roof);
  });
}
/* The Hotel, the top level: a tall cream block with rows of lit windows, a roof slab and an entrance canopy
   in the owner's color, and a HOTEL sign on the roof. (cx, cy) is the middle of its footprint, s its width. */
function hotel(cx, cy, s, col, b){
  const w = s, X = cx - w/2, Y = cy - w/2, h = s*2.6, floors = 5, c = V.ctx;
  drop(piece(b, 0, .3), () => box3(X - s*.1, Y - s*.1, w + s*.2, w + s*.2, .035, col));   // base plate
  drop(piece(b, .15, .6), () => {
  box3(X, Y, w, w, h, "#f6efe2");
  for (let f = 0; f < floors; f++){ const z = h*(.12 + f*.16), wh = h*.08;
    for (let k = 0; k < 3; k++){ const a = .12 + k*.28, b = a + .2;
      poly([P(X+w, Y+w*a, z), P(X+w, Y+w*b, z), P(X+w, Y+w*b, z+wh), P(X+w, Y+w*a, z+wh)], f === 0 && k === 1 ? shade(col, -.35) : "#ffd77a");
      if (!(f === 0 && k === 1)) poly([P(X+w*a, Y+w, z), P(X+w*b, Y+w, z), P(X+w*b, Y+w, z+wh), P(X+w*a, Y+w, z+wh)], "#ffe7a8"); } }
  /* entrance canopy over the front door */
  box3(X + w*.25, Y + w, w*.5, w*.18, s*.06, col, h*.2);
  poly([P(X + w*.38, Y + w, 0), P(X + w*.62, Y + w, 0), P(X + w*.62, Y + w, h*.19), P(X + w*.38, Y + w, h*.19)], shade(col, -.35));
  });
  /* roof slab, then the sign */
  drop(piece(b, .5, .82), () => box3(X - s*.04, Y - s*.04, w + s*.08, w + s*.08, s*.1, col, h));
  drop(piece(b, .7, 1), () => {
  const top = P(cx, cy, h + s*.1), sw = Math.max(18, V.k*s*1.25), sh = Math.max(7, V.k*s*.34), sy = top[1] - sh*1.05;
  c.fillStyle = "#5b4636"; c.fillRect(top[0] - sw*.3, sy + sh, Math.max(1, V.k*.02), sh*.6); c.fillRect(top[0] + sw*.3, sy + sh, Math.max(1, V.k*.02), sh*.6);
  c.fillStyle = shade(col, -.3); c.beginPath(); if (c.roundRect) c.roundRect(top[0] - sw/2, sy, sw, sh, sh*.25); else c.rect(top[0] - sw/2, sy, sw, sh); c.fill();
  c.fillStyle = "#fff6d8"; c.font = `900 ${sh*.78}px ${FONT.body}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("HOTEL", top[0], sy + sh*.55);
  });
}
/* ---------- Airport ----------
   A round control tower: white stem, a wider glass cab with a white rim, a blue cap, an antenna with a little flag. */
function cylinder(X, Y, r, z0, z1, side, top){
  const c = V.ctx, k = V.k, rx = r*k*Math.SQRT2, ry = rx/2, b = P(X, Y, z0), t = P(X, Y, z1);
  c.fillStyle = side; c.beginPath(); c.ellipse(b[0], b[1], rx, ry, 0, 0, Math.PI); c.lineTo(t[0] - rx, t[1]); c.ellipse(t[0], t[1], rx, ry, 0, Math.PI, 0, true); c.closePath(); c.fill();
  c.fillStyle = "rgba(0,0,0,.12)"; c.beginPath(); c.ellipse(b[0], b[1], rx, ry, 0, 0, Math.PI*.5); c.lineTo(t[0], t[1] + ry); c.ellipse(t[0], t[1], rx, ry, 0, Math.PI*.5, 0, true); c.closePath(); c.fill();   // shade on the right
  if (top){ c.fillStyle = top; c.beginPath(); c.ellipse(t[0], t[1], rx, ry, 0, 0, Math.PI*2); c.fill(); }
}
function controlTower(X, Y, now){
  const c = V.ctx, k = V.k;
  cylinder(X, Y, .22, 0, .08, "#9aa6b0", "#b9c3cb");          // base
  cylinder(X, Y, .1, .08, .95, "#f4f6f8", "#e2e7eb");         // stem
  cylinder(X, Y, .25, .95, 1.02, "#e9edf0", "#ffffff");       // cab floor rim
  cylinder(X, Y, .25, 1.02, 1.24, "#2c5577", null);           // glass
  /* window mullions */
  for (let a = .15; a < Math.PI; a += .42){ const px = X + Math.cos(a)*.25*.7 - Math.sin(a)*.25*.7, py = Y + Math.cos(a)*.25*.7 + Math.sin(a)*.25*.7; const p0 = P(px, py, 1.02), p1 = P(px, py, 1.24);
    c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = Math.max(1, k*.02); c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); }
  const g = P(X, Y, 1.13); c.fillStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.ellipse(g[0] - k*.14, g[1], k*.06, k*.08, 0, 0, Math.PI*2); c.fill();   // glint
  cylinder(X, Y, .28, 1.24, 1.3, "#2f7fe0", "#4d95ea");        // roof
  const r0 = P(X, Y, 1.3), r1 = P(X, Y, 1.42); c.fillStyle = "#2f7fe0"; c.beginPath(); c.ellipse(r0[0], r0[1], k*.2*Math.SQRT2, k*.1*Math.SQRT2, 0, Math.PI, 0); c.lineTo(r1[0], r1[1]); c.closePath(); c.fill();
  /* antenna and flag */
  const a0 = P(X, Y, 1.4), a1 = P(X, Y, 1.75), wave = Math.sin(now/300)*k*.03;
  c.strokeStyle = "#5b4636"; c.lineWidth = Math.max(1.5, k*.03); c.beginPath(); c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]); c.stroke();
  c.fillStyle = "#f0832a"; c.beginPath(); c.moveTo(a1[0], a1[1]); c.quadraticCurveTo(a1[0] + k*.12, a1[1] + k*.03 + wave, a1[0] + k*.26, a1[1] + k*.06 + wave); c.lineTo(a1[0], a1[1] + k*.16); c.closePath(); c.fill();
}
/* A jet parked on the apron, nose toward the front-left. Built in board space so it sits in the same perspective as the tiles. */
function parkedJet(X, Y){
  const c = V.ctx, k = V.k, h = .2, wf = (pts, col) => poly(pts.map(([x, y, z]) => P(X + x, Y + y, z)), col);
  /* shadow */
  const sh = P(X, Y + .05, .005); c.fillStyle = "rgba(0,0,0,.16)"; c.beginPath(); c.ellipse(sh[0], sh[1], k*.55, k*.22, Math.atan2(1, -2)*0 - .46, 0, Math.PI*2); c.fill();
  /* far wing and far tailplane (behind the body) */
  wf([[-.06, .02, h], [-.62, -.16, h + .03], [-.62, -.05, h + .03], [-.06, .2, h]], "#dbe4ec");
  wf([[-.04, -.48, h + .04], [-.2, -.6, h + .06], [-.2, -.53, h + .06], [-.04, -.38, h + .04]], "#dbe4ec");
  /* far engine */
  const e1 = P(X - .3, Y + .02, h - .05); c.fillStyle = "#c9d3dc"; c.beginPath(); c.ellipse(e1[0], e1[1], k*.07, k*.05, 0, 0, Math.PI*2); c.fill();
  /* body: a fat rounded tube from tail to nose */
  const tail = P(X, Y - .55, h + .06), nose = P(X, Y + .55, h), w = k*.24;
  c.lineCap = "round"; c.strokeStyle = "#e6edf2"; c.lineWidth = w; c.beginPath(); c.moveTo(tail[0], tail[1]); c.lineTo(nose[0], nose[1]); c.stroke();
  c.strokeStyle = "#ffffff"; c.lineWidth = w*.78; c.beginPath(); c.moveTo(tail[0], tail[1] - w*.08); c.lineTo(nose[0], nose[1] - w*.08); c.stroke();
  /* blue cheat line and windows */
  const ln = (u, off) => [tail[0] + (nose[0] - tail[0])*u, tail[1] + (nose[1] - tail[1])*u + off];
  c.strokeStyle = "#2f7fe0"; c.lineWidth = Math.max(1.5, w*.13); c.lineCap = "butt"; c.beginPath(); const s0 = ln(.08, w*.18), s1 = ln(.92, w*.18); c.moveTo(s0[0], s0[1]); c.lineTo(s1[0], s1[1]); c.stroke();
  c.fillStyle = "#2c5577"; for (let n = 0; n < 8; n++){ const p = ln(.2 + n*.075, -w*.05); c.beginPath(); c.arc(p[0], p[1], Math.max(1, w*.07), 0, Math.PI*2); c.fill(); }
  const ck = ln(.95, -w*.08); c.fillStyle = "#1c3a52"; c.beginPath(); c.ellipse(ck[0], ck[1], w*.2, w*.12, -.46, 0, Math.PI*2); c.fill();   // cockpit
  /* near wing, engine and tailplane (in front of the body) */
  wf([[.06, .02, h], [.66, -.18, h - .02], [.66, -.07, h - .02], [.06, .22, h]], "#f4f7fa");
  wf([[.6, -.18, h - .02], [.66, -.18, h - .02], [.66, -.07, h - .02], [.6, -.05, h - .02]], "#2f7fe0");   // wingtip
  const e2 = P(X + .3, Y + .05, h - .07); c.fillStyle = "#d5dde4"; c.beginPath(); c.ellipse(e2[0], e2[1], k*.08, k*.06, 0, 0, Math.PI*2); c.fill();
  c.fillStyle = "#2c3a46"; c.beginPath(); c.ellipse(e2[0] - k*.05, e2[1] + k*.02, k*.035, k*.045, 0, 0, Math.PI*2); c.fill();
  wf([[.04, -.48, h + .04], [.22, -.6, h + .02], [.22, -.53, h + .02], [.04, -.38, h + .04]], "#f4f7fa");
  /* tail fin, standing up, in blue with an orange stripe */
  wf([[0, -.58, h + .1], [0, -.34, h + .1], [0, -.5, h + .44], [0, -.6, h + .44]], "#2f7fe0");
  wf([[0, -.52, h + .3], [0, -.45, h + .3], [0, -.53, h + .38], [0, -.57, h + .38]], "#f0832a");
}
function flag(X, Y, col, hgt){ const c = V.ctx, a = P(X, Y, 0), b = P(X, Y, hgt || .6);
  c.strokeStyle = "#5b4636"; c.lineWidth = Math.max(1.5, V.k*.035); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  poly([b, [b[0] + V.k*.32, b[1] + V.k*.08], [b[0], b[1] + V.k*.2]], col); }
/* ---------- Palaces ----------
   Some cities get a Palace instead of a Hotel as their top building (PALACES in config.js picks the cities, the design and
   the wall color). Domes, bands, flags and the base plate take the owner's color, like the Hotel's roof.
   Four designs: "lake" (a white palace in water with rooftop pavilions), "fort" (round towers and battlements),
   "tiers" (stacked floors of arched windows) and "domes" (one great dome and four slim towers).
   They are built in their own directions so they fit every side of the board: a runs along the board's edge, q points
   away from the back corner, z is up. Things nearer the viewer (bigger a + q) are drawn later. */
const PALACE_SIZE = 1.08, GOLD = "#f0b429";
function palace(X, Y, col, along, b, look){
  const S = PALACE_SIZE, c = V.ctx, flip = along !== "X", wall = look.wall, trim = shade(wall, .45), win = look.window || "#6b4636";
  const at = (a, q, z) => flip ? P(X + q*S, Y + a*S, z*S) : P(X + a*S, Y + q*S, z*S);
  const block = (a, q, la, lq, z, h, color) => flip ? box3(X + q*S, Y + a*S, lq*S, la*S, h*S, color, z*S) : box3(X + a*S, Y + q*S, la*S, lq*S, h*S, color, z*S);
  const round = (a, q, r, z0, z1, side, top) => flip ? cylinder(X + q*S, Y + a*S, r*S, z0*S, z1*S, side, top) : cylinder(X + a*S, Y + q*S, r*S, z0*S, z1*S, side, top);
  /* a pointed arch on the long front wall (at depth q) or on the short end wall (at a) */
  const arch = (end, wallAt, m, w, z, h, color) => { const p = (u, v) => end ? at(wallAt, m + u*w, z + v*h) : at(m + u*w, wallAt, z + v*h);
    poly([p(-.5, 0), p(.5, 0), p(.5, .58), p(.32, .82), p(0, 1), p(-.32, .82), p(-.5, .58)], color); };
  const arches = (end, wallAt, from, to, n, w, z, h) => { for (let k = 0; k < n; k++){ const m = n === 1 ? (from + to)/2 : from + (to - from)*k/(n - 1);
    arch(end, wallAt, m, w*1.4, z - h*.05, h*1.16, trim); arch(end, wallAt, m, w, z, h, win); } };
  /* an onion dome with a gold tip */
  const dome = (a, q, z, r, h, color) => { const [x, y] = at(a, q, z), rx = r*S*V.k*Math.SQRT2, ry = rx/2, hh = h*S*V.k;
    const right = () => c.bezierCurveTo(x + rx*.25, y - hh*.74, x + rx*1.32, y - hh*.5, x + rx, y);
    c.strokeStyle = GOLD; c.lineWidth = Math.max(1, V.k*.014); c.beginPath(); c.moveTo(x, y - hh*.94); c.lineTo(x, y - hh*1.3); c.stroke();
    c.fillStyle = color; c.beginPath(); c.moveTo(x - rx, y); c.bezierCurveTo(x - rx*1.32, y - hh*.5, x - rx*.25, y - hh*.74, x, y - hh); right(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI); c.closePath(); c.fill();
    c.fillStyle = "rgba(0,0,0,.17)"; c.beginPath(); c.moveTo(x, y - hh); right(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI/2); c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,.38)"; c.beginPath(); c.ellipse(x - rx*.45, y - hh*.4, rx*.13, hh*.15, .2, 0, Math.PI*2); c.fill();
    c.fillStyle = GOLD; c.beginPath(); c.arc(x, y - hh*1.08, Math.max(1, V.k*.016), 0, Math.PI*2); c.fill(); };
  /* a small rooftop pavilion: four thin pillars under a dome */
  const pavilion = (a, q, z) => { const r = .042; block(a - r, q - r, r*2, r*2, z, .012, trim);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => block(a + i*r*.75 - .007, q + j*r*.75 - .007, .014, .014, z + .012, .075, trim));
    block(a - r*1.15, q - r*1.15, r*2.3, r*2.3, z + .087, .014, trim); dome(a, q, z + .1, .04, .09, col); };
  const pennant = (a, q, z) => { const p0 = at(a, q, z), p1 = at(a, q, z + .17), k = V.k*S; c.strokeStyle = "#5b4636"; c.lineWidth = Math.max(1, k*.018);
    c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); poly([p1, [p1[0] + k*.14, p1[1] + k*.035], [p1[0], p1[1] + k*.08]], col); };
  const plate = f => drop(piece(b, 0, .3), () => { block(-.42, -.29, .84, .58, 0, .035, col); if (f) f(); });

  if (look.style === "lake"){
    plate(() => { const w = [[-.395, -.265], [.395, -.265], [.395, .265], [-.395, .265]].map(([a, q]) => at(a, q, .037)); poly(w, "#4fbfe3");
      c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = Math.max(1, V.k*.012); [[-.22, .245], [.12, .25]].forEach(([a, q]) => { const p = at(a, q, .038), p2 = at(a + .1, q, .038); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p2[0], p2[1]); c.stroke(); });
      block(-.345, -.215, .69, .43, .036, .045, shade(wall, -.1)); });
    drop(piece(b, .15, .55), () => { block(-.3, -.17, .6, .34, .08, .28, wall); arches(false, .17, -.23, .23, 5, .06, .12, .17); arches(true, .3, -.1, .1, 3, .06, .12, .17); block(-.32, -.19, .64, .38, .36, .028, trim); });
    drop(piece(b, .55, .85), () => pavilion(-.26, -.13, .388));
    drop(piece(b, .35, .7), () => { block(-.15, -.1, .3, .2, .388, .18, wall); arches(false, .1, -.09, .09, 3, .05, .41, .12); arches(true, .15, -.045, .045, 2, .05, .41, .12); block(-.17, -.12, .34, .24, .568, .024, trim); });
    drop(piece(b, .6, .92), () => { round(0, 0, .085, .592, .64, trim, trim); dome(0, 0, .64, .1, .2, col); });
    drop(piece(b, .68, 1), () => { pavilion(.26, -.13, .388); pavilion(-.26, .13, .388); pavilion(.26, .13, .388); });
    return;
  }
  if (look.style === "fort"){
    const tower = (a, q) => { round(a, q, .088, .09, .43, wall, trim); round(a, q, .096, .33, .365, col, null); round(a, q, .104, .43, .475, shade(wall, -.06), shade(wall, .2));
      for (let k = 0; k < 8; k++){ const t = k*Math.PI/4 + .2, p = [a + Math.cos(t)*.085, q + Math.sin(t)*.085]; block(p[0] - .016, p[1] - .016, .032, .032, .475, .035, wall); } };
    plate(() => block(-.385, -.255, .77, .51, .035, .055, shade(wall, -.18)));
    drop(piece(b, .15, .5), () => tower(-.31, -.18));
    drop(piece(b, .15, .55), () => { block(-.31, -.18, .62, .36, .09, .22, wall); block(-.28, -.15, .56, .3, .31, .004, shade(wall, -.2)); });
    drop(piece(b, .4, .75), () => { block(-.14, -.1, .28, .19, .31, .34, shade(wall, .12)); arches(false, .09, -.07, .07, 2, .05, .36, .11); arches(false, .09, -.08, .08, 3, .04, .51, .09); arches(true, .14, -.05, .04, 2, .04, .51, .09); block(-.16, -.12, .32, .23, .65, .028, trim); });
    drop(piece(b, .6, .95), () => { pavilion(-.11, -.005, .678); dome(.04, -.005, .678, .075, .16, col); });
    drop(piece(b, .3, .6), () => { for (let k = 0; k < 7; k++) block(-.235 + k*.075, .15, .04, .03, .31, .045, wall); for (let k = 0; k < 3; k++) block(.28, -.085 + k*.07, .03, .04, .31, .045, wall);
      arch(false, .18, 0, .17, .09, .2, trim); arch(false, .18, 0, .12, .09, .165, win); arches(false, .18, -.17, .17, 2, .035, .19, .07); });
    drop(piece(b, .45, .8), () => { tower(.31, -.18); tower(-.31, .18); });
    drop(piece(b, .55, .9), () => tower(.31, .18));
    drop(piece(b, .75, 1), () => pennant(.31, .18, .49));
    return;
  }
  if (look.style === "tiers"){
    const floors = [[.38, .165, .035, .25, 7, 3], [.285, .13, .31, .21, 5, 2], [.185, .095, .545, .18, 3, 1]];
    plate();
    floors.forEach(([A, Q, z, h, n, m], f) => {
      drop(piece(b, .12 + f*.15, .5 + f*.15), () => { block(-A, -Q, A*2, Q*2, z, h, wall); arches(false, Q, -A + .06, A - .06, n, .055, z + .045, h*.62); arches(true, A, -Q + .06, Q - .06, m, .05, z + .045, h*.62); block(-A - .015, -Q - .015, A*2 + .03, Q*2 + .03, z + h, .025, trim); });
      /* little domes on the step beside the floor above */
      const next = floors[f + 1]; if (next) drop(piece(b, .55 + f*.1, .85 + f*.1), () => { const a = (A + next[0])/2; dome(-a, 0, z + h + .025, .04, .1, col); dome(a, 0, z + h + .025, .04, .1, col); });
    });
    drop(piece(b, .72, 1), () => { dome(-.13, 0, .75, .045, .1, col); dome(.13, 0, .75, .045, .1, col); dome(0, 0, .75, .075, .17, col); });
    return;
  }
  /* "domes" */
  const minaret = (a, q) => { round(a, q, .034, .075, .62, wall, trim); round(a, q, .046, .34, .365, trim, trim); round(a, q, .05, .6, .63, trim, trim); dome(a, q, .63, .038, .1, col); };
  plate(() => block(-.39, -.26, .78, .52, .035, .04, trim));
  drop(piece(b, .4, .75), () => minaret(-.35, -.22));
  drop(piece(b, .15, .55), () => { block(-.265, -.18, .53, .36, .075, .31, wall); arches(false, .18, -.19, .19, 2, .075, .13, .17); arches(true, .265, -.1, .1, 2, .075, .13, .17); block(-.28, -.195, .56, .39, .385, .028, trim); });
  drop(piece(b, .6, 1), () => { round(0, -.01, .13, .413, .49, wall, trim); round(0, -.01, .14, .48, .5, trim, trim); dome(0, -.01, .5, .145, .29, col); });
  drop(piece(b, .35, .7), () => { block(-.095, .17, .19, .05, .075, .39, shade(wall, .15)); block(-.105, .16, .21, .07, .465, .022, trim); arch(false, .22, 0, .145, .075, .34, trim); arch(false, .22, 0, .105, .075, .28, win); });
  drop(piece(b, .48, .82), () => { minaret(.35, -.22); minaret(-.35, .22); });
  drop(piece(b, .55, .9), () => minaret(.35, .22));
}
function plot(X, Y, s){ rect3(X - s/2, Y - s/2, X + s/2, Y + s/2, .005, "#f6f2e7", "#d9d0bb", 1); }
/* b: build progress 0 to 1 while it is being constructed (see popBuilding), or left out when finished.
   With two buildings on a tile, the second starts a little after the first (k = .3 of the way in). */
function building(level, X, Y, col, along, b, look){   // look: the city's PALACES entry, so its top level is a Palace
  const slot = level === 5 && look ? "palace" : level;
  { const [sx, sy] = P(X, Y); if (drawAsset("buildings", slot, sx, sy, V.k*ASSET_HEIGHTS.buildings[slot])) return; }
  const ax = along === "X" ? [1, 0] : [0, 1], first = b == null ? null : Math.min(1, b/.7), second = b == null ? null : Math.max(0, (b - .3)/.7);
  if (level <= 1){ plot(X, Y, .34); drop(piece(b, 0, 1), () => flag(X, Y, col)); return; }
  if (level === 2){ house(X, Y, .36, "#fffaf2", col, b); return; }
  if (level === 3){ house(X - ax[0]*.2, Y - ax[1]*.2, .32, "#fffaf2", col, first); house(X + ax[0]*.2, Y + ax[1]*.2, .32, "#fffaf2", col, second); return; }
  if (level === 4){
    const tx = X - .17 - ax[0]*.22, ty = Y - .17 - ax[1]*.22;
    drop(piece(first, 0, .35), () => box3(tx - .04, ty - .04, .42, .42, .035, col));
    drop(piece(first, .2, 1), () => { box3(tx, ty, .34, .34, .62, "#f2efe8"); poly([P(tx + .34, Y - ax[1]*.22 - .1, .3), P(tx + .34, Y - ax[1]*.22 + .1, .3), P(tx + .34, Y - ax[1]*.22 + .1, .5), P(tx + .34, Y - ax[1]*.22 - .1, .5)], col); });
    house(X + ax[0]*.22, Y + ax[1]*.22, .3, "#fffaf2", col, second); return;
  }
  if (look) palace(X, Y, col, along, b, look); else hotel(X, Y, .42, col, b);
}
/* Takes a building apart, the reverse of its construction: x goes from 0 (standing) to 1 (gone).
   The roof leaves first, then the walls, then the base plate, and a puff of dust rises from the plot. */
function unbuild(level, X, Y, col, along, x, look){
  V.breaking = {n:0}; try { building(level, X, Y, col, along, Math.max(0, 1 - x), look); } finally { V.breaking = null; }
  dustPuff(X, Y, x);
}
function unresort(X, Y, s, col, x){
  V.breaking = {n:0}; try { drop(Math.max(0, 1 - x), () => resort(X, Y, s, col)); } finally { V.breaking = null; }
  dustPuff(X, Y, x);
}
function dustPuff(X, Y, x){
  if (x <= .05 || x >= 1) return; const c = V.ctx, k = V.k, a = Math.sin(x*Math.PI);
  c.save();
  for (let n = 0; n < 8; n++){ const ang = n/8*Math.PI*2 + .3, r = .14 + x*.36, p = P(X + Math.cos(ang)*r, Y + Math.sin(ang)*r, .04 + x*.16 + (n % 2)*.05);
    c.globalAlpha = .6*a; c.fillStyle = n % 3 ? "#ffffff" : "#e6dfd0"; c.beginPath(); c.arc(p[0], p[1], k*(.06 + x*.09), 0, Math.PI*2); c.fill(); }
  c.restore();
}
/* An angry cartoon dog (drawn in code) that chases a player to Lost Island after the Storm warning card:
   hackles up, ears pinned back, a frown, a snarl with fangs, and spit flying. Leans forward as it runs.
   (x, y) is the screen point under its feet, s its size in px, dir 1 runs right and -1 left, t is time in seconds. */
function drawDog(c, x, y, s, dir, t, run){
  const fur = "#b9763c", far = "#93582a", dark = "#5a3416", light = "#f1d6b4", sw = run ? t*24 : t*3;
  c.save(); c.translate(x, y);
  c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.ellipse(0, 0, s*.38, s*.08, 0, 0, Math.PI*2); c.fill();   // shadow
  c.scale(dir*s/100, s/100); c.translate(0, run ? -Math.abs(Math.sin(sw))*6 : 0);   // a 100-unit box, feet at 0
  if (run) c.rotate(.08);   // leaning into the chase
  const leg = (px, ph, col) => { c.save(); c.translate(px, -26); c.rotate(run ? Math.sin(sw + ph)*.8 : 0); c.fillStyle = col;
    c.beginPath(); if (c.roundRect) c.roundRect(-5, 0, 10, 25, 5); else c.rect(-5, 0, 10, 25); c.fill(); c.beginPath(); c.ellipse(2, 24, 7.5, 4, 0, 0, Math.PI*2); c.fill(); c.restore(); };
  /* tail, stiff and up */
  const flick = Math.sin(t*(run ? 20 : 8))*4; c.strokeStyle = fur; c.lineWidth = 8; c.lineCap = "round";
  c.beginPath(); c.moveTo(-30, -42); c.quadraticCurveTo(-40, -58 + flick*.5, -36, -74 + flick); c.stroke();
  leg(-22, Math.PI, far); leg(18, 0, far);                                                     // far legs
  c.fillStyle = fur; c.beginPath(); c.ellipse(0, -36, 35, 18, 0, 0, Math.PI*2); c.fill();      // body
  c.fillStyle = light; c.beginPath(); c.ellipse(6, -27, 22, 8, 0, 0, Math.PI*2); c.fill();     // belly
  /* hackles: a ridge of raised fur along the back */
  c.fillStyle = dark; c.beginPath(); c.moveTo(-24, -48);
  for (let k = 0; k < 6; k++){ const x0 = -24 + k*8; c.lineTo(x0 + 4, -60 - (k % 2)*3 - (run ? Math.abs(Math.sin(sw + k))*2 : 0)); c.lineTo(x0 + 8, -51); }
  c.lineTo(22, -48); c.closePath(); c.fill();
  leg(-14, 0, fur); leg(26, Math.PI, fur);                                                     // near legs
  c.fillStyle = "#2b2b2b"; c.beginPath(); c.ellipse(28, -46, 6, 11, .5, 0, Math.PI*2); c.fill();   // black spiked collar
  c.fillStyle = "#d9dde2"; [[24, -54], [28, -46], [32, -38]].forEach(([sx, sy]) => { c.beginPath(); c.moveTo(sx - 2, sy); c.lineTo(sx + 5, sy - 1); c.lineTo(sx - 1, sy + 3); c.closePath(); c.fill(); });
  /* head */
  c.fillStyle = fur; c.beginPath(); c.arc(38, -58, 17, 0, Math.PI*2); c.fill();
  c.fillStyle = dark; c.save(); c.translate(26, -66); c.rotate(-1.15 + (run ? Math.sin(sw)*.12 : 0)); c.beginPath(); c.ellipse(0, 8, 6, 13, 0, 0, Math.PI*2); c.fill(); c.restore();   // ear pinned back
  c.fillStyle = light; c.beginPath(); c.ellipse(54, -53, 13, 7.5, -.08, 0, Math.PI*2); c.fill();   // upper snout
  /* snarl: open jaw with fangs */
  const jaw = run ? 5 + Math.abs(Math.sin(sw*.5))*4 : 4;
  c.fillStyle = "#7a1c22"; c.beginPath(); c.moveTo(43, -48); c.lineTo(66, -50); c.lineTo(62, -48 + jaw); c.lineTo(46, -44 + jaw); c.closePath(); c.fill();   // mouth
  c.fillStyle = light; c.beginPath(); c.ellipse(53, -41 + jaw, 11, 4.5, -.05, 0, Math.PI*2); c.fill();   // lower jaw
  c.fillStyle = "#ffffff";
  [[47, -48], [53, -48.6], [59, -49.2]].forEach(([fx, fy], n) => { c.beginPath(); c.moveTo(fx - 2.4, fy); c.lineTo(fx + 2.4, fy - .3); c.lineTo(fx, fy + (n === 0 ? 6 : 4)); c.closePath(); c.fill(); });   // upper fangs
  [[50, -45 + jaw], [58, -46 + jaw]].forEach(([fx, fy]) => { c.beginPath(); c.moveTo(fx - 2.2, fy); c.lineTo(fx + 2.2, fy); c.lineTo(fx, fy - 4.5); c.closePath(); c.fill(); });   // lower fangs
  c.fillStyle = "#1c1c1c"; c.beginPath(); c.ellipse(66, -56, 5, 4, 0, 0, Math.PI*2); c.fill();   // nose
  c.strokeStyle = dark; c.lineWidth = 1.6; [[52, -60], [56, -61]].forEach(([wx, wy]) => { c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + 4, wy + 1.5); c.stroke(); });   // snout wrinkles
  /* angry eye: white with a small pupil, under a heavy brow slanting down to the nose */
  c.fillStyle = "#fff"; c.beginPath(); c.ellipse(43, -62, 4.4, 3.4, 0, 0, Math.PI*2); c.fill();
  c.fillStyle = "#1c1c1c"; c.beginPath(); c.arc(44.6, -61.6, 2, 0, Math.PI*2); c.fill();
  c.fillStyle = dark; c.beginPath(); c.moveTo(34, -71); c.lineTo(50, -64); c.lineTo(49, -61.5); c.lineTo(35, -66.5); c.closePath(); c.fill();   // brow
  /* spit flying from the mouth while it runs */
  if (run){ c.fillStyle = "rgba(225,245,255,.95)"; for (let k = 0; k < 3; k++){ const ph = (t*2.6 + k/3) % 1; c.globalAlpha = 1 - ph; c.beginPath(); c.arc(64 + ph*20, -44 - Math.sin(ph*Math.PI)*12 + k*3, 2.2 - ph, 0, Math.PI*2); c.fill(); } c.globalAlpha = 1; }
  c.restore();
}
/* Sweat drops flying off a character running from the dog. (x, yFeet) is under their feet on screen, h their height in px,
   dir the way they run on screen (1 right, -1 left): drops fly up and back. */
function sweatDrops(c, x, yFeet, h, now, dir){
  const hx = x, hy = yFeet - h*.92;   // around the top of the head
  c.save();
  for (let k = 0; k < 5; k++){ const ph = (now/480 + k/5) % 1, side = k % 2 ? 1 : -1;
    const dx = side*h*(.16 + ph*.14) - dir*ph*h*.12, dy = -Math.sin(ph*Math.PI)*h*.16 + ph*h*.12;
    c.globalAlpha = 1 - ph*.85; sweatDrop(c, hx + dx, hy + dy, Math.max(2.6, h*.065*(1 - ph*.35)), side*(.35 + ph*.6)); }
  c.globalAlpha = 1; sweatDrop(c, hx + h*.13*(dir > 0 ? -1 : 1), hy + h*.14, Math.max(2.4, h*.05), 0);   // a bead on the forehead
  c.restore();
}
function sweatDrop(c, x, y, r, tilt){
  c.save(); c.translate(x, y); c.rotate(tilt); c.fillStyle = "#86d6f7"; c.strokeStyle = "#2b8fc4"; c.lineWidth = Math.max(1, r*.28);
  c.beginPath(); c.moveTo(0, -r*1.9); c.quadraticCurveTo(r*1.05, -r*.4, r, r*.2); c.arc(0, r*.2, r, 0, Math.PI); c.quadraticCurveTo(-r*1.05, -r*.4, 0, -r*1.9); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.arc(-r*.35, 0, r*.3, 0, Math.PI*2); c.fill(); c.restore();
}
function pine(X, Y, s){ { const [sx, sy] = P(X, Y); if (drawAsset("props", "pine", sx, sy, V.k*ASSET_HEIGHTS.props.pine*s)) return; } const c = V.ctx; box3(X - .04*s, Y - .04*s, .08*s, .08*s, .18*s, "#7a5232");
  for (let k = 0; k < 3; k++){ const z = .14*s + k*.2*s, r = (.32 - k*.08)*s; const base = P(X, Y, z), top = P(X, Y, z + .38*s);
    c.fillStyle = shade("#2f8f4e", -k*.05); c.beginPath(); c.moveTo(base[0] - r*V.k, base[1]); c.lineTo(top[0], top[1]); c.lineTo(base[0] + r*V.k, base[1]); c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,.16)"; c.beginPath(); c.moveTo(base[0] - r*V.k, base[1]); c.lineTo(top[0], top[1]); c.lineTo(base[0] - r*V.k*.1, base[1]); c.closePath(); c.fill(); } }
function palm(X, Y, s){ { const [sx, sy] = P(X, Y); if (drawAsset("props", "palm", sx, sy, V.k*ASSET_HEIGHTS.props.palm*s)) return; } const c = V.ctx, a = P(X, Y, 0), top = P(X + .12*s, Y - .05*s, .95*s);
  c.strokeStyle = "#8a6239"; c.lineWidth = Math.max(2, V.k*.07*s); c.lineCap = "round"; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(a[0] - V.k*.05, (a[1] + top[1])/2, top[0], top[1]); c.stroke();
  c.strokeStyle = "#2f9a4a"; c.lineWidth = Math.max(2, V.k*.08*s);
  [[-.5,.15],[.5,.12],[-.35,-.22],[.38,-.25],[0,.3],[0,-.3]].forEach(([dx, dy]) => { c.beginPath(); c.moveTo(top[0], top[1]); c.quadraticCurveTo(top[0] + dx*V.k*.25*s, top[1] - V.k*.22*s, top[0] + dx*V.k*.55*s, top[1] + (dy + .1)*V.k*.4*s); c.stroke(); });
  c.fillStyle = "#6b4a2a"; c.beginPath(); c.arc(top[0], top[1] + V.k*.04, V.k*.05*s, 0, Math.PI*2); c.fill(); c.lineCap = "butt"; }
/* A beach resort: a wooden deck with a striped parasol over a round beach bar, a sun lounger and a little pool.
   The parasol and bar take the owner's color. (X, Y) is the middle of the deck, s the size. */
function resort(X, Y, s, color){
  const c = V.ctx, k = V.k, R2 = Math.SQRT2;
  box3(X - .38*s, Y - .38*s, .76*s, .76*s, .035*s, "#d9ac72");                                     // deck
  rect3(X + .06*s, Y - .34*s, X + .34*s, Y - .06*s, .036*s, "#5cc8e8", "#ffffff", Math.max(1, k*.02)); // pool
  /* sun lounger on the front corner */
  box3(X - .3*s, Y + .14*s, .3*s, .12*s, .05*s, "#ffffff", .035*s); box3(X - .3*s, Y + .14*s, .08*s, .12*s, .1*s, "#ffffff", .085*s);
  /* round beach bar */
  const r = .2*s, rx = r*k*R2, ry = r*k*R2/2, b0 = P(X, Y, .035*s), b1 = P(X, Y, .2*s);
  c.fillStyle = shade(color, -.12); c.beginPath(); c.ellipse(b0[0], b0[1], rx, ry, 0, 0, Math.PI); c.lineTo(b1[0] - rx, b1[1]); c.ellipse(b1[0], b1[1], rx, ry, 0, Math.PI, 0, true); c.closePath(); c.fill();
  c.fillStyle = "#ffffff"; c.fillRect(b0[0] - rx, b1[1] + (b0[1] - b1[1])*.45, rx*2, Math.max(1.5, k*.03*s));
  c.fillStyle = "#f6e7c8"; c.beginPath(); c.ellipse(b1[0], b1[1], rx, ry, 0, 0, Math.PI*2); c.fill();
  /* parasol pole and striped canopy with a scalloped edge */
  const H = .7*s, top = P(X, Y, H + .18*s), mid = P(X, Y, H); c.strokeStyle = "#6b4a2a"; c.lineWidth = Math.max(1.5, k*.035*s);
  c.beginPath(); c.moveTo(b1[0], b1[1]); c.lineTo(top[0], top[1]); c.stroke();
  const CR = .42*s, crx = CR*k*R2, cry = CR*k*R2/2, n = 12, edge = a => [mid[0] + Math.cos(a)*crx, mid[1] + Math.sin(a)*cry];
  const wedges = []; for (let q = 0; q < n; q++){ const a0 = q*2*Math.PI/n, a1 = (q + 1)*2*Math.PI/n; wedges.push({q, a0, a1, d:Math.sin((a0 + a1)/2)}); }
  wedges.sort((a, b) => a.d - b.d).forEach(w => { const e0 = edge(w.a0), e1 = edge(w.a1); c.fillStyle = w.q % 2 ? "#ffffff" : color;
    c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(e0[0], e0[1]); c.lineTo(e1[0], e1[1]); c.closePath(); c.fill(); });
  for (let q = 0; q < n; q++){ const a0 = q*2*Math.PI/n, a1 = (q + 1)*2*Math.PI/n; if (Math.sin((a0 + a1)/2) < -.2) continue; const e0 = edge(a0), e1 = edge(a1);
    c.fillStyle = q % 2 ? shade(color, -.15) : "#f2f2f2"; c.beginPath(); c.moveTo(e0[0], e0[1]); c.quadraticCurveTo((e0[0] + e1[0])/2, (e0[1] + e1[1])/2 + k*.09*s, e1[0], e1[1]); c.closePath(); c.fill(); }
  c.fillStyle = shade(color, -.25); c.beginPath(); c.arc(top[0], top[1], Math.max(1.5, k*.035*s), 0, Math.PI*2); c.fill();
}
function bush(X, Y, s){ const c = V.ctx, p = P(X, Y, .08*s); c.fillStyle = "#3f9b4f"; [[-.1,0,.12],[.08,.02,.1],[0,-.06,.11]].forEach(([dx, dy, r]) => { c.beginPath(); c.arc(p[0] + dx*V.k*s, p[1] + dy*V.k*s, r*V.k*s, 0, Math.PI*2); c.fill(); }); }
/* A player's money pile. One brick is about ₹50K, so it grows and shrinks with their cash.
   Bills fill six stacks evenly (up to 8 high), and a few gold and silver bars sit in front. */
function moneyPile(X, Y, cash){
  if (cash <= 0) return;
  const bricks = Math.max(1, Math.round(cash/50));
  { const [sx, sy] = P(X + .8, Y + .6); if (drawAsset("props", "money", sx, sy, V.k*ASSET_HEIGHTS.props.money*Math.min(1.6, Math.max(.35, Math.sqrt(cash/START_CASH))))) return; }
  const bars = Math.min(4, Math.floor(bricks/8)), bills = Math.min(48, bricks - bars);
  const items = [];
  for (let n = 0; n < 6; n++){ const layers = Math.floor(bills/6) + (n < bills % 6 ? 1 : 0); if (!layers) continue; const gx = n % 3, gy = Math.floor(n/3); items.push({X:X + gx*.55, Y:Y + gy*.34, layers, kind:"bill"}); }
  const BAR = [{X:X + .1, Y:Y + .78, kind:"gold"}, {X:X + .52, Y:Y + .78, kind:"silver"}, {X:X + .94, Y:Y + .78, kind:"gold"}, {X:X + .3, Y:Y + .78, z:.12, kind:"gold"}];
  for (let k = 0; k < bars; k++) items.push(BAR[k]);
  items.sort((a, b) => (a.X + a.Y) - (b.X + b.Y) || (a.z||0) - (b.z||0)).forEach(it => {
    if (it.kind === "bill"){
      for (let l = 0; l < it.layers; l++){ box3(it.X, it.Y, .5, .28, .05, l % 2 ? "#6cbf58" : "#5aad49", l*.05); }
      const z = it.layers*.05; poly([P(it.X + .2, it.Y, z), P(it.X + .3, it.Y, z), P(it.X + .3, it.Y + .28, z), P(it.X + .2, it.Y + .28, z)], "#e9e2c0");
      poly([P(it.X + .2, it.Y + .28, 0), P(it.X + .3, it.Y + .28, 0), P(it.X + .3, it.Y + .28, z), P(it.X + .2, it.Y + .28, z)], "#d8cfa6"); }
    else box3(it.X, it.Y, .36, .2, .12, it.kind === "gold" ? "#f2c230" : "#c9d1d8", it.z||0);
  });
}
/* Characters are drawn in js/chars.js. The sidebar avatar is a head-and-shoulders crop. */
function avatarCanvas(p){
  const cv = document.createElement("canvas"), dpr = Math.min(2, devicePixelRatio || 1); cv.width = 44*dpr; cv.height = 44*dpr;
  const c = cv.getContext("2d"); c.scale(dpr, dpr); c.fillStyle = shade(p.color, .72); c.fillRect(0, 0, 44, 44);
  drawTycoon(c, 21, 86, 84, p.look ?? 0, {facing:"right", t:0}); return cv;
}

/* Fonts for text drawn on the board (names, rent tags, DOUBLE, counters). They come from --display and --body in css/theme.css. */
const FONT = {display:"Bungee, sans-serif", body:"Figtree, sans-serif"};
function readThemeFonts(){ try{ const cs = getComputedStyle(document.documentElement), d = cs.getPropertyValue("--display").trim(), b = cs.getPropertyValue("--body").trim(); if (d) FONT.display = d; if (b) FONT.body = b; }catch(e){} }
readThemeFonts(); addEventListener("load", readThemeFonts); if (document.fonts) document.fonts.ready.then(readThemeFonts);
/* ================= BOARD RENDERER ================= */
function tileRect(i){
  if (i === 0) return {X0:S-D, X1:S, Y0:S-D, Y1:S, side:"c"};
  if (i === 8) return {X0:0, X1:D, Y0:S-D, Y1:S, side:"c"};
  if (i === 16) return {X0:0, X1:D, Y0:0, Y1:D, side:"c"};
  if (i === 24) return {X0:S-D, X1:S, Y0:0, Y1:D, side:"c"};
  if (i < 8){ const X1 = S-D-(i-1); return {X0:X1-1, X1, Y0:S-D, Y1:S, side:0}; }
  if (i < 16){ const Y1 = S-D-(i-9); return {X0:0, X1:D, Y0:Y1-1, Y1, side:1}; }
  if (i < 24){ const X0 = D+(i-17); return {X0, X1:X0+1, Y0:0, Y1:D, side:2}; }
  const Y0 = D+(i-25); return {X0:S-D, X1:S, Y0, Y1:Y0+1, side:3};
}
/* Sides listed here lay their tiles out the other way round: from the back (the road) to the front (the outer edge)
   you see the festival flags, the building, the name, then the rent tag. Everything placed with along() and sub()
   follows, so the tile reads front to back like the other sides read to the viewer. */
const FLIPPED_SIDES = [0, 3];
function along(r, f){ const mx = (r.X0 + r.X1)/2, my = (r.Y0 + r.Y1)/2; if (FLIPPED_SIDES.includes(r.side)) f = 1 - f;
  if (r.side === 0) return [mx, S - f*D]; if (r.side === 1) return [f*D, my]; if (r.side === 2) return [mx, f*D]; if (r.side === 3) return [S - f*D, my]; return [mx, my]; }
function sub(r, f0, f1){ const a = along(r, f0), b = along(r, f1);
  if (r.side === 0 || r.side === 2) return {X0:r.X0, X1:r.X1, Y0:Math.min(a[1], b[1]), Y1:Math.max(a[1], b[1])};
  return {X0:Math.min(a[0], b[0]), X1:Math.max(a[0], b[0]), Y0:r.Y0, Y1:r.Y1}; }
function ptext(X, Y, dir, text, size, weight, color, maxW, family){
  const c = V.ctx, F = 100, [sx, sy] = P(X, Y), k = V.k;
  const u = dir === "Y" ? [k, -k/2] : [k, k/2], v = dir === "Y" ? [k, k/2] : [-k, k/2];
  c.save(); c.translate(sx, sy); c.transform(u[0]/F, u[1]/F, v[0]/F, v[1]/F, 0, 0);
  c.font = `${weight} ${size*F}px ${family || FONT.body}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = color;
  c.fillText(text, 0, 0, maxW ? maxW*F : undefined); c.restore();
}
/* Names run along the board edge so every side reads left to right: bottom sides stand toward the center, top sides toward the outside. */
const fitSize = (txt, size) => Math.min(size, .9 / Math.max(1, txt.length * .66));
const edgeDir = side => (side === 0 || side === 2) ? "X" : "Y";

const board = (() => {
  const cv = document.getElementById("board"), ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let thought = null, headPt = null;
  const flights = [];   // money stacks flying between piles, see moneyFly below   // the thinking bubble text, and where the current player's head is this frame
  let W = 600, H = 400, state = null, disp = {}, lastSeq = -1, hover = -1, selectable = null, sel = -1, onBusyEnd = null, wasBusy = false;
  const HOP = 190;
  function resize(){
    /* The board fills the window. TOP leaves room for the toolbar; the board is centered in what is left. */
    const r = cv.parentElement.getBoundingClientRect(), TOP = 48; W = Math.max(280, r.width); H = Math.max(320, r.height);
    const availH = H - TOP; V.k = Math.min(W/(2*S + .8), availH/(S + 2.4));
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    V.ctx = ctx; V.ox = W/2; V.oy = TOP + (availH - (S + 2.4)*V.k)/2 + 1.6*V.k;
    const c = P(S*HUB_AT, S*HUB_AT); const hub = document.getElementById("hub"); hub.style.left = c[0] + "px"; hub.style.top = c[1] + "px";
  }
  function setState(s, opts){
    const first = !state || (opts && opts.reset); state = s; if (opts && opts.reset){ flights.length = 0; moneyCount = null; }
    let walkAt = performance.now();
    if (first){ lastRollId = s.rollId; diceRest(s); }
    else if (s.rollId !== lastRollId){ lastRollId = s.rollId; throwDice(s); walkAt += reduce.matches ? 0 : diceTotal(); }
    if (!first) popNewBuildings(s); else { prevLevels = levelsOf(s); lastQuakeSeq = s.bigQuake ? s.bigQuake.seq : null; lastMeteorSeq = s.meteors ? s.meteors.seq : null; meteors = null; }
    s.players.forEach(p => {
      const d = disp[p.id];
      if (!d || first){ disp[p.id] = {pos:p.pos, path:null}; return; }
      /* Bankrupt players are no longer drawn, so their walk would never finish and the board would stay busy forever */
      if (p.bankrupt){ d.pos = p.pos; d.path = null; return; }
      const lm = s.lastMove, fresh = lm && lm.seq !== lastSeq && lm.pid === p.id;
      /* Storm warning: walk to the Chance tile as usual, wait there while the card shows, then run to Lost Island with a dog behind */
      if (fresh && lm.kind === "chase" && !reduce.matches){
        const steps = (lm.from - d.pos + N) % N, walk = [d.pos]; if (steps <= 12) for (let k = 1; k <= steps; k++) walk.push((d.pos + k) % N);
        const run = [lm.from]; for (let k = 1, n = (lm.to - lm.from + N) % N; k <= n; k++) run.push((lm.from + k) % N);
        d.chase = {path:run, born:performance.now()};
        if (walk.length > 1){ d.path = walk; d.t0 = walkAt; d.hopsDone = 0; } else { d.path = null; d.pos = lm.from; }
        return;
      }
      /* Shortcut / Wrong exit: walk to the Chance tile as usual, wait there while the card shows, then walk the card's steps */
      if (fresh && lm.kind === "cardwalk" && !reduce.matches){
        const steps = (lm.from - d.pos + N) % N, walk = [d.pos]; if (steps <= 12) for (let k = 1; k <= steps; k++) walk.push((d.pos + k) % N);
        const dir = lm.steps < 0 ? -1 : 1, after = [lm.from]; for (let k = 1; k <= Math.abs(lm.steps); k++) after.push((lm.from + dir*k + N) % N);
        d.after = {path:after, born:performance.now()};
        if (walk.length > 1){ d.path = walk; d.t0 = walkAt; d.hopsDone = 0; } else { d.path = null; d.pos = lm.from; }
        return;
      }
      if (d.chase && !fresh) return;   // a chase is still playing: leave this player alone
      if (d.after && !fresh) return;   // still to walk the card's steps
      if (fresh && lm.kind === "walk" && !reduce.matches){
        const steps = (lm.to - d.pos + N) % N;
        if (steps > 0 && steps <= 12){ const path = [d.pos]; for (let k = 1; k <= steps; k++) path.push((d.pos + k) % N);
          if (p.pos !== lm.to) path.push(p.pos);
          d.path = path; d.t0 = walkAt; d.hopsDone = 0; return; }
      }
      if (d.pos !== p.pos && !d.path){ d.pos = p.pos; playLanding(p.pos, p.id); }
      else if (d.path && d.path[d.path.length-1] !== p.pos) d.path.push(p.pos);
    });
    if (s.lastMove) lastSeq = s.lastMove.seq;
  }
  /* One reusable side canvas per seat for faded characters */
  const fadeLayers = [];
  function fadeLayer(idx, w, h){ let c = fadeLayers[idx]; if (!c) c = fadeLayers[idx] = document.createElement("canvas"); if (c.width !== w || c.height !== h){ c.width = w; c.height = h; } return c; }
  /* ---------- Festivals ----------
     Two poles with pennants and a banner across the outer part of the tile. When a game begins, they rise out of
     their tiles one after another, with a burst of confetti and a FESTIVAL! label (see celebrate below). */
  const festAnim = {};
  const festLabel = {};   // a different label for a celebration, e.g. GRAND EXPO!
  const FEST_COLORS = ["#e5484d", "#f2b51c", "#25a86a", "#2f7fe0", "#d4468c", "#f0832a", "#7c5cd6"];
  const easeBack = f => { f = Math.min(1, Math.max(0, f)); const c = 1.7; return 1 + (c + 1)*Math.pow(f - 1, 3) + c*Math.pow(f - 1, 2); };
  const festRise = (i, now) => festAnim[i] == null ? 1 : easeBack((now - festAnim[i])/700);
  function festPoles(i){ const r = tileRect(i), c = along(r, .16), ax = edgeDir(r.side) === "X" ? [1, 0] : [0, 1];
    return [[c[0] - ax[0]*.42, c[1] - ax[1]*.42], [c[0] + ax[0]*.42, c[1] + ax[1]*.42]]; }
  const EXPO_BANNER = "#7c5cd6", FEST_BANNER = "#f0832a";
  function drawFestival(i, now, banner){
    const rise = festRise(i, now); if (rise <= .01) return;
    const [A, B] = festPoles(i), H = .95*rise, x = V.ctx, k = V.k;
    [A, B].forEach((p, n) => { const a = P(p[0], p[1], 0), b = P(p[0], p[1], H);
      x.strokeStyle = "#f4f6f8"; x.lineWidth = Math.max(1.5, k*.035); x.lineCap = "round"; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke();
      x.fillStyle = "#c9cfd6"; x.beginPath(); x.ellipse(a[0], a[1], k*.05, k*.025, 0, 0, Math.PI*2); x.fill();
      const wave = Math.sin(now/260 + n*1.7 + i)*k*.04; x.fillStyle = FEST_COLORS[(i + n*3) % FEST_COLORS.length];
      x.beginPath(); x.moveTo(b[0], b[1]); x.quadraticCurveTo(b[0] + k*.14, b[1] + k*.04 + wave, b[0] + k*.3, b[1] + k*.08 + wave); x.lineTo(b[0], b[1] + k*.16); x.closePath(); x.fill(); });
    if (rise < .55) return;
    /* banner: hangs between the poles with a little sag and sway */
    const sway = Math.sin(now/600 + i)*k*.015, t1 = P(A[0], A[1], H*.9), t2 = P(B[0], B[1], H*.9), b1 = P(A[0], A[1], H*.66), b2 = P(B[0], B[1], H*.66), sag = k*.07;
    const mt = [(t1[0] + t2[0])/2, (t1[1] + t2[1])/2 + sag + sway], mb = [(b1[0] + b2[0])/2, (b1[1] + b2[1])/2 + sag + sway];
    x.fillStyle = banner || FEST_BANNER; x.beginPath(); x.moveTo(t1[0], t1[1]); x.quadraticCurveTo(mt[0], mt[1], t2[0], t2[1]); x.lineTo(b2[0], b2[1]); x.quadraticCurveTo(mb[0], mb[1], b1[0], b1[1]); x.closePath(); x.fill();
    x.strokeStyle = "rgba(255,255,255,.85)"; x.lineWidth = Math.max(1, k*.025); x.beginPath();
    const qp = (p0, m, p1, f) => [(1 - f)*(1 - f)*p0[0] + 2*(1 - f)*f*m[0] + f*f*p1[0], (1 - f)*(1 - f)*p0[1] + 2*(1 - f)*f*m[1] + f*f*p1[1]];
    for (const yy of [.3, .7]){ const a0 = [t1[0] + (b1[0] - t1[0])*yy, t1[1] + (b1[1] - t1[1])*yy], a1 = [t2[0] + (b2[0] - t2[0])*yy, t2[1] + (b2[1] - t2[1])*yy], am = [mt[0] + (mb[0] - mt[0])*yy, mt[1] + (mb[1] - mt[1])*yy];
      x.moveTo(a0[0], a0[1]); x.quadraticCurveTo(am[0], am[1], a1[0], a1[1]); }
    x.stroke();
    for (let d = 1; d <= 5; d++){ const f = d/6, a = qp(t1, mt, t2, f), b = qp(b1, mb, b2, f); x.fillStyle = "#ffffff"; x.beginPath(); x.arc((a[0] + b[0])/2, (a[1] + b[1])/2, k*.025, 0, Math.PI*2); x.fill(); }
    /* bunting under the banner */
    const s1 = P(A[0], A[1], H*.5), s2 = P(B[0], B[1], H*.5), ms = [(s1[0] + s2[0])/2, (s1[1] + s2[1])/2 + sag*1.2];
    x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = 1; x.beginPath(); x.moveTo(s1[0], s1[1]); x.quadraticCurveTo(ms[0], ms[1], s2[0], s2[1]); x.stroke();
    for (let d = 1; d <= 6; d++){ const p = qp(s1, ms, s2, d/7); x.fillStyle = FEST_COLORS[(d + i) % FEST_COLORS.length]; x.beginPath(); x.moveTo(p[0] - k*.04, p[1]); x.lineTo(p[0] + k*.04, p[1]); x.lineTo(p[0], p[1] + k*.09); x.closePath(); x.fill(); }
  }
  /* confetti and the FESTIVAL! label, drawn over everything for a few seconds after a festival starts */
  function festivalBursts(now){
    const x = V.ctx, k = V.k;
    Object.keys(festAnim).forEach(key => {
      const i = +key, t = (now - festAnim[i])/1000; if (t < 0) return; if (t > 3){ delete festAnim[i]; return; }
      const r = tileRect(i), c = along(r, .3), lift = tileTop(i, now);
      for (let n = 0; n < 36; n++){
        const h1 = Math.sin(i*97 + n*13.1)*43758.5453 % 1, h2 = Math.sin(i*31 + n*7.7)*24634.6345 % 1, h3 = Math.sin(i*11 + n*3.3)*12345.678 % 1;
        const tt = Math.min(t, 2.2), X = c[0] + h1*.9*tt, Y = c[1] + h2*.9*tt, Z = Math.max(0, .9 + (1.6 + Math.abs(h3))*tt - 2.4*tt*tt);
        const p = P(X, Y, Z + lift); x.globalAlpha = Math.max(0, Math.min(1, (2.6 - t)/.6)); x.fillStyle = FEST_COLORS[n % FEST_COLORS.length];
        x.save(); x.translate(p[0], p[1]); x.rotate(now/150 + n); x.fillRect(-k*.035, -k*.018, k*.07, k*.036); x.restore();
      }
      if (t < 1.9){ const p = P(c[0], c[1], lift + 1.25 + t*.35), fs = Math.max(11, k*.32)*(t < .2 ? .6 + 2*t : 1);
        x.globalAlpha = t < .2 ? t/.2 : t > 1.3 ? Math.max(0, 1 - (t - 1.3)/.6) : 1;
        x.font = `400 ${fs}px ${FONT.display}`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
        x.lineWidth = Math.max(2, fs*.25); const label = festLabel[i] || "FESTIVAL!"; x.strokeStyle = festLabel[i] ? "#3a2470" : "#7a2f12"; x.strokeText(label, p[0], p[1]); x.fillStyle = "#ffffff"; x.fillText(label, p[0], p[1]); }
      x.globalAlpha = 1;
    });
  }
  /* Busy while anything is still playing out: walking, dice, a cash stack in the air or a building popping up.
     Buttons, popups and bots wait for it. */
  /* noMoney: ignore cash stacks still waiting (the Chance card shows first, then the money) */
  /* someone still walking (only players still in the game count) */
  const walking = () => !!state && state.players.some(p => !p.bankrupt && disp[p.id] && disp[p.id].path);
  /* a dog chase that hasn't finished. busy(true) (the Chance card waiting for the walk) ignores it, since the chase waits for the card */
  const chasing = () => !!state && state.players.some(p => !p.bankrupt && disp[p.id] && ((disp[p.id].chase && !disp[p.id].chase.done) || disp[p.id].after));
  function busy(noMoney){ const now = performance.now(); return walking() || (!noMoney && chasing()) || now < diceUntil
    || (!noMoney && flights.some(f => now < f.t0 + (f.dur || MONEY_FLY_MS))) || Object.values(buildPop).some(b => now < popEnd(b) && !(noMoney && (b.quake && !b.hit || b.meteor && !b.started)))
    || (!!meteors && (!noMoney || meteors.t0 != null)); }   // a Big earthquake or Meteor shower waiting for its card does not hold the card
  const OFFS = [[-.2,-.14],[.18,-.16],[-.14,.16],[.2,.12]];
  /* Height of a tile's top right now: tiles with someone on them rest a little lower, and dip when a character lands. */
  const pressT = {}; let occupied = new Set();
  function press(i){ pressT[i] = performance.now(); }
  function tileTop(i, now){
    let top = TILE_H - (occupied.has(i) ? TILE_REST : 0); const dt = now - (pressT[i] || -1e9);
    if (dt < 480){ const q = dt < 90 ? dt/90 : 1 - (dt - 90)/390; top -= TILE_DIP*Math.sin(q*Math.PI/2); }
    return top;
  }
  /* Draws fn with everything lifted to tile i's top */
  const onTile = (i, fn) => () => { V.lift = tileTop(i, performance.now()); fn(); V.lift = 0; };
  function stand(i, idx){ const r = tileRect(i); const a = r.side === "c" ? [(r.X0 + r.X1)/2, (r.Y0 + r.Y1)/2] : along(r, .5); const o = OFFS[idx % 4]; return [a[0] + o[0], a[1] + o[1]]; }
  /* ---------- Dog chase to Lost Island ----------
     After the Storm warning card closes, the player runs tile by tile (CHASE_HOP per tile) from the Chance tile all the way
     round to Lost Island, with a dog DOG_LAG tiles behind, barking. Only for show: the move itself (no rent, no Start money)
     was already made by the engine. The dog stops one tile short, waits DOG_STAY, then fades away (DOG_FADE). */
  const DOG_SIZE = .95;   // dog size in tile units (a character is about 1.05)
  const CHASE_HOP = 150, DOG_LAG = 1.5, DOG_STAY = 900, DOG_FADE = 450, CHASE_HOLD_MAX = 20000;
  let chaseHold = null;
  /* The barks (SOUND_FILES dog1 to dog3 in config.js), fitted to how long the run is: it opens with a single woof, then the
     long run of barks if there is room, then single woofs, swapping between the two, until the dog stops. A run from far away
     (Kolkata side) gets many, one from the last Chance near Lost Island only a couple. ms is each clip's length, woofs when
     WOOF! pops up within it. */
  const DOG_BARKS = {long:{sfx:"dog1", ms:2040, woofs:[0, 550, 1150, 1650]}, short:[{sfx:"dog2", ms:440, woofs:[0]}, {sfx:"dog3", ms:440, woofs:[0]}]}, BARK_GAP = 260;
  function planBarks(runMs){
    const plan = [], add = (b, at) => plan.push({at, sfx:b.sfx, woofs:b.woofs.map(w => at + w)});
    let t = 0, s = 0, longDone = false; add(DOG_BARKS.short[s++ % 2], t); t += DOG_BARKS.short[0].ms + BARK_GAP;
    while (true){ const left = runMs - t;
      if (!longDone && left >= DOG_BARKS.long.ms){ add(DOG_BARKS.long, t); t += DOG_BARKS.long.ms + BARK_GAP; longDone = true; }
      else if (left >= DOG_BARKS.short[0].ms){ const b = DOG_BARKS.short[s++ % 2]; add(b, t); t += b.ms + BARK_GAP; if (left > 2*DOG_BARKS.long.ms) longDone = false; }
      else break; }
    return plan;
  }
  function pathPoint(path, u, idx, now){
    const n = path.length - 1; if (n < 1 || u >= n){ const t = path[n], a = stand(t, idx); return {X:a[0], Y:a[1], z:tileTop(t, now), tile:t, k:Math.max(0, n - 1)}; }
    const k = Math.floor(Math.max(0, u)), f = Math.max(0, u) - k, a = stand(path[k], idx), b = stand(path[k + 1], idx);
    return {X:a[0] + (b[0] - a[0])*f, Y:a[1] + (b[1] - a[1])*f, z:tileTop(path[k], now) + (tileTop(path[k + 1], now) - tileTop(path[k], now))*f, tile:path[f < .5 ? k : k + 1], k};
  }
  function chasePos(d, idx, now){
    const ch = d.chase, n = ch.path.length - 1;
    if (ch.t0 == null){
      if (chaseHold && chaseHold() && now - ch.born < CHASE_HOLD_MAX){ const q = pathPoint(ch.path, 0, idx, now); return {X:q.X, Y:q.Y, z:q.z, walking:false, tile:q.tile}; }   // the card is still up
      ch.t0 = now + 350;
    }
    const u = (now - ch.t0)/CHASE_HOP;
    if (u >= n){ ch.done = true; d.pos = ch.path[n]; press(d.pos); playLanding(d.pos); return null; }
    if (u > 0 && Math.floor(u) > (ch.k || 0)){ ch.k = Math.floor(u); press(ch.path[ch.k]); }
    const q = pathPoint(ch.path, u, idx, now), a = P(...stand(ch.path[q.k], idx)), b = P(...stand(ch.path[Math.min(n, q.k + 1)], idx));
    return {X:q.X, Y:q.Y, z:q.z + (u > 0 ? Math.abs(Math.sin(u*Math.PI))*.14 : 0), walking:u > 0, tile:q.tile, chased:u > 0, dir:b[0] >= a[0] ? 1 : -1};
  }
  function drawChaseDogs(items, now){
    state.players.forEach((p, idx) => { const d = disp[p.id], ch = d && d.chase; if (!ch || ch.t0 == null || p.bankrupt) return;
      const n = ch.path.length - 1, u = (now - ch.t0)/CHASE_HOP - DOG_LAG, stop = Math.max(0, n - 1), end = ch.t0 + (stop + DOG_LAG)*CHASE_HOP;
      if (now > end + DOG_STAY + DOG_FADE){ if (ch.done) d.chase = null; return; }
      const alpha = now > end + DOG_STAY ? 1 - (now - end - DOG_STAY)/DOG_FADE : Math.min(1, (now - ch.t0 + 350)/300);
      const q = pathPoint(ch.path, Math.min(stop, Math.max(0, u)), (idx + 2) % 4, now), run = u > 0 && u < stop;
      const a = P(...stand(ch.path[q.k], 0)), b = P(...stand(ch.path[Math.min(n, q.k + 1)], 0)), dir = b[0] >= a[0] ? 1 : -1;
      /* the barks for this run, planned once: the run, plus a moment of barking at the island */
      if (!ch.barks){ ch.barks = planBarks((stop + DOG_LAG)*CHASE_HOP + 400); ch.next = 0; ch.woofs = ch.barks.flatMap(b => b.woofs); }
      const el = now - ch.t0; while (ch.next < ch.barks.length && el >= ch.barks[ch.next].at){ sfx(ch.barks[ch.next].sfx); ch.next++; }
      const lastWoof = ch.woofs.filter(w => w <= el).pop(); ch.barkAt = lastWoof == null ? null : ch.t0 + lastWoof;
      items.push({dep:q.X + q.Y + .04, f:() => { const g = P(q.X, q.Y, q.z), c = V.ctx; c.save(); c.globalAlpha = Math.max(0, alpha);
        drawDog(c, g[0], g[1], V.k*DOG_SIZE, dir, now/1000, run);
        const w = ch.barkAt == null ? 1e9 : now - ch.barkAt; if (w < 500){ const fs = Math.max(10, V.k*.24), tx = g[0] + dir*V.k*.3, ty = g[1] - V.k*.78 - w/500*V.k*.15;   // WOOF! over its head
          c.font = `400 ${fs}px ${FONT.display}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.globalAlpha = Math.max(0, alpha)*(1 - w/500);
          c.lineWidth = Math.max(3, fs*.28); c.strokeStyle = "#5a3418"; c.strokeText("WOOF!", tx, ty); c.fillStyle = "#ffffff"; c.fillText("WOOF!", tx, ty); }
        c.restore(); }}); });
  }
  function charPos(p, idx, now){
    const d = disp[p.id]; if (!d) return null;
    if (d.chase && !d.path && !d.chase.done){ const c = chasePos(d, idx, now); if (c) return c; }
    if (d.after && !d.path){
      if (chaseHold && chaseHold() && now - d.after.born < CHASE_HOLD_MAX){ const a = stand(d.pos, idx); return {X:a[0], Y:a[1], z:tileTop(d.pos, now), walking:false, tile:d.pos}; }   // the card is up
      d.path = d.after.path; d.t0 = now + 250; d.hopsDone = 0; d.after = null;
    }
    if (d.path && now < d.t0){ const a = stand(d.path[0], idx); return {X:a[0], Y:a[1], z:tileTop(d.path[0], now), walking:false, tile:d.path[0]}; }   // waiting for the dice
    if (d.path){
      const el = now - d.t0, k = Math.floor(el / HOP);
      if (k >= d.path.length - 1){ d.pos = d.path[d.path.length-1]; d.path = null; press(d.pos); playLanding(d.pos, p.id); }
      else {
        if (k > (d.hopsDone||0)){ d.hopsDone = k; sfx("hop"); press(d.path[k]); }
        const f = (el % HOP)/HOP, a = stand(d.path[k], idx), b = stand(d.path[k+1], idx);
        const lift = tileTop(d.path[k], now) + (tileTop(d.path[k+1], now) - tileTop(d.path[k], now))*f;
        return {X:a[0] + (b[0]-a[0])*f, Y:a[1] + (b[1]-a[1])*f, z:lift + Math.sin(Math.PI*f)*.25, walking:true, tile:d.path[k+1]};
      }
    }
    const a = stand(d.pos, idx); return {X:a[0], Y:a[1], z:tileTop(d.pos, now), walking:false, tile:d.pos};
  }
  const TILE_ORDER = TILES.map((t, i) => i).sort((a, b) => { const ra = tileRect(a), rb = tileRect(b); return (ra.X0 + ra.X1 + ra.Y0 + ra.Y1) - (rb.X0 + rb.X1 + rb.Y0 + rb.Y1); });
  const SPECIAL = {start:"#7fcf6a", jail:"#6cc6e8", expo:"#c9a4ec", jet:"#b9c3cc", fortune:"#f6e6c8", tax:"#efe4d4"};
  /* One tile. From the outer edge toward the road: owner band, buildings, name, price strip. */
  function drawTileTop(i, now){
    const t = TILES[i], r = tileRect(i), st = state.own[i], g = .035, view = tileOwnerView(i, now);
    const T = {X0:r.X0 + g, X1:r.X1 - g, Y0:r.Y0 + g, Y1:r.Y1 - g, side:r.side}, e = edgeDir(r.side);
    const top = tileTop(i, now), base = t.type === "city" ? GROUPS[t.g].tint : t.type === "beach" ? "#f3d79a" : SPECIAL[t.type];
    box3(T.X0, T.Y0, T.X1 - T.X0, T.Y1 - T.Y0, top, shade(base, -.18));
    V.lift = top;
    rect3(T.X0, T.Y0, T.X1, T.Y1, 0, base);
    if (t.type === "city"){
      const o = sub(T, 0, .1); rect3(o.X0, o.Y0, o.X1, o.Y1, .002, view ? view.color : shade(GROUPS[t.g].color, .25));
      const nc = along(r, .62); const small = V.k < 30;
      const nm = small ? t.code : t.name.toUpperCase();
      ptext(nc[0], nc[1], e, nm, fitSize(nm, small ? .26 : .19), 900, shade(GROUPS[t.g].color, -.55), .84);
    } else if (t.type === "beach"){
      const w = sub(T, 0, .3); rect3(w.X0, w.Y0, w.X1, w.Y1, .002, "#58b8e0");
      if (t.region && GROUPS[t.region]){ const band = sub(T, .71, .75); rect3(band.X0, band.Y0, band.X1, band.Y1, .0025, GROUPS[t.region].color); }   // which coastal stack it belongs to
      const foam = sub(T, .28, .34); rect3(foam.X0, foam.Y0, foam.X1, foam.Y1, .003, "#e8f7fd");
      for (let k = 0; k < 2; k++){ const p0 = along(r, .07 + k*.11); const ends = e === "X" ? [[p0[0] - .3, p0[1]], [p0[0] + .3, p0[1]]] : [[p0[0], p0[1] - .3], [p0[0], p0[1] + .3]];
        const p1 = P(ends[0][0], ends[0][1], .004), p2 = P(ends[1][0], ends[1][1], .004); V.ctx.strokeStyle = "rgba(255,255,255,.75)"; V.ctx.lineWidth = Math.max(1, V.k*.03); V.ctx.beginPath(); V.ctx.moveTo(p1[0], p1[1]); V.ctx.quadraticCurveTo((p1[0]+p2[0])/2, (p1[1]+p2[1])/2 - V.k*.06, p2[0], p2[1]); V.ctx.stroke(); }
      const nc = along(r, .62); const bn = V.k < 30 ? t.code : t.name.replace(" Beach", "").toUpperCase(); ptext(nc[0], nc[1], e, bn, fitSize(bn, V.k < 30 ? .26 : .19), 900, "#7a5521", .84);
    } else if (t.type === "fortune"){
      const c0 = along(r, .45), rad = .32, cols = ["#e5484d","#f2b51c","#25a86a","#2f7fe0","#d4468c","#f0832a"], rot = now/2400;
      for (let k = 0; k < 6; k++){ const pts = [P(c0[0], c0[1], .004)]; for (let q = 0; q <= 6; q++){ const an = rot + (k + q/6)*Math.PI/3; pts.push(P(c0[0] + Math.cos(an)*rad, c0[1] + Math.sin(an)*rad, .004)); } poly(pts, cols[k]); }
      const cc = P(c0[0], c0[1], .005); V.ctx.fillStyle = "#fff"; V.ctx.beginPath(); V.ctx.ellipse(cc[0], cc[1], V.k*.08, V.k*.04, 0, 0, Math.PI*2); V.ctx.fill();
      const nc = along(r, .86); ptext(nc[0], nc[1], e, "CHANCE", .15, 900, "#8a5a20", .9);
    } else if (t.type === "tax"){
      const nc = along(r, .8); ptext(nc[0], nc[1], e, "INCOME TAX", .12, 900, "#6a4a32", .9);
    } else if (t.type === "start"){
      for (let k = 0; k < 6; k++) for (let q = 0; q < 2; q++) if ((k + q) % 2 === 0) rect3(r.X0 + .15 + k*.22, r.Y0 + .15 + q*.18, r.X0 + .37 + k*.22, r.Y0 + .33 + q*.18, .003, "#ffffff");
      ptext(r.X0 + .8, r.Y0 + 1.0, "X", "START", .3, 400, "#ffffff", 1.3, FONT.display);
      ptext(r.X0 + .95, r.Y0 + 1.32, "X", "+" + money(rules(state).lapBonus), .18, 900, "#1f5c2c", 1.2);
    } else if (t.type === "jail"){
      /* Lost Island: shallow water with ripples and a sandy island. Palms and the label are drawn in cornerProps. */
      const cx = r.X0 + D/2, cy = r.Y0 + D/2, ring = (rx, ry, wob) => { const pts = []; for (let k = 0; k < 18; k++){ const a = k*Math.PI/9, w = 1 + wob*Math.sin(k*2.3); pts.push(P(cx + Math.cos(a)*rx*w, cy + Math.sin(a)*ry*w, .004)); } return pts; };
      rect3(T.X0 + .06, T.Y0 + .06, T.X1 - .06, T.Y1 - .06, .002, "#86d3ef");
      [[.25, .3], [1.3, .35], [.35, 1.3], [1.25, 1.25]].forEach(([dx, dy]) => { const p1 = P(r.X0 + dx - .14, r.Y0 + dy, .004), p2 = P(r.X0 + dx + .14, r.Y0 + dy, .004);
        V.ctx.strokeStyle = "rgba(255,255,255,.8)"; V.ctx.lineWidth = Math.max(1, V.k*.03); V.ctx.beginPath(); V.ctx.moveTo(p1[0], p1[1]); V.ctx.quadraticCurveTo((p1[0] + p2[0])/2, (p1[1] + p2[1])/2 - V.k*.05, p2[0], p2[1]); V.ctx.stroke(); });
      poly(ring(.6, .56, .06), "#bfe9f7"); poly(ring(.5, .46, .07), "#f3d79a"); poly(ring(.32, .3, .1), "#e8c47e");
    } else if (t.type === "expo"){
    } else if (t.type === "jet"){
      /* Airport apron: light concrete, a dark runway with white dashes along the front, a yellow taxi line to the plane */
      rect3(T.X0 + .05, T.Y0 + .05, T.X1 - .05, T.Y1 - .05, .002, "#c3ccd3");
      rect3(T.X0 + .12, T.Y1 - .48, T.X1 - .12, T.Y1 - .14, .003, "#5d6974");
      const ry = T.Y1 - .31; V.ctx.setLineDash([V.k*.12, V.k*.09]); V.ctx.strokeStyle = "#ffffff"; V.ctx.lineWidth = Math.max(1, V.k*.03);
      V.ctx.beginPath(); const q1 = P(T.X0 + .22, ry, .004), q2 = P(T.X1 - .22, ry, .004); V.ctx.moveTo(q1[0], q1[1]); V.ctx.lineTo(q2[0], q2[1]); V.ctx.stroke(); V.ctx.setLineDash([]);
      for (let n = 0; n < 4; n++){ const xx = T.X0 + .2 + n*.06; rect3(xx, T.Y1 - .44, xx + .03, T.Y1 - .18, .004, "#ffffff"); }   // threshold stripes
      V.ctx.strokeStyle = "#f2c230"; V.ctx.lineWidth = Math.max(1, V.k*.025); V.ctx.beginPath();
      const y1 = P(T.X0 + .6, T.Y1 - .48, .004), y2 = P(T.X0 + .6, .74, .004), y3 = P(T.X0 + .6, .45, .004); V.ctx.moveTo(y1[0], y1[1]); V.ctx.lineTo(y2[0], y2[1]); V.ctx.lineTo(y3[0], y3[1]); V.ctx.stroke();
    }
    /* price strip along the inner edge: blank until the city is bought, then the rent in the owner's color, same size on every tile */
    if (t.type === "city" || t.type === "beach"){
      const ins = sub(T, .75, 1 - g/D);   // edge to edge: the full width of the tile top, out to its road-side edge
      const pc = along(r, .87);
      if (view){ rect3(ins.X0, ins.Y0, ins.X1, ins.Y1, .004, view.color); ptext(pc[0], pc[1], e, money(view.rent).replace("₹", ""), .24, 900, "#ffffff", .8); }
      else rect3(ins.X0, ins.Y0, ins.X1, ins.Y1, .004, "#fffdf6");   // prices stay hidden until someone buys the city
    }
    /* Chance events: an epidemic tints the whole region green, a blackout darkens one city */
    if (t.type === "city"){ const rd = state.round || 1;
      if (state.epidemics && state.epidemics[t.g] >= rd){ rect3(T.X0, T.Y0, T.X1, T.Y1, .0052, "rgba(110,190,60,.45)"); const ec = along(r, .4); ptext(ec[0], ec[1], e, "EPIDEMIC", .13, 900, "#1f4d12", .9); }
      if (state.blackouts && state.blackouts[i] >= rd){ rect3(T.X0, T.Y0, T.X1, T.Y1, .0054, "rgba(10,16,30,.58)"); const bc = along(r, .4); ptext(bc[0], bc[1], e, "NO POWER", .13, 900, "#ffe27a", .9); } }
    if (state.expo === i) rect3(T.X0, T.Y0, T.X1, T.Y1, .006, null, "#f2b51c", Math.max(2, V.k*.06));
    if (selectable && selectable.has(i)) rect3(T.X0, T.Y0, T.X1, T.Y1, .008, null, "#ff6a3d", 2 + (.5 + .5*Math.sin(now/220))*3);
    if (i === hover && selectable && selectable.has(i)) rect3(T.X0, T.Y0, T.X1, T.Y1, .009, null, "#1c2a33", 2.5);
    V.lift = 0;
  }
  function cornerProps(items){
    items.push({dep:S - D/2 + S - D/2 + .2, f:onTile(0, () => { flag(S - .35, S - D + .3, "#e5484d", .9); flag(S - D + .3, S - .35, "#2f7fe0", .9); })});
    /* Lost Island: palms on the sand, then the name written straight across the screen */
    items.push({dep:D/2 + S - D/2 - .6, f:onTile(8, () => { const cx = D/2, cy = S - D/2; palm(cx - .32, cy - .3, 1.05); palm(cx + .02, cy - .4, .8); bush(cx - .38, cy + .02, .7); })});
    /* Corner names are written straight across the screen, white with a colored outline, near the front of the corner */
    const cornerLabel = (i, X, Y, text, outline) => items.push({dep:X + Y + 1.2, f:onTile(i, () => {   // drawn over the props on the same corner
      const p = P(X, Y, .05), x = V.ctx, fs = Math.max(9, V.k*.25);
      x.save(); x.font = `400 ${fs}px ${FONT.display}`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
      x.lineWidth = Math.max(2, fs*.28); x.strokeStyle = outline; x.strokeText(text, p[0], p[1]); x.fillStyle = "#ffffff"; x.fillText(text, p[0], p[1]); x.restore(); })});
    cornerLabel(8, D/2, S - D/2, "LOST ISLAND", "#1f4f63");
    cornerLabel(16, D/2, D/2, "GRAND EXPO", "#4d2c7a");
    cornerLabel(24, S - D/2, D/2, "AIRPORT", "#2c3a46");
    items.push({dep:.9 + .9, f:onTile(16, () => { const c = P(.75, .75, 0), top = P(.75, .75, 1.05), R = V.k*.52, x = V.ctx;
      x.strokeStyle = "#6b4c9a"; x.lineWidth = Math.max(2, V.k*.05); x.beginPath(); x.moveTo(c[0] - V.k*.3, c[1]); x.lineTo(top[0], top[1]); x.lineTo(c[0] + V.k*.3, c[1]); x.stroke();
      x.strokeStyle = "#f2b51c"; x.beginPath(); x.arc(top[0], top[1], R, 0, Math.PI*2); x.stroke();
      const cols = ["#e5484d","#2f7fe0","#25a86a","#f0832a","#d4468c","#7c5cd6","#f2b51c","#1f9c8c"];
      for (let k = 0; k < 8; k++){ const a = k*Math.PI/4 + performance.now()/4000; x.strokeStyle = "rgba(107,76,154,.6)"; x.lineWidth = 1; x.beginPath(); x.moveTo(top[0], top[1]); x.lineTo(top[0] + Math.cos(a)*R, top[1] + Math.sin(a)*R); x.stroke();
        x.fillStyle = cols[k]; x.beginPath(); x.roundRect(top[0] + Math.cos(a)*R - V.k*.07, top[1] + Math.sin(a)*R, V.k*.14, V.k*.12, V.k*.03); x.fill(); } })});
    /* Airport: a control tower at the back corner and a jet parked on the apron */
    items.push({dep:(S - .38) + .38 + .6, f:onTile(24, () => controlTower(S - .38, .38, performance.now()))});   // drawn after the jet: the tower stands in front of its tail
    items.push({dep:(S - D + .64) + .74 + .4, f:onTile(24, () => parkedJet(S - D + .64, .74))});
    for (let i = 0; i < N; i++){ const t = TILES[i]; if (t.type === "beach"){ const r = tileRect(i), a = along(r, .42), e = edgeDir(r.side);
      const pp = e === "X" ? [a[0] + .28, a[1]] : [a[0], a[1] + .28]; items.push({dep:pp[0] + pp[1], f:onTile(i, () => palm(pp[0], pp[1], .7))}); } }
    for (let i = 0; i < N; i++){ if (TILES[i].type !== "tax") continue; const r = tileRect(i), a = along(r, .38); items.push({dep:a[0] + a[1], f:onTile(i, () => { box3(a[0] - .18, a[1] - .14, .36, .28, .16, "#ffffff"); box3(a[0] - .16, a[1] - .12, .32, .24, .06, "#f2e9d8", .16); ptext(a[0], a[1], edgeDir(r.side), "₹", .12, 900, "#c9423a", .3); })}); }
  }
  /* Money piles, one per seat, next to that seat's corner panel: top-left, top-right, bottom-right, bottom-left */
  const PILES = [{X:-2.2, Y:S/2 - .6}, {X:S/2 - .7, Y:-2.1}, {X:S + .55, Y:S/2 - .5}, {X:S/2 - .8, Y:S + .5}];
  const SCENERY = [
    /* Trees and bushes around the outside of the board. Empty for now: the board floats clean.
       Add some back like {k:"pine", X:-.7, Y:1.2, s:.9} (k is "pine", "palm" or "bush"; s is the size). */
  ];
  function draw(now){
    if (!state){ requestAnimationFrame(draw); return; }
    runMeteors(performance.now());
    V.ctx = ctx; ctx.clearRect(0, 0, W, H);
    const shake = quakeShake(now); if (shake){ ctx.save(); ctx.translate(shake[0], shake[1]); }   // Big earthquake: the board trembles
    /* board slab */
    poly([P(0,S,0), P(S,S,0), P(S,S,-TH), P(0,S,-TH)], "#c9b99f"); poly([P(S,S,0), P(S,0,0), P(S,0,-TH), P(S,S,-TH)], "#ae9e84");
    rect3(0, 0, S, S, 0, "#a99b82");
    rect3(D, D, S-D, S-D, .001, "#9aa3ab");
    const g0 = D + ROAD, g1 = S - D - ROAD; rect3(g0, g0, g1, g1, .002, "#8fcf6b");
    for (let k = 0; k < 40; k++){ const X = g0 + .2 + ((k*37) % 97)/97*(g1 - g0 - .4), Y = g0 + .2 + ((k*61) % 89)/89*(g1 - g0 - .4); const p = P(X, Y, .003); ctx.fillStyle = "#7cc05a"; ctx.beginPath(); ctx.ellipse(p[0], p[1], V.k*.08, V.k*.04, 0, 0, Math.PI*2); ctx.fill(); }
    ctx.setLineDash([V.k*.18, V.k*.16]); ctx.strokeStyle = "#f5f5f0"; ctx.lineWidth = Math.max(1, V.k*.035);
    const m0 = D + ROAD/2, m1 = S - D - ROAD/2; ctx.beginPath(); [P(m0,m0,.003), P(m1,m0,.003), P(m1,m1,.003), P(m0,m1,.003)].forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    occupied = new Set(state.players.filter(p => !p.bankrupt && disp[p.id] && !disp[p.id].path).map(p => disp[p.id].pos));
    TILE_ORDER.forEach(i => drawTileTop(i, now));
    drawMeteorMarks(performance.now());
    /* standing things, painter sorted */
    const items = [];
    state.players.forEach((p, idx) => { const pile = PILES[idx]; if (!pile || p.bankrupt) return; const d = disp[p.id]; if (!d) return;
      const target = p.cash + cashPending(idx); d.cash = d.cash == null ? target : d.cash + (target - d.cash)*.06; if (Math.abs(target - d.cash) < 1) d.cash = target;
      items.push({dep:pile.X + pile.Y + 1, f:() => moneyPile(pile.X, pile.Y, d.cash)}); });
    SCENERY.forEach(o => items.push({dep:o.X + o.Y, f:() => o.k === "pine" ? pine(o.X, o.Y, o.s) : o.k === "palm" ? palm(o.X, o.Y, o.s) : bush(o.X, o.Y, o.s)}));
    cornerProps(items);
    (state.festivals || []).forEach(i => { const p = festPoles(i); items.push({dep:Math.min(p[0][0] + p[0][1], p[1][0] + p[1][1]) - .05, f:onTile(i, () => drawFestival(i, now))}); });
    if (state.expo != null && state.own[state.expo] && !(state.festivals || []).includes(state.expo)){ const i = state.expo, p = festPoles(i);   // the Grand Expo city flies its own flags
      items.push({dep:Math.min(p[0][0] + p[0][1], p[1][0] + p[1][1]) - .05, f:onTile(i, () => drawFestival(i, now, EXPO_BANNER))}); }
    Object.keys(state.own).forEach(k => { const i = +k, st = state.own[i]; if (!st || TILES[i].type !== "city") return; const owner = byId(state, st.o); if (!owner) return; const r = tileRect(i), a = along(r, .3);
      items.push({dep:a[0] + a[1], f:onTile(i, () => { popBuilding(i, st.l, a[0], a[1], owner.color, edgeDir(r.side));
        /* the Expo city shows by its purple flags (no 2x badge) */ })}); });
    Object.keys(state.own).forEach(k => { const i = +k, st = state.own[i]; if (!st || TILES[i].type !== "beach") return; const owner = byId(state, st.o); const r = tileRect(i), a = along(r, .42), e = edgeDir(r.side);
      const pp = e === "X" ? [a[0] - .22, a[1]] : [a[0], a[1] - .22]; items.push({dep:pp[0] + pp[1], f:onTile(i, () => popResort(i, pp[0], pp[1], owner.color))}); });
    goneBuildings(items);
    drawChaseDogs(items, now);
    /* Who the board shows as the active player. The engine moves the turn on as soon as a move is decided (rent paid,
       nothing to buy), while the dice, the walk and the cash stack are still playing. Until they finish, the player who
       rolled stays at full strength with the arrow over their head; only then does the next player light up. */
    const roller = state.roller && state.players.find(p => p.id === state.roller && !p.bankrupt);
    const cur = roller && roller !== state.players[state.turn] && busy() ? roller : state.players[state.turn];
    state.players.forEach((p, idx) => { if (p.bankrupt) return; const cp = charPos(p, idx, now); if (!cp) return;
      items.push({dep:cp.X + cp.Y + .05, f:() => { const b = P(cp.X, cp.Y, cp.z), h = V.k*1.05;
        const y0 = b[1] - (cp.walking ? Math.abs(Math.sin(now/70))*h*.04 : 0), opts = {facing:facingOn(cp.tile), t:now/1000 + idx*1.3, walking:cp.walking, ring:p.color};
        /* Only the player whose turn it is shows at full strength (and anyone running from the dog). Everyone else is drawn
           on a side layer and pasted at IDLE_ALPHA, so the whole figure fades evenly. A player stranded on Lost Island
           is greyed out (STUCK_ALPHA, no color) until they leave. */
        const dd = disp[p.id], stuck = p.jail > 0 && state.status === "playing" && !cp.walking && !(dd && dd.chase && !dd.chase.done);
        if ((p === cur || state.status === "over" || cp.chased) && !stuck) drawTycoon(V.ctx, b[0], y0, h, p.look ?? idx, opts);
        else {
          const dpr = Math.min(2, devicePixelRatio || 1), w = Math.ceil(h*1.4), ht = Math.ceil(h*1.3), lay = fadeLayer(idx, w*dpr, ht*dpr), lc = lay.getContext("2d");
          lc.setTransform(dpr, 0, 0, dpr, 0, 0); lc.clearRect(0, 0, w, ht); drawTycoon(lc, w/2, ht - h*.12, h, p.look ?? idx, opts);
          V.ctx.globalAlpha = stuck ? STUCK_ALPHA : IDLE_ALPHA; if (stuck) V.ctx.filter = "grayscale(1)";
          V.ctx.drawImage(lay, b[0] - w/2, y0 - ht + h*.12, w, ht); V.ctx.globalAlpha = 1; V.ctx.filter = "none";
        }
        if (cp.chased) sweatDrops(V.ctx, b[0], y0, h, now, cp.dir);   // running from the dog
        if (p === cur && !cp.walking) headPt = [b[0], b[1] - h*1.12];
        if (p === cur && (state.status === "playing" || state.status === "demo")){ const y = b[1] - h*1.12 - Math.abs(Math.sin(now/320))*V.k*.12, x = V.ctx, s = V.k*.14;
          x.fillStyle = p.color; x.beginPath(); x.moveTo(b[0], y + s*1.6); x.lineTo(b[0] - s, y); x.lineTo(b[0] - s*.55, y - s*.6); x.lineTo(b[0] + s*.55, y - s*.6); x.lineTo(b[0] + s, y); x.closePath(); x.fill();
          x.fillStyle = "rgba(255,255,255,.45)"; x.beginPath(); x.moveTo(b[0], y + s*1.6); x.lineTo(b[0] - s, y); x.lineTo(b[0] - s*.2, y); x.closePath(); x.fill(); } }}); });
    headPt = null; items.sort((a, b) => a.dep - b.dep).forEach(it => it.f());
    drawMeteors(performance.now());
    if (shake) ctx.restore();
    festivalBursts(now);
    drawDice(now);
    if (thought && headPt && !busy()) thinkBubble(headPt[0], headPt[1], thought, now);
    drawFlights(now); drawMoneyCount(now);
    const isBusy = busy(); if (wasBusy && !isBusy && onBusyEnd) onBusyEnd(); wasBusy = isBusy;
    requestAnimationFrame(draw);
  }
  /* A cartoon thought bubble above the current player while they decide: "Thinking about buying..." with bobbing dots */
  function thinkBubble(x, y, text, now){
    const c = V.ctx, f = Math.max(11, Math.min(17, V.k*.2)), dots = ".".repeat(1 + Math.floor(now/400) % 3);
    c.save(); c.font = `700 ${f}px ${FONT.body}`;
    const lines = text.length > 18 ? splitTwo(text) : [text], w = Math.max(...lines.map(l => c.measureText(l + "...").width)) + f*2.2, h = lines.length*f*1.25 + f*1.4;
    const cx = Math.max(w/2 + 6, Math.min(W - w/2 - 6, x + w*.18)), cy = Math.max(h/2 + 6, y - f*1.4 - h/2 + Math.sin(now/600)*2);
    c.shadowColor = "rgba(0,0,0,.25)"; c.shadowBlur = 10; c.shadowOffsetY = 3; c.fillStyle = "#ffffff";
    c.beginPath(); c.ellipse(cx, cy, w/2, h/2, 0, 0, Math.PI*2); c.fill();
    c.beginPath(); c.arc(x + f*.5, y - f*.75, f*.32, 0, Math.PI*2); c.fill();
    c.beginPath(); c.arc(x + f*.15, y - f*.15, f*.18, 0, Math.PI*2); c.fill();
    c.shadowColor = "transparent"; c.fillStyle = "#1c2a33"; c.textAlign = "center"; c.textBaseline = "middle";
    lines.forEach((l, k) => { const last = k === lines.length - 1, ly = cy + (k - (lines.length - 1)/2)*f*1.25;
      if (last){ const lw = c.measureText(l + "...").width; c.textAlign = "left"; c.fillText(l + dots, cx - lw/2, ly); c.textAlign = "center"; } else c.fillText(l, cx, ly); });
    c.restore();
  }
  function splitTwo(t){ const words = t.split(" "); let best = [t], diff = 1e9; for (let k = 1; k < words.length; k++){ const a = words.slice(0, k).join(" "), b = words.slice(k).join(" "), d = Math.abs(a.length - b.length); if (d < diff){ diff = d; best = [a, b]; } } return best; }
  /* ---------- Money flights ----------
     When someone pays for a city, a cash stack fades in at their pile, slides to the middle of the board and fades out there.
     When they pay another player (a buyout), it slides from the payer's pile through the middle to the other player's pile.
     MONEY_FLY_MS is the whole trip. */
  const MONEY_FLY_MS = 1800;
  const pileCenter = idx => { const p = PILES[idx]; return p ? [p.X + .8, p.Y + .5] : [S/2, S/2]; };
  /* Payments play one at a time, in order. Each waits for the walk, the dice and any Chance card in the middle. */
  const FLIGHT_GAP = 250;
  function cashPending(idx){ const now = performance.now(); let a = 0;
    flights.forEach(f => { const end = f.t0 + (f.dur || MONEY_FLY_MS); if (f.from === idx && !f.started) a += f.amt; if (f.to === idx && (!f.started || now < end)) a -= f.amt; }); return a; }
  let moneyHold = () => false;
  function drawFlights(now){
    for (let k = flights.length - 1; k >= 0; k--){ const f = flights[k]; if (f.started && now >= f.t0 + (f.dur || MONEY_FLY_MS)) flights.splice(k, 1); }
    const f = flights[0]; if (!f) return;
    if (!f.started){
      if (walking() || now < diceUntil || moneyHold()){ f.t0 = now + FLIGHT_GAP; return; }
      if (now < f.t0) return;
      f.started = true; f.t0 = now; moneyCount = {amt:f.amt, t0:now, dur:f.dur || MONEY_FLY_MS, f};
    }
    const t = (now - f.t0)/(f.dur || MONEY_FLY_MS); if (t < 0 || t >= 1) return;
    {
      const mid = [S/2, S/2]   /* the center of the board */, a = f.from == null ? mid : pileCenter(f.from), b = f.to == null ? mid : pileCenter(f.to);
      const ease = u => u < .5 ? 2*u*u : 1 - Math.pow(-2*u + 2, 2)/2;
      let X, Y, z, alpha;
      if (f.from == null){ // from the bank: appears in the middle, slides to the player's pile
        const u = ease(Math.min(1, Math.max(0, (t - .15)/.85))); X = a[0] + (b[0] - a[0])*u; Y = a[1] + (b[1] - a[1])*u; z = .3 + Math.sin(Math.PI*u)*.9;
        alpha = t < .15 ? t/.15 : t > .85 ? Math.max(0, 1 - (t - .85)/.15) : 1;
      } else if (f.to == null){   // to the bank: in, slide to the middle, hold, fade out
        const u = ease(Math.min(1, t/.55)); X = a[0] + (mid[0] - a[0])*u; Y = a[1] + (mid[1] - a[1])*u; z = .3 + Math.sin(Math.PI*u)*.9 + (t > .55 ? (t - .55)*.8 : 0);
        alpha = t < .12 ? t/.12 : t > .7 ? Math.max(0, 1 - (t - .7)/.3) : 1;
      } else {             // to a player: payer to the middle, then on to the other pile
        const leg = t < .5 ? 0 : 1, u = ease(leg ? (t - .5)/.5 : t/.5), p0 = leg ? mid : a, p1 = leg ? b : mid;
        X = p0[0] + (p1[0] - p0[0])*u; Y = p0[1] + (p1[1] - p0[1])*u; z = .3 + Math.sin(Math.PI*u)*.8;
        alpha = t < .12 ? t/.12 : t > .85 ? Math.max(0, 1 - (t - .85)/.15) : 1;
      }
      const c = V.ctx; c.save(); c.globalAlpha = alpha;
      for (let l = 0; l < 5; l++) box3(X - .4, Y - .22, .8, .44, .07, l % 2 ? "#6cbf58" : "#5aad49", z + l*.07);
      const top = z + .35; poly([P(X - .08, Y - .22, top), P(X + .08, Y - .22, top), P(X + .08, Y + .22, top), P(X - .08, Y + .22, top)], "#e9e2c0");
      c.restore();
    }
  }
  /* ================= DICE =================
     Two dice drawn as real 3D cubes on the grass. When someone rolls, they are thrown from that player's corner,
     tumble and bounce across the board and land in the middle showing the roll. The character starts walking once
     they land (DICE_MS). Faces: 1 top, 6 bottom, 2 and 5, 3 and 4 opposite, like a real die. */
  const DICE_MS = 1150, DIE = .3;                       // throw time, and half the die size in board units
  const DICE_HOLD = 750, DICE_FADE = 250;               // how long the dice stay after landing, then fade away before the walk
  const DICE_TOTAL = DICE_MS + DICE_HOLD + DICE_FADE;
  /* Doubles: the dice stay longer (DOUBLE_HOLD) while the DOUBLE word zooms in beside them and vanishes in a cloud puff (DOUBLE_FX_MS) */
  const DOUBLE_HOLD = 1500, DOUBLE_FX_MS = 1350;
  let diceHold = DICE_HOLD, doubleFx = null;
  const diceTotal = () => DICE_MS + diceHold + DICE_FADE;
  const DICE_REST = [[S*.515 - .55, S*.515 + .55], [S*.515 + .55, S*.515 - .55]];   // where the two dice settle, just above the buttons
  let lastRollId = null, diceUntil = 0;
  const dice = [{}, {}];
  const FACES = [   // normal, two edge directions, value
    {n:[0, 0, 1], u:[1, 0, 0], v:[0, 1, 0], val:1}, {n:[0, 0, -1], u:[1, 0, 0], v:[0, 1, 0], val:6},
    {n:[1, 0, 0], u:[0, 1, 0], v:[0, 0, 1], val:2}, {n:[-1, 0, 0], u:[0, 1, 0], v:[0, 0, 1], val:5},
    {n:[0, 1, 0], u:[1, 0, 0], v:[0, 0, 1], val:3}, {n:[0, -1, 0], u:[1, 0, 0], v:[0, 0, 1], val:4}];
  const PIP_AT = {1:[[0, 0]], 2:[[-.5, -.5], [.5, .5]], 3:[[-.5, -.5], [0, 0], [.5, .5]], 4:[[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]],
    5:[[-.5, -.5], [.5, -.5], [0, 0], [-.5, .5], [.5, .5]], 6:[[-.5, -.55], [.5, -.55], [-.5, 0], [.5, 0], [-.5, .55], [.5, .55]]};
  const mul = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0]*B[0][j] + r[1]*B[1][j] + r[2]*B[2][j]));
  const app3 = (M, v) => [M[0][0]*v[0] + M[0][1]*v[1] + M[0][2]*v[2], M[1][0]*v[0] + M[1][1]*v[1] + M[1][2]*v[2], M[2][0]*v[0] + M[2][1]*v[1] + M[2][2]*v[2]];
  function rot(ax, a){ const [x, y, z] = ax, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    return [[t*x*x + c, t*x*y - s*z, t*x*z + s*y], [t*x*y + s*z, t*y*y + c, t*y*z - s*x], [t*x*z - s*y, t*y*z + s*x, t*z*z + c]]; }
  /* Turns the die so face "val" points up, then spins it around the vertical by yaw */
  function faceUp(val, yaw){
    const R = {1:rot([1, 0, 0], 0), 6:rot([1, 0, 0], Math.PI), 2:rot([0, 1, 0], -Math.PI/2), 5:rot([0, 1, 0], Math.PI/2), 3:rot([1, 0, 0], Math.PI/2), 4:rot([1, 0, 0], -Math.PI/2)}[val];
    return mul(rot([0, 0, 1], yaw), R);
  }
  /* A little seeded random, so every player sees the same throw */
  const rand = seed => () => { seed = (seed*16807) % 2147483647; return seed / 2147483647; };
  /* Between rolls the board stays clear: no dice until someone rolls */
  function diceRest(){ dice[0] = {}; dice[1] = {}; counter = null; }
  function throwDice(s){
    const seat = Math.max(0, s.players.findIndex(p => p.id === s.roller)), pile = PILES[seat] || PILES[2], now = performance.now();
    moneyCount = null;   // a new roll clears the last amount
    const dd = s.dice || [0, 0], isDbl = dd[0] === dd[1] && dd[0] > 0;
    diceHold = isDbl && !reduce.matches ? DOUBLE_HOLD : DICE_HOLD; doubleFx = isDbl ? {at:now + (reduce.matches ? 0 : DICE_MS)} : null;
    (s.dice || [3, 4]).forEach((v, i) => {
      const r = rand(1013 + i*577 + (s.rollId || 0)*131);
      const ax = [r() - .5, r() - .5, r() - .5], L = Math.hypot(...ax) || 1;
      const X1 = DICE_REST[i][0] + (r() - .5)*.5, Y1 = DICE_REST[i][1] + (r() - .5)*.5;
      dice[i] = {X0:pile.X + .8 + (i ? .5 : -.5)*.6, Y0:pile.Y + .5 + (i ? -.5 : .5)*.6, X1, Y1, Rf:faceUp(v, r()*1.4 - .7), axis:ax.map(a => a/L), spin:(5 + r()*3)*Math.PI, t0:now + i*60};
    });
    diceUntil = now + (reduce.matches ? 0 : diceTotal() + 40); if (!reduce.matches) diceSettled = false;
    /* the total shows over the dice when they land, and on the tile the player is heading to, until they get there */
    const lm = s.lastMove, target = lm && lm.pid === s.roller && lm.kind === "walk" ? lm.to : null;
    counter = {sum:(s.dice || [0, 0])[0] + (s.dice || [0, 0])[1], at:now + (reduce.matches ? 0 : DICE_MS), walkAt:now + (reduce.matches ? 0 : diceTotal()), pid:s.roller, tile:target};
  }
  let diceSettled = true, counter = null;
  function drawDice(now){
    if (!state || state.status === "lobby") return;
    let landed = true;
    dice.forEach(d => {
      if (d.Rf == null) return;
      const u = reduce.matches ? 1 : Math.max(0, Math.min(1, (now - d.t0)/DICE_MS)); if (u < 1) landed = false;
      const gone = now - (d.t0 + DICE_MS + diceHold); if (gone >= DICE_FADE) return;   // faded away
      V.ctx.save(); V.ctx.globalAlpha = gone > 0 ? 1 - gone/DICE_FADE : 1;
      const e = 1 - Math.pow(1 - u, 3);                                     // fast out, slow settle
      const X = d.X0 + (d.X1 - d.X0)*e, Y = d.Y0 + (d.Y1 - d.Y0)*e;
      const z = 1.6*Math.pow(1 - u, 1.6)*Math.abs(Math.cos(3*Math.PI*u));  // bounces that die down
      const M = mul(d.Rf, rot(d.axis, d.spin*Math.pow(1 - u, 2)));        // tumbling, ending on the rolled face
      const c = V.ctx;
      /* soft shadow on the grass */
      const sh = P(X, Y, 0); c.fillStyle = `rgba(0,0,0,${.22*(1 - Math.min(1, z/1.6))})`; c.beginPath(); c.ellipse(sh[0], sh[1], V.k*DIE*1.5, V.k*DIE*.75, 0, 0, Math.PI*2); c.fill();
      /* the faces that look toward the camera, lit from the top left */
      FACES.forEach(F => {
        const n = app3(M, F.n); if (n[0] + n[1] + n[2] <= .02) return;
        const u3 = app3(M, F.u), v3 = app3(M, F.v), at = (a, b, out) => { const w = [0, 1, 2].map(j => (n[j]*out + u3[j]*a + v3[j]*b)*DIE); return P(X + w[0], Y + w[1], z + DIE + w[2]); };
        const lit = .72 + .28*Math.max(0, (n[2]*.85 - n[0]*.35 + n[1]*.15));
        const g = Math.round(255*lit), b = Math.round(250*lit);
        poly([at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)], `rgb(${g},${g},${b})`, "rgba(40,50,60,.55)", Math.max(1, V.k*.02));
        PIP_AT[F.val].forEach(([pa, pb]) => { const pts = []; for (let k = 0; k < 12; k++){ const t = k*Math.PI/6; pts.push(at(pa*1.1 + Math.cos(t)*.17, pb*1.1 + Math.sin(t)*.17, 1.002)); } poly(pts, F.val === 1 ? "#e5484d" : "#1c2a33"); });
      });
      V.ctx.restore();
    });
    drawCounter(now); drawDouble(now);
    if (landed && !diceSettled){ diceSettled = true; sfx(doubleFx ? "double" : "hop"); }
  }
  /* DOUBLE: big red word that zooms in to the left of the dice, holds, then bursts into a white cloud and is gone */
  function drawDouble(now){
    const F = doubleFx; if (!F || now < F.at) return; const el = now - F.at; if (el > DOUBLE_FX_MS){ doubleFx = null; return; }
    const c = V.ctx, mid = (DICE_REST[0][0] + DICE_REST[1][0])/2, [dx, dy] = P(mid, mid, .5), fs = Math.max(22, V.k*.62);
    c.font = `400 ${fs}px ${FONT.display}`; const half = c.measureText("DOUBLE").width/2 + 10;
    const x = Math.max(half, dx - fs*2.7), y = dy;   // left of the dice, but never off the left edge on a narrow screen
    const IN = 260, PUFF = 950;   // zoom-in time, and when the cloud starts
    const zin = Math.min(1, el/IN), sc = 2.4 - 1.4*(1 - Math.pow(1 - zin, 3));
    const alpha = el < IN ? zin : el < PUFF + 150 ? 1 : Math.max(0, 1 - (el - PUFF - 150)/250);
    if (el > PUFF){ const u = Math.min(1, (el - PUFF)/(DOUBLE_FX_MS - PUFF));   // the cloud: soft white puffs that swell and fade
      c.save(); c.globalAlpha = (1 - u)*.95; c.fillStyle = "#ffffff";
      [[-1.9, .05, .55], [-1.1, -.28, .7], [-.2, -.34, .78], [.8, -.25, .7], [1.7, .02, .58], [-1.2, .3, .6], [.1, .36, .66], [1.1, .3, .6]].forEach(([ox, oy, r]) => {
        c.beginPath(); c.arc(x + ox*fs*(1 + u*.35), y + oy*fs*(1 + u*.6), r*fs*(.55 + u*.65), 0, Math.PI*2); c.fill(); });
      c.restore(); }
    c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(sc, sc);
    c.font = `400 ${fs}px ${FONT.display}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    c.lineWidth = Math.max(4, fs*.26); c.strokeStyle = "#ffffff"; c.strokeText("DOUBLE", 0, 0);
    c.fillStyle = "#e4245a"; c.fillText("DOUBLE", 0, 0); c.restore();
  }
  /* The roll total: a white box over the dice, and a round badge on the tile the player is walking to.
     Both appear when the dice land and go away when the player arrives. */
  function drawCounter(now){
    const C = counter; if (!C || now < C.at) return;
    const d = disp[C.pid], walking = d && d.path;
    if (now > C.walkAt + 120 && !walking){ counter = null; return; }
    const pop = Math.min(1, (now - C.at)/220), sc = pop < 1 ? .6 + .4*(1 + 2.2*Math.pow(pop - 1, 3) + 1.2*Math.pow(pop - 1, 2)) : 1;
    const c = V.ctx, mid = (DICE_REST[0][0] + DICE_REST[1][0])/2, [x, y] = P(mid, mid, 1.55), f = Math.max(16, V.k*.36), w = f*1.6, h = f*1.4;
    c.save(); c.translate(x, y); c.scale(sc, sc);
    c.shadowColor = "rgba(0,0,0,.3)"; c.shadowBlur = 8; c.shadowOffsetY = 3; c.fillStyle = "#ffffff";
    c.beginPath(); c.roundRect(-w/2, -h/2, w, h, f*.3); c.fill(); c.shadowColor = "transparent";
    c.lineWidth = Math.max(2, f*.1); c.strokeStyle = "#1c2a33"; c.stroke();
    c.fillStyle = "#1c2a33"; c.font = `400 ${f}px ${FONT.display}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(C.sum), 0, f*.06);
    c.restore();
    if (C.tile == null) return;
    /* outline the destination tile and float a badge over it */
    const r = tileRect(C.tile), z = tileTop(C.tile, now) + .005; const keep = V.lift; V.lift = 0;
    poly([P(r.X0, r.Y0, z), P(r.X1, r.Y0, z), P(r.X1, r.Y1, z), P(r.X0, r.Y1, z)], null, "#ffffff", Math.max(2, V.k*.06));
    const a = r.side === "c" ? [(r.X0 + r.X1)/2, (r.Y0 + r.Y1)/2] : along(r, .55), [bx, by] = P(a[0], a[1], z + .7 + Math.sin(now/260)*.05), br = Math.max(10, V.k*.2);
    V.lift = keep;
    c.save(); c.fillStyle = "#ffffff"; c.strokeStyle = "#c9423a"; c.lineWidth = Math.max(2, br*.16);
    c.beginPath(); c.arc(bx, by, br*sc, 0, Math.PI*2); c.fill(); c.stroke();
    c.fillStyle = "#1c2a33"; c.font = `900 ${br*1.05*sc}px ${FONT.body}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(C.sum), bx, by + 1);
    c.restore();
  }
  /* The amount paid: big white digits over the middle of the board that count up while the cash slides in,
     then stay for MONEY_HOLD_MS after the stack has gone. */
  const MONEY_HOLD_MS = 2600;
  let moneyCount = null;
  function drawMoneyCount(now){
    const M = moneyCount; if (!M || now < M.t0) return;
    const el = now - M.t0, end = M.dur + MONEY_HOLD_MS; if (el > end + 400){ moneyCount = null; return; }
    const u = Math.min(1, el/(M.dur*.6)), shown = Math.round(M.amt*(1 - Math.pow(1 - u, 3)));
    const c = V.ctx, [x, y] = P(S/2, S/2, 2.1), fs = Math.max(20, Math.min(40, V.k*.5));
    c.save(); c.globalAlpha = el > end ? 1 - (el - end)/400 : Math.min(1, el/150);
    c.font = `400 ${fs}px ${FONT.display}`; c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = Math.max(4, fs*.2); c.lineJoin = "round"; c.strokeStyle = "rgba(20,32,40,.55)"; c.strokeText(moneyFull(shown), x, y);
    c.fillStyle = "#ffffff"; c.fillText(moneyFull(shown), x, y); c.restore();
  }
  /* New buildings pop up on their tile (a quick grow with a little overshoot) a moment after they are bought */
  /* When a tile's building changes (bought, upgraded, bought out, gifted, knocked down, wiped out, sold), the old one
     comes apart over BREAK_MS (unbuild) and then the new one is constructed over BUILD_POP_MS, BUILD_POP_DELAY after the move. */
  const BUILD_POP_DELAY = 1500, BUILD_POP_MS = 1300, RESORT_POP_MS = 450, BREAK_MS = 750;
  let prevLevels = {}; const buildPop = {};
  const levelsOf = s => Object.fromEntries(Object.entries(s.own).filter(([i, st]) => st).map(([i, st]) => { const o = byId(s, st.o); return [i, {l:st.l, o:st.o, color:o ? o.color : "#9aa6b0", rent:rentOf(s, +i)}]; }));
  /* What the tile's owner band and rent strip show. While the old building is still standing or coming apart they keep
     the old owner's color and rent; they switch the moment it is gone, as the new one starts to go up. null: unowned. */
  function tileOwnerView(i, now){
    const P0 = buildPop[i];
    if (P0 && P0.from && now < P0.t + P0.brk) return {color:P0.from.color, rent:P0.from.rent};
    const st = state.own[i], o = st && byId(state, st.o); return o ? {color:o.color, rent:rentOf(state, i)} : null;
  }
  const popEnd = P0 => P0.t + P0.brk + (P0.to ? (TILES[P0.i].type === "beach" ? RESORT_POP_MS : BUILD_POP_MS) : 0);
  function popNewBuildings(s){
    const now = performance.now(), lv = levelsOf(s), quake = s.bigQuake && s.bigQuake.seq !== lastQuakeSeq ? s.bigQuake : null;
    if (s.bigQuake) lastQuakeSeq = s.bigQuake.seq;
    const struck = newMeteors(s, now);
    if (!reduce.matches) new Set([...Object.keys(lv), ...Object.keys(prevLevels)]).forEach(k => { const i = +k, ty = TILES[i].type; if (ty !== "city" && ty !== "beach") return;
      const was = prevLevels[k], is = lv[k]; if (!was && !is) return; if (was && is && was.l === is.l && was.o === is.o) return;
      buildPop[i] = {i, t:now + BUILD_POP_DELAY, from:was || null, to:is || null, brk:was ? BREAK_MS : 0};
      if (quake && quake.tile === i){ buildPop[i].quake = true; buildPop[i].brk = BIG_QUAKE_BREAK_MS; }
      if (struck.has(i)){ buildPop[i].meteor = true; buildPop[i].brk = METEOR_BREAK_MS; } });
    prevLevels = lv;
  }
  function breakSound(P0){ if (!P0.bsound){ P0.bsound = true; sfx("unbuild"); } }
  /* A newly bought beach resort pops up; one that changes hands or is sold comes apart first */
  function popResort(i, X, Y, color){
    const P0 = buildPop[i], now = performance.now();
    if (!P0 || !P0.to) return resort(X, Y, .8, color);
    if (now < P0.t){ if (P0.from) resort(X, Y, .8, P0.from.color); return; }
    if (now < P0.t + P0.brk){ breakSound(P0); return unresort(X, Y, .8, P0.from.color, (now - P0.t)/P0.brk); }
    const u = (now - P0.t - P0.brk)/RESORT_POP_MS; if (u >= 1){ delete buildPop[i]; return resort(X, Y, .8, color); }
    const s = 1 + 2.7*Math.pow(u - 1, 3) + 1.7*Math.pow(u - 1, 2), [bx, by] = P(X, Y, 0), c = V.ctx;
    c.save(); c.translate(bx, by); c.scale(s, s); c.translate(-bx, -by); resort(X, Y, .8, color); c.restore();
  }
  function popBuilding(i, l, X, Y, color, e){
    const P0 = buildPop[i], now = performance.now(), look = PALACES[TILES[i].code];
    if (!P0 || !P0.to) return building(l, X, Y, color, e, null, look);
    if (now < P0.t){ if (P0.from) building(P0.from.l, X, Y, P0.from.color, e, null, look); return; }   // the old one stands until it is time
    if (now < P0.t + P0.brk){ breakSound(P0); return unbuild(P0.from.l, X, Y, P0.from.color, e, (now - P0.t)/P0.brk, look); }
    const u = (now - P0.t - P0.brk)/BUILD_POP_MS; if (u >= 1){ delete buildPop[i]; return building(l, X, Y, color, e, null, look); }
    if (!P0.sound){ P0.sound = true; sfx("build"); }
    building(l, X, Y, color, e, u, look);   // constructed piece by piece
  }
  /* A building whose tile is no longer owned (wiped out, sold, owner bankrupt) still has to come apart */
  /* ---------- Big earthquake ----------
     The Chance card wipes out a random property. Once the card closes, the board shakes for QUAKE_SHAKE_MS
     (strongest at the start, up to QUAKE_SHAKE tile units), the building comes apart over BIG_QUAKE_BREAK_MS and an
     EARTHQUAKE! label rises over the tile. */
  const QUAKE_SHAKE_MS = 1300, QUAKE_SHAKE = .09, BIG_QUAKE_BREAK_MS = 1300;
  let lastQuakeSeq = null, shakeFrom = -1e9, shakeMs = QUAKE_SHAKE_MS, shakeSize = QUAKE_SHAKE;
  function startShake(now, ms, size){ shakeFrom = now; shakeMs = ms; shakeSize = size; }
  function quakeShake(now){ const t = (now - shakeFrom)/shakeMs; if (t < 0 || t >= 1 || reduce.matches) return null;
    const a = V.k*shakeSize*(1 - t); return [Math.sin(now*.11)*a + Math.sin(now*.37)*a*.4, Math.cos(now*.13)*a*.5]; }
  function quakeLabel(X, Y, x){ if (x <= 0 || x >= 1) return; const c = V.ctx, p = P(X, Y, 1.1 + x*.5), fs = Math.max(13, V.k*.34)*(x < .15 ? .6 + x/.15*.4 : 1);
    c.save(); c.globalAlpha = x > .75 ? (1 - x)/.25 : 1; c.font = `400 ${fs}px ${FONT.display}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    c.lineWidth = Math.max(4, fs*.28); c.strokeStyle = "#5a1d12"; c.strokeText("EARTHQUAKE!", p[0], p[1]); c.fillStyle = "#ffd23f"; c.fillText("EARTHQUAKE!", p[0], p[1]); c.restore(); }
  /* ---------- Meteor shower ----------
     The Chance card drops METEORS.count properties by one level (s.meteors.tiles). Once the card closes the sky goes dark
     with stars and small shooting stars (METEOR_INTRO_MS), METEOR SHOWER! shows, then a burning meteor falls on each tile,
     one every METEOR_GAP_MS, each taking METEOR_FALL_MS. Every hit has a flash, a ring, flying rubble, a short shake, a
     burn mark that fades over METEOR_MARK_MS and a label (-1 LEVEL or WIPED OUT). As it lands, the old building comes
     apart and the lower one goes up. Then the sky clears. */
  const METEOR_INTRO_MS = 1000, METEOR_GAP_MS = 650, METEOR_FALL_MS = 800, METEOR_BREAK_MS = 600, METEOR_MARK_MS = 2600, METEOR_FADE_MS = 500;
  const METEOR_NIGHT = .7, METEOR_SHAKE = .05;   // how dark the sky gets (0 to 1), and how hard each hit shakes the board
  let lastMeteorSeq = null, meteors = null;
  /* A new shower in this state: remember it and return the tiles it hits */
  function newMeteors(s, now){
    if (!s.meteors || s.meteors.seq === lastMeteorSeq) return new Set();
    lastMeteorSeq = s.meteors.seq; if (reduce.matches) return new Set();
    meteors = {tiles:s.meteors.tiles.map(t => ({i:t.i, gone:t.gone})), t0:null};
    return new Set(meteors.tiles.map(t => t.i));
  }
  /* Waits for the card, then sets when each meteor lands (its building waits for that moment) and plays the sounds */
  function runMeteors(now){
    /* the turn line and buttons step aside so they don't cover the meteors */
    document.getElementById("hub").classList.toggle("under-meteors", !!meteors && meteors.t0 != null && now < meteors.end - METEOR_MARK_MS/3);
    const m = meteors; if (!m) return; const pop = t => buildPop[t.i] && buildPop[t.i].meteor ? buildPop[t.i] : null;
    if (m.t0 == null){
      if ((chaseHold && chaseHold()) || walking() || now < diceUntil){ m.tiles.forEach(t => { const b = pop(t); if (b) b.t = now + 500; }); return; }
      m.t0 = now; sfx("meteors");
      m.tiles.forEach((t, k) => { t.at = now + METEOR_INTRO_MS + k*METEOR_GAP_MS + METEOR_FALL_MS; const b = pop(t); if (b){ b.t = t.at; b.started = true; } });
      m.end = m.tiles[m.tiles.length - 1].at + METEOR_MARK_MS;
    }
    m.tiles.forEach(t => {
      if (!t.fell && now >= t.at - METEOR_FALL_MS){ t.fell = true; if (now < t.at) sfx("meteor"); }
      if (!t.hit && now >= t.at){ t.hit = true; startShake(now, 420, METEOR_SHAKE); if (now < t.at + 300) sfx("boom"); }
    });
    if (now >= m.end) meteors = null;
  }
  /* Where a meteor lands: the foot of the building, as a screen point */
  function meteorSpot(i){ const a = along(tileRect(i), TILES[i].type === "beach" ? .42 : .3), keep = V.lift; V.lift = 0; const p = P(a[0], a[1], TILE_H + .02); V.lift = keep; return p; }
  /* On the tiles, under the buildings: a warning glow while the meteor falls, then the burn mark */
  function drawMeteorMarks(now){
    if (!meteors || meteors.t0 == null) return; const c = V.ctx;
    meteors.tiles.forEach(t => { const [x, y] = meteorSpot(t.i), u = (now - t.at + METEOR_FALL_MS)/METEOR_FALL_MS, v = (now - t.at)/METEOR_MARK_MS;
      if (u <= 0 || v >= 1) return; c.save(); c.translate(x, y); c.scale(1, .5);
      const r = V.k*(u < 1 ? .25 + .35*u : .62), g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      if (u < 1){ g.addColorStop(0, `rgba(255,120,40,${.75*u})`); g.addColorStop(1, "rgba(255,90,30,0)"); }
      else { const a = v < .5 ? 1 : 2 - 2*v; g.addColorStop(0, `rgba(35,20,14,${.85*a})`); g.addColorStop(.55, `rgba(60,32,20,${.6*a})`); g.addColorStop(1, "rgba(60,32,20,0)"); }
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, Math.PI*2); c.fill(); c.restore(); });
  }
  /* A burning rock at (x, y) falling down-left: (dx, dy) points back up its trail, len is the trail's length, r the rock's size */
  function drawMeteor(x, y, dx, dy, len, r, now, seed){
    const c = V.ctx, nx = -dy, ny = dx, flick = 1 + Math.sin(now*.045 + seed)*.08;
    const flame = (w, l, from, to) => { const tx = x + dx*l*flick, ty = y + dy*l*flick, g = c.createLinearGradient(x, y, tx, ty); g.addColorStop(0, from); g.addColorStop(1, to);
      c.fillStyle = g; c.beginPath(); c.moveTo(x + nx*w, y + ny*w); c.quadraticCurveTo(x + dx*l*.35 + nx*w*.8, y + dy*l*.35 + ny*w*.8, tx, ty);
      c.quadraticCurveTo(x + dx*l*.35 - nx*w*.8, y + dy*l*.35 - ny*w*.8, x - nx*w, y - ny*w); c.arc(x, y, w, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true); c.closePath(); c.fill(); };
    c.save(); c.globalCompositeOperation = "lighter";
    const glow = c.createRadialGradient(x, y, 0, x, y, r*3.600); glow.addColorStop(0, "rgba(255,150,60,.6)"); glow.addColorStop(1, "rgba(255,110,40,0)"); c.fillStyle = glow; c.beginPath(); c.arc(x, y, r*3.600, 0, Math.PI*2); c.fill();
    c.globalCompositeOperation = "source-over";
    flame(r*1.500, len, "rgba(240,80,40,.95)", "rgba(240,80,40,0)"); flame(r*1.150, len*.72, "rgba(255,170,60,.95)", "rgba(255,170,60,0)"); flame(r*.8, len*.45, "rgba(255,245,190,.95)", "rgba(255,240,170,0)");
    /* sparks shed along the trail */
    for (let k = 0; k < 9; k++){ const q = ((now*.0016 + k*.37 + seed) % 1), side = Math.sin(k*5.100 + seed)*r*(.6 + q*1.600); c.globalAlpha = 1 - q; c.fillStyle = k % 2 ? "#ffd23f" : "#ff8a3d"; c.beginPath(); c.arc(x + dx*len*q*.9 + nx*side, y + dy*len*q*.9 + ny*side, r*.16*(1 - q*.5), 0, Math.PI*2); c.fill(); }
    c.globalAlpha = 1;
    /* the rock, tumbling */
    c.translate(x, y); c.rotate(now*.006 + seed); c.fillStyle = "#6b4228"; c.strokeStyle = "#ffb347"; c.lineWidth = Math.max(1, r*.12); c.beginPath();
    for (let k = 0; k < 9; k++){ const a = k/9*Math.PI*2, rr = r*(.86 + .14*Math.sin(k*2.700 + seed)); c.lineTo(Math.cos(a)*rr, Math.sin(a)*rr); } c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#452817"; [[-.35, -.2, .24], [.32, .18, .19], [-.05, .48, .14], [.25, -.45, .13]].forEach(([a, b, q]) => { c.beginPath(); c.arc(a*r, b*r, q*r, 0, Math.PI*2); c.fill(); });
    c.restore();
  }
  function drawMeteorHit(t, x, y, now){
    const c = V.ctx, ms = now - t.at, k = V.k; if (ms < 0) return; c.save();
    /* two rings along the ground */
    [0, 130].forEach(late => { const q = (ms - late)/620; if (q <= 0 || q >= 1) return; const e = 1 - Math.pow(1 - q, 3); c.globalAlpha = 1 - q; c.strokeStyle = late ? "#ffb347" : "#fff3b0"; c.lineWidth = k*.1*(1 - q) + 1; c.beginPath(); c.ellipse(x, y, k*1.500*e, k*.75*e, 0, 0, Math.PI*2); c.stroke(); });
    /* the flash */
    if (ms < 380){ const q = ms/380, r = k*(.6 + q*1.100), g = c.createRadialGradient(x, y - k*.2, 0, x, y - k*.2, r); c.globalAlpha = 1 - q; g.addColorStop(0, "#ffffff"); g.addColorStop(.35, "rgba(255,225,120,.95)"); g.addColorStop(.7, "rgba(255,120,40,.55)"); g.addColorStop(1, "rgba(255,90,30,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y - k*.2, r, 0, Math.PI*2); c.fill(); }
    /* rubble and embers thrown up, then falling back */
    const r = rand(4111 + t.i*379), q = ms/900;
    for (let n = 0; n < 16; n++){ const a = r()*Math.PI*2, far = k*(.5 + r()*1.100), up = k*(.7 + r()*1.300), size = k*(.03 + r()*.05), ember = n % 3 === 0; if (q >= 1) continue;
      c.globalAlpha = q > .7 ? (1 - q)/.3 : 1; c.fillStyle = ember ? "#ffb347" : n % 2 ? "#6b4228" : "#8d7c6c"; c.beginPath(); c.arc(x + Math.cos(a)*far*q, y + Math.sin(a)*far*q*.5 - up*4*q*(1 - q), size*(ember ? .7 : 1), 0, Math.PI*2); c.fill(); }
    /* smoke */
    const sm = ms/1300; if (sm < 1) for (let n = 0; n < 5; n++){ c.globalAlpha = .34*(1 - sm); c.fillStyle = n % 2 ? "#6e6460" : "#a39a92"; c.beginPath(); c.arc(x + (n - 2)*k*.16*(1 + sm), y - k*(.1 + sm*(.7 + (n % 3)*.25)), k*(.14 + sm*.2), 0, Math.PI*2); c.fill(); }
    c.restore();
  }
  function meteorText(txt, x, y, size, alpha, fill){ const c = V.ctx; c.save(); c.globalAlpha = alpha; c.font = `400 ${size}px ${FONT.display}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    c.lineWidth = Math.max(4, size*.26); c.strokeStyle = "#5a1d12"; c.strokeText(txt, x, y); c.fillStyle = fill; c.fillText(txt, x, y); c.restore(); }
  /* Over the whole board: the dark sky, stars, small shooting stars, the meteors, their hits and the labels */
  function drawMeteors(now){
    const m = meteors; if (!m || m.t0 == null) return;
    const c = V.ctx, age = now - m.t0, lastHit = m.tiles[m.tiles.length - 1].at, dark = Math.max(0, Math.min(1, age/METEOR_FADE_MS, 1 - (now - lastHit - 500)/METEOR_FADE_MS));
    const dx = .5, dy = -.866;   // meteors come from the upper right
    c.save();
    if (dark > 0){ c.fillStyle = `rgba(12,14,58,${METEOR_NIGHT*dark})`; c.fillRect(-40, -40, W + 80, H + 80);
      const r = rand(9173);
      for (let n = 0; n < 70; n++){ const x = r()*W, y = r()*H*.55, s = .7 + r()*1.500; if (overBoard(x, y)) continue; c.globalAlpha = dark*(.35 + .65*Math.abs(Math.sin(now*.003 + n*1.700))); c.fillStyle = "#fff6cf"; c.beginPath(); c.arc(x, y, s, 0, Math.PI*2); c.fill(); }
      /* small shooting stars in the background, burning up high in the sky */
      for (let n = 0; n < 12; n++){ const born = 200 + n*340, q = (age - born)/650, sx = W*(.12 + r()*.95), sy = -20 + r()*H*.22, go = H*(.14 + r()*.16), len = V.k*(.7 + r()*.7); if (q <= 0 || q >= 1) continue;
        const x = sx - dx*go*q, y = sy - dy*go*q, g = c.createLinearGradient(x, y, x + dx*len, y + dy*len); g.addColorStop(0, "#fff3b0"); g.addColorStop(1, "rgba(255,170,90,0)");
        c.globalAlpha = dark*Math.sin(Math.PI*q); c.strokeStyle = g; c.lineWidth = Math.max(1.500, V.k*.045); c.lineCap = "round"; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx*len, y + dy*len); c.stroke(); } }
    c.globalAlpha = 1; c.restore();
    m.tiles.forEach(t => { const [x, y] = meteorSpot(t.i); drawMeteorHit(t, x, y, now); });
    m.tiles.forEach((t, n) => { const u = (now - t.at + METEOR_FALL_MS)/METEOR_FALL_MS; if (u < 0 || u >= 1) return;
      const [x, y] = meteorSpot(t.i), r = V.k*.3, from = Math.max(y + r*4, H*.5)/-dy, left = from*(1 - Math.pow(u, 1.500));   // always starts above the screen, and speeds up
      drawMeteor(x + dx*left, y + dy*left, dx, dy, V.k*2.600, r*(.8 + .2*u), now, n*1.900); });
    /* labels last, so nothing covers them */
    m.tiles.forEach(t => { const q = (now - t.at - 120)/1700; if (q <= 0 || q >= 1) return; const [x, y] = meteorSpot(t.i), size = Math.max(12, V.k*.27)*Math.min(1, .5 + q*5);
      const txt = t.gone ? "WIPED OUT" : "-1 LEVEL"; c.font = `400 ${size}px ${FONT.display}`; const half = c.measureText(txt).width/2 + 8;
      meteorText(txt, Math.max(half, Math.min(W - half, x)), y - V.k*(1 + q*.6), size, q > .75 ? (1 - q)/.25 : 1, t.gone ? "#ff9a7a" : "#ffd23f"); });
    const show = METEOR_INTRO_MS + 900; if (age < show){ const size = Math.min(W*.085, V.k*1.050)*Math.min(1, .6 + age/500), [x, y] = P(S/2, S/2, .6);
      meteorText("METEOR SHOWER!", x, y, size, Math.min(1, age/200, (show - age)/300), "#ffd23f"); }
  }
  function goneBuildings(items){
    const now = performance.now();
    Object.values(buildPop).forEach(P0 => { const i = P0.i; if (P0.to || !P0.from || state.own[i]) return;
      if (P0.quake && !P0.hit){ if (chaseHold && chaseHold()) P0.t = Math.max(P0.t, now + 500);   // the card first
        else if (now >= P0.t){ P0.hit = true; startShake(now, QUAKE_SHAKE_MS, QUAKE_SHAKE); sfx("crash"); } }
      if (now >= P0.t + P0.brk){ delete buildPop[i]; return; }
      const r = tileRect(i), e = edgeDir(r.side), beach = TILES[i].type === "beach", a = along(r, beach ? .42 : .3), pp = !beach ? a : e === "X" ? [a[0] - .22, a[1]] : [a[0], a[1] - .22];
      items.push({dep:pp[0] + pp[1], f:onTile(i, () => {
        if (now < P0.t) return beach ? resort(pp[0], pp[1], .8, P0.from.color) : building(P0.from.l, pp[0], pp[1], P0.from.color, e, null, PALACES[TILES[i].code]);
        breakSound(P0); const x = (now - P0.t)/P0.brk;
        beach ? unresort(pp[0], pp[1], .8, P0.from.color, x) : unbuild(P0.from.l, pp[0], pp[1], P0.from.color, e, x, PALACES[TILES[i].code]);
        if (P0.quake) quakeLabel(pp[0], pp[1], x); })}); });
  }
  /* true for a screen point on the board itself, or close above it where the buildings stand */
  function overBoard(x, y){ return [0, 1].some(up => { const a = (x - V.ox)/V.k, b = (y - V.oy + up*V.k)*2/V.k, X = (a + b)/2, Y = (b - a)/2; return X > -.3 && X < S + .3 && Y > -.3 && Y < S + .3; }); }
  function hit(mx, my){
    const a = (mx - V.ox)/V.k, b = (my - V.oy + TILE_H*V.k)*2/V.k, X = (a + b)/2, Y = (b - a)/2;
    for (let i = 0; i < N; i++){ const r = tileRect(i); if (X >= r.X0 && X <= r.X1 && Y >= r.Y0 && Y <= r.Y1) return i; }
    return -1;
  }
  let clickCb = null;
  cv.addEventListener("pointermove", e => { const r = cv.getBoundingClientRect(); V.ctx = ctx; hover = hit(e.clientX - r.left, e.clientY - r.top); cv.style.cursor = hover >= 0 && selectable && selectable.has(hover) ? "pointer" : "default"; });
  cv.addEventListener("pointerleave", () => { hover = -1; });
  cv.addEventListener("click", e => { const r = cv.getBoundingClientRect(); const i = hit(e.clientX - r.left, e.clientY - r.top); if (i >= 0 && clickCb) clickCb(i); });
  addEventListener("resize", resize);
  return { start(){ resize(); requestAnimationFrame(draw); }, setState, busy, resize,
    setSelectable(set){ selectable = set; },
    /* Pops the festival flags up on these tiles, one after another */
    celebrate(tiles, label){ const t0 = performance.now() + 450; (tiles || []).forEach((i, n) => { festAnim[i] = t0 + n*350; if (label) festLabel[i] = label; else delete festLabel[i]; }); if ((tiles || []).length) setTimeout(() => sfx("festival"), 450); },
    /* Screen point (CSS px) just above tile i, for labels such as the sell tags */
    screenOf(i){ const r = tileRect(i), a = r.side === "c" ? [(r.X0 + r.X1)/2, (r.Y0 + r.Y1)/2] : along(r, .45); const keep = V.lift; V.lift = 0; const p = P(a[0], a[1], TILE_H + (i % 2 ? 1.3 : .5)); V.lift = keep; return p; },   /* neighbours alternate heights so labels do not overlap */
    setSel(i){ sel = i; },
    /* Text for the thinking bubble over the current player, or null to hide it */
    think(t){ thought = t || null; },
    /* Fly a cash stack from seat "from" to seat "to" (null = the bank, in the middle of the board) */
    moneyFly(from, to, amt, dur){ if (from < 0 && to < 0) return; flights.push({from:from < 0 ? null : from, to:to < 0 ? null : to, amt, t0:performance.now() + 320, dur}); },
    /* Money still on its way for seat idx: + what it hasn't paid out yet, - what it hasn't received yet */
    cashPending,
    holdMoney(fn){ moneyHold = fn; }, holdChase(fn){ chaseHold = fn; }, onClick(f){ clickCb = f; }, onIdle(f){ onBusyEnd = f; } };
})();

/* mini illustration for the build cards */
function levelArt(level, color, kind, zoom, look){
  zoom = zoom || 1;   // 2 draws it twice as big (the beach card)
  const cv = document.createElement("canvas"), dpr = Math.min(2, devicePixelRatio || 1), Wc = 130*zoom, Hc = 100*zoom; cv.width = Wc*dpr; cv.height = Hc*dpr;
  const c = cv.getContext("2d"); c.scale(dpr, dpr);
  const save = {ctx:V.ctx, k:V.k, ox:V.ox, oy:V.oy}; V.ctx = c; V.k = 46*zoom; V.ox = Wc/2; V.oy = (level === 5 && kind !== "beach" ? 40 : 30)*zoom;   // the Hotel is tall: start lower so its sign fits
  box3(0, 0, 1.2, 1.2, .1, kind === "beach" ? "#f3d79a" : "#8fcf6b", -.1);
  if (kind === "beach"){ rect3(0, .85, 1.2, 1.2, .001, "#58b8e0"); palm(1.0, .12, .7); resort(.55, .55, .95, color); }
  else building(level, .6, .6, color, "X", null, look);
  Object.assign(V, save); return cv;
}
