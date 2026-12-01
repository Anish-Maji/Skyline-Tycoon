"use strict";
/* ================= CELEBRATIONS =================
   The look of each festival in CELEBRATIONS (config.js). K is its list of colors. A festival is made of:
     MOTIFS    small drawings (diya, dhak, umbrella...), used on the host tiles, in the background and on the greeting card
     swag()    garlands: along the board's front edges, over the host cities and at the top of the background
     GROUNDS   the pattern on the ground in the middle of the board (rangoli, kolam, pookalam...)
     SCENES    the soft picture behind the board
     DRIFTS    what floats past behind the board (petals, lanterns, powder...)
   To add a festival, add a line to CELEBRATIONS and pick from these, or add a drawing of your own here.
   Please don't add gods, idols or places of worship: these tiles get hit by earthquakes and meteors. */

/* ---------- Motifs: drawn 100 units tall, standing on (0, 0) ---------- */
function drawMotif(name, c, x, y, size, K, now){ c.save(); c.translate(x, y); c.scale(size/100, size/100); c.lineJoin = c.lineCap = "round"; MOTIFS[name](c, K, now || 0); c.restore(); }
const shapeOf = (c, color, draw, stroke, lw) => { c.beginPath(); draw(); if (color){ c.fillStyle = color; c.fill(); } if (stroke){ c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); } };
const ball = (c, x, y, r, color, stroke, lw) => shapeOf(c, color, () => c.arc(x, y, r, 0, Math.PI*2), stroke, lw);
const oval = (c, x, y, rx, ry, color, stroke, lw, turn) => shapeOf(c, color, () => c.ellipse(x, y, rx, ry, turn || 0, 0, Math.PI*2), stroke, lw);
const path = (c, pts) => pts.forEach(([x, y], n) => n ? c.lineTo(x, y) : c.moveTo(x, y));
const stroke = (c, pts, color, lw) => shapeOf(c, null, () => path(c, pts), color, lw);
function flame(c, x, y, h, now){
  const f = 1 + Math.sin(now/110 + x)*.08, g = c.createRadialGradient(x, y - h*.4, 0, x, y - h*.4, h*1.6);
  g.addColorStop(0, "rgba(255,200,80,.6)"); g.addColorStop(1, "rgba(255,180,60,0)"); ball(c, x, y - h*.4, h*1.6, g);
  const drop = (w, t, color) => shapeOf(c, color, () => { c.moveTo(x, y - t*f); c.quadraticCurveTo(x + w*1.5, y - t*.35, x, y); c.quadraticCurveTo(x - w*1.5, y - t*.35, x, y - t*f); });
  drop(h*.36, h, "#ff8a1f"); drop(h*.2, h*.62, "#fff0a0");
}
function flower(c, x, y, r, color, middle, petals){ const n = petals || 6; for (let k = 0; k < n; k++){ const t = k/n*Math.PI*2; ball(c, x + Math.cos(t)*r*.6, y + Math.sin(t)*r*.6, r*.42, color); } ball(c, x, y, r*.34, middle || "#f2b51c"); }
const MOTIFS = {
  diya(c, K, now){   // a clay lamp
    shapeOf(c, "#b5562f", () => { c.moveTo(-48, -36); c.quadraticCurveTo(-42, 0, -6, 0); c.quadraticCurveTo(36, 0, 54, -42); c.closePath(); });
    oval(c, 2, -37, 50, 10, "#7a3419"); oval(c, 0, -36, 40, 6, "#f2b51c");
    for (let k = 0; k < 5; k++) ball(c, -26 + k*13, -17 + Math.abs(k - 2)*1.500, 3.500, k % 2 ? "#fff3c4" : K[0]);
    flame(c, 34, -38, 46, now);
  },
  dhak(c){   // a Bengali drum with a white feather plume
    for (let k = 0; k < 7; k++) shapeOf(c, k % 2 ? "#ffffff" : "#e9eef2", () => { c.moveTo(34, -62); c.quadraticCurveTo(38 + k*5, -92, 22 + k*11, -98 + Math.abs(k - 3)*5); c.quadraticCurveTo(44 + k*4, -76, 34, -62); });
    c.save(); c.translate(0, -34); c.rotate(-.18);
    shapeOf(c, "#9c4a26", () => { c.moveTo(-42, -24); c.quadraticCurveTo(0, -44, 42, -24); c.lineTo(42, 24); c.quadraticCurveTo(0, 44, -42, 24); c.closePath(); }, "#5b2a14", 3);
    for (let k = 0; k < 6; k++) stroke(c, [[-40 + k*14, -25], [-33 + k*14, 27], [-26 + k*14, -27]], "#f7e3bd", 3);
    oval(c, -42, 0, 10, 25, "#f7e9cd", "#5b2a14", 3); oval(c, 42, 0, 10, 25, "#f7e9cd", "#5b2a14", 3); oval(c, -42, 0, 4, 10, "#3a2a1c"); c.restore();
    shapeOf(c, null, () => { c.moveTo(-34, -56); c.quadraticCurveTo(0, -96, 34, -70); }, "#d62839", 5);
  },
  dhol(c, K){   // a two-sided drum with tassels, from Punjab and Maharashtra
    c.save(); c.translate(0, -36); c.rotate(.12);
    shapeOf(c, K[0], () => { c.moveTo(-42, -27); c.quadraticCurveTo(0, -42, 42, -27); c.lineTo(42, 27); c.quadraticCurveTo(0, 42, -42, 27); c.closePath(); }, "#6b3a1c", 3);
    for (let k = 0; k < 5; k++) stroke(c, [[-38 + k*16, -28], [-30 + k*16, 30], [-22 + k*16, -31]], "#fff6df", 3.500);
    oval(c, -42, 0, 11, 28, "#fff3dc", "#6b3a1c", 3); oval(c, 42, 0, 11, 28, "#fff3dc", "#6b3a1c", 3); oval(c, 42, 0, 5, 13, "#3a2a1c"); c.restore();
    shapeOf(c, null, () => { c.moveTo(-40, -66); c.quadraticCurveTo(0, -112, 42, -58); }, K[1], 6);
    [[-40, -62], [42, -54]].forEach(([x, y], n) => { for (let k = -1; k <= 1; k++) stroke(c, [[x, y], [x + k*7, y + 19]], K[(k + 1 + n) % 3], 4); ball(c, x, y, 5, K[1]); });
  },
  gulal(c, K){   // a brass plate of colored powders
    oval(c, 0, -10, 52, 13, "#c98a1c"); oval(c, 0, -14, 48, 11, "#f2cf63");
    [[-26, 46, K[0]], [26, 44, K[1]], [0, 62, K[2]], [-12, 30, K[3]], [16, 26, K[4] || K[0]]].forEach(([x, h, color]) => { const w = h*.46; shapeOf(c, color, () => { c.moveTo(x - w, -14); c.quadraticCurveTo(x - w*.3, -14 - h, x, -14 - h); c.quadraticCurveTo(x + w*.3, -14 - h, x + w, -14); c.quadraticCurveTo(x, -6, x - w, -14); }); oval(c, x - w*.22, -14 - h*.5, w*.13, h*.2, "rgba(255,255,255,.4)"); });
  },
  modak(c){   // sweet dumplings on a banana leaf
    oval(c, 0, -10, 56, 14, "#2f9e4f"); stroke(c, [[-50, -10], [50, -10]], "#8fd98a", 3);
    [[-26, 46], [26, 46], [0, 66]].forEach(([x, h]) => { const w = h*.52, y = h > 50 ? -14 : -9; shapeOf(c, "#fff6df", () => { c.moveTo(x, y - h); c.bezierCurveTo(x + w*.2, y - h*.7, x + w*1.350, y - h*.5, x + w*.8, y); c.quadraticCurveTo(x, y + 7, x - w*.8, y); c.bezierCurveTo(x - w*1.350, y - h*.5, x - w*.2, y - h*.7, x, y - h); }, "#d9b56c", 2.500);
      [-.5, 0, .5].forEach(u => shapeOf(c, null, () => { c.moveTo(x, y - h*.9); c.quadraticCurveTo(x + w*u*1.700, y - h*.5, x + w*u, y); }, "#e3c589", 2.500)); });
  },
  umbrella(c, K){   // a palm leaf umbrella with flowers at its foot
    stroke(c, [[0, 0], [0, -84]], "#7a5232", 5);
    shapeOf(c, "#e3bd6a", () => { c.moveTo(-50, -52); c.quadraticCurveTo(-30, -92, 0, -97); c.quadraticCurveTo(30, -92, 50, -52); c.quadraticCurveTo(0, -40, -50, -52); }, "#a97c34", 3);
    [-34, -17, 0, 17, 34].forEach(x => shapeOf(c, null, () => { c.moveTo(0, -96); c.quadraticCurveTo(x*.7, -78, x, -48); }, "#b98a42", 2.500));
    for (let k = 0; k < 9; k++) ball(c, -44 + k*11, -49 + Math.abs(Math.abs(k - 4) - 4)*1.200, 4, K[k % 3]);
    [-26, 0, 26].forEach((x, k) => flower(c, x, -8, 13, K[k % 3], "#fff3c4"));
  },
  tulip(c, K){   // three tulips
    [[-27, -62, 0], [27, -58, 1], [0, -78, 2]].forEach(([x, y, n]) => { stroke(c, [[x*.5, 0], [x, y]], "#3f9d52", 5);
      shapeOf(c, "#4fb262", () => { const s = x < 0 ? -1 : 1; c.moveTo(x*.5, 0); c.quadraticCurveTo(x*.5 + s*28, -14, x*.6 + s*27, -46); c.quadraticCurveTo(x*.6 + s*4, -28, x*.5, 0); });
      shapeOf(c, K[n], () => { c.moveTo(x - 14, y - 16); c.quadraticCurveTo(x - 17, y + 8, x, y + 9); c.quadraticCurveTo(x + 17, y + 8, x + 14, y - 16); c.lineTo(x + 7, y - 7); c.lineTo(x, y - 20); c.lineTo(x - 7, y - 7); c.closePath(); });
      oval(c, x - 5, y - 2, 2.500, 7, "rgba(255,255,255,.45)"); });
  },
  pot(c, K){   // a painted pot boiling over, with sugarcane
    [-36, 36].forEach(x => { stroke(c, [[x, 0], [x*1.120, -88]], "#8a5fa0", 7); [-20, -42, -64].forEach(y => stroke(c, [[x - 4, y], [x + 8, y]], "#5c3a70", 2.500)); [-1, 1].forEach(s => shapeOf(c, "#4fae58", () => { c.moveTo(x*1.120, -86); c.quadraticCurveTo(x + s*16, -104, x + s*30, -80); c.quadraticCurveTo(x + s*14, -90, x*1.120, -86); })); });
    shapeOf(c, "#c4602f", () => { c.moveTo(-17, -54); c.bezierCurveTo(-46, -42, -40, 0, -16, 0); c.lineTo(16, 0); c.bezierCurveTo(40, 0, 46, -42, 17, -54); c.closePath(); }, "#7a3419", 2.500);
    oval(c, 0, -56, 24, 8, "#e0824a", "#7a3419", 2.500);
    [[-15, -60, 9], [0, -66, 12], [15, -60, 9], [-21, -50, 6], [22, -47, 6]].forEach(([x, y, r]) => ball(c, x, y, r, "#ffffff"));
    for (let k = 0; k < 7; k++) ball(c, -24 + k*8, -24 + Math.abs(k - 3)*-1.200, 2.800, "#ffffff"); stroke(c, [[-29, -34], [-14, -38], [0, -39], [14, -38], [29, -34]], K[1], 4);
  },
  dandiya(c, K){   // two crossed dance sticks
    [[-1, K[0]], [1, K[2]]].forEach(([s, color]) => { c.save(); c.translate(0, -46); c.rotate(s*.62); shapeOf(c, color, () => { c.roundRect ? c.roundRect(-5.500, -50, 11, 98, 5) : c.rect(-5.500, -50, 11, 98); });
      for (let k = 0; k < 6; k++){ c.fillStyle = k % 2 ? "#ffffff" : K[1]; c.fillRect(-5.500, -42 + k*15, 11, 5); }
      for (let k = -1; k <= 1; k++) stroke(c, [[0, 46], [k*8, 62]], K[(k + 2) % K.length], 4); ball(c, 0, -50, 8, K[1]); c.restore(); });
  },
  wheat(c, K){   // a tied sheaf
    for (let k = 0; k < 9; k++){ const u = (k - 4)/4, x = u*36, y = -84 + Math.abs(u)*16; stroke(c, [[u*20, 0], [u*5, -34], [x, y]], "#d99a22", 4);
      for (let j = 0; j < 4; j++) [-1, 1].forEach(s => oval(c, x + s*4 + u*j*1.500, y + 6 - j*7, 3, 6, j % 2 ? "#f7c64a" : "#eeb02e", null, 0, s*.5)); }
    shapeOf(c, K[1], () => { c.moveTo(-11, -42); c.quadraticCurveTo(0, -37, 11, -42); c.lineTo(11, -28); c.quadraticCurveTo(0, -24, -11, -28); c.closePath(); });
  },
  basket(c, K, now){   // a bamboo basket of fruit, sugarcane and a lamp
    [-20, 16].forEach(x => { stroke(c, [[x, -30], [x*1.500, -94]], "#8a5fa0", 6); [-1, 1].forEach(s => stroke(c, [[x*1.500, -92], [x*1.500 + s*18, -80]], "#4fae58", 5)); });
    ball(c, -20, -42, 14, "#e8452f"); ball(c, 20, -43, 13, "#f7a823"); ball(c, 0, -48, 15, "#8a5a34"); [-4, 4].forEach(x => ball(c, x, -52, 2, "#3a2414"));
    [0, 1, 2].forEach(k => shapeOf(c, null, () => { c.moveTo(-34 + k*4, -34); c.quadraticCurveTo(-46 + k*5, -50, -32 + k*6, -62); }, "#ffd23f", 7));
    shapeOf(c, "#e0b366", () => { c.moveTo(-50, -38); c.quadraticCurveTo(-42, 0, -20, 0); c.lineTo(20, 0); c.quadraticCurveTo(42, 0, 50, -38); c.quadraticCurveTo(0, -24, -50, -38); }, "#95672a", 3);
    for (let k = 0; k < 5; k++) stroke(c, [[-32 + k*13, -26], [-24 + k*12, -5]], "#b98a42", 3); stroke(c, [[-42, -20], [0, -12], [42, -20]], "#b98a42", 3); flame(c, 38, -38, 26, now);
  },
  lantern(c, K, now){   // a glowing metal lantern
    const g = c.createRadialGradient(0, -42, 0, 0, -42, 62); g.addColorStop(0, "rgba(255,214,110,.65)"); g.addColorStop(1, "rgba(255,200,90,0)"); ball(c, 0, -42, 62*(1 + Math.sin(now/240)*.04), g);
    ball(c, 0, -94, 6, null, "#a87412", 4); shapeOf(c, K[1], () => { c.moveTo(-26, -66); c.quadraticCurveTo(-16, -84, 0, -90); c.quadraticCurveTo(16, -84, 26, -66); c.closePath(); }, "#a87412", 2.500);
    shapeOf(c, "#fff0b8", () => path(c, [[-22, -66], [22, -66], [27, -18], [-27, -18]]), "#a87412", 3);
    [[-1, K[0]], [1, K[3] || K[0]]].forEach(([s, color]) => shapeOf(c, color, () => path(c, [[s*8, -64], [s*20, -64], [s*24, -20], [s*10, -20]]))); ball(c, 0, -42, 6, "#ff8a1f");
    shapeOf(c, K[1], () => path(c, [[-30, -18], [30, -18], [22, 0], [-22, 0]]), "#a87412", 2.500);
  },
  tree(c, K, now){   // a decorated pine
    c.fillStyle = "#7a5232"; c.fillRect(-7, -16, 14, 16);
    [[42, -12, 36], [33, -36, 32], [23, -58, 28]].forEach(([w, y, h]) => shapeOf(c, "#1f8a4c", () => { c.moveTo(-w, y); c.quadraticCurveTo(0, y + 9, w, y); c.lineTo(0, y - h); c.closePath(); }));
    [[-22, -18], [4, -14], [25, -20], [-13, -40], [13, -42], [0, -60], [-9, -64]].forEach(([x, y], k) => { c.globalAlpha = .7 + .3*Math.sin(now/300 + k*1.900); ball(c, x, y, 5, ["#ff5a5f", "#ffd23f", "#ffffff"][k % 3]); }); c.globalAlpha = 1;
    shapeOf(c, "#ffd23f", () => { for (let k = 0; k < 10; k++){ const t = -Math.PI/2 + k*Math.PI/5, r = k % 2 ? 5 : 12; c.lineTo(Math.cos(t)*r, -88 + Math.sin(t)*r); } c.closePath(); });
  },
  mask(c, K){   // a feathered carnival mask on a stick
    stroke(c, [[38, 0], [38, -46]], "#c98a1c", 5);
    [-32, -16, 0, 16, 32].forEach((x, k) => { c.save(); c.translate(x*.7, -54); c.rotate(x*.022); oval(c, 0, -22, 8, 24, K[k % K.length]); stroke(c, [[0, 0], [0, -40]], "rgba(255,255,255,.55)", 2); c.restore(); });
    shapeOf(c, K[0], () => { c.moveTo(-50, -60); c.quadraticCurveTo(-26, -66, 0, -54); c.quadraticCurveTo(26, -66, 50, -60); c.quadraticCurveTo(50, -24, 24, -26); c.quadraticCurveTo(8, -28, 0, -38); c.quadraticCurveTo(-8, -28, -24, -26); c.quadraticCurveTo(-50, -24, -50, -60); }, K[1], 4);
    [-23, 23].forEach(x => oval(c, x, -45, 12, 7.500, "#2b2140", K[1], 2.500, x > 0 ? -.2 : .2)); ball(c, 0, -53, 5, K[2]);
  }
};

/* ---------- Garlands ----------
   Hangs a garland from screen point p0 to p1, sagging by sag pixels, with things of size s on it. style picks them. */
function swag(c, p0, p1, sag, style, K, s, now, phase){
  const m = [(p0[0] + p1[0])/2, (p0[1] + p1[1])/2 + sag*2], at = u => [(1 - u)*(1 - u)*p0[0] + 2*(1 - u)*u*m[0] + u*u*p1[0], (1 - u)*(1 - u)*p0[1] + 2*(1 - u)*u*m[1] + u*u*p1[1]];
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + sag, each = (gap, fn) => { const n = Math.max(3, Math.round(len/(s*gap))); for (let k = 0; k <= n; k++){ const [x, y] = at(k/n); fn(x, y, k + (phase || 0)); } };
  const cord = (color, w) => { c.strokeStyle = color; c.lineWidth = Math.max(1, w); c.beginPath(); c.moveTo(p0[0], p0[1]); c.quadraticCurveTo(m[0], m[1], p1[0], p1[1]); c.stroke(); };
  const tri = (x, y, w, h, color) => shapeOf(c, color, () => path(c, [[x - w, y], [x + w, y], [x, y + h]]));
  c.save(); c.lineCap = "round";
  if (style === "saree"){ cord("#d62839", s*1.300); cord("#ffffff", s*.85); each(1.500, (x, y) => ball(c, x, y, s*.2, "#d62839")); }
  else if (style === "marigolds") each(.72, (x, y, n) => { ball(c, x, y, s*.5, K[n % 5 === 4 ? 1 : 0]); ball(c, x - s*.1, y - s*.12, s*.2, "rgba(255,255,255,.35)"); });
  else if (style === "lights"){ cord("#3b5a48", s*.12); each(1.300, (x, y, n) => { const on = .55 + .45*Math.sin(now/420 + n*2.100), color = K[n % K.length]; c.globalAlpha = .35*on; ball(c, x, y + s*.35, s*.85, color); c.globalAlpha = .65 + .35*on; ball(c, x, y + s*.35, s*.34, color); c.globalAlpha = 1; }); }
  else if (style === "leaves"){ cord("#8a6a34", s*.12); each(.75, (x, y, n) => n % 3 === 1 ? ball(c, x, y + s*.2, s*.36, K[1]) : shapeOf(c, n % 2 ? "#2f9e4f" : "#45b062", () => { c.moveTo(x, y); c.quadraticCurveTo(x + s*.45, y + s*.6, x, y + s*1.400); c.quadraticCurveTo(x - s*.45, y + s*.6, x, y); })); }
  else if (style === "flowers"){ cord("#4c9a58", s*.2); each(1.050, (x, y, n) => flower(c, x, y, s*.55, K[n % K.length], "#f7c531", 5)); }
  else if (style === "mirrors"){ cord("#ffffff", s*.14); each(1.050, (x, y, n) => { tri(x, y, s*.5, s*1.050, K[n % K.length]); ball(c, x, y + s*.32, s*.17, "#f6fbff"); ball(c, x, y + s*1.150, s*.15, K[(n + 1) % K.length]); }); }
  else { cord("#ffffff", s*.14); each(1.100, (x, y, n) => tri(x, y, s*.46, s*1.050, K[n % K.length])); }   // flags
  c.restore();
}
/* The garland along the board's two front edges. k is pixels per board unit. */
function drawRim(party, now){
  const n = 9, hang = (a, b, u) => swag(V.ctx, P(a[0], a[1], -.02), P(b[0], b[1], -.02), V.k*.1, party.rim, party.colors, V.k*.13, now, u);
  for (let u = 0; u < n; u++){ const a = u/n*S, b = (u + 1)/n*S; hang([a, S], [b, S], u*3); hang([S, S - a], [S, S - b], u*3 + 1); }
}
/* The garland over a host city, between two poles at A and B. up is how far it has risen (0 to 1). */
function drawHostArch(A, B, party, now, up, i){
  const c = V.ctx, k = V.k, H = 1.05*up, K = party.colors; if (up <= .01) return;
  [A, B].forEach((p, n) => { const a = P(p[0], p[1], 0), b = P(p[0], p[1], H); c.lineCap = "round"; stroke(c, [a, b], "#fffaf0", Math.max(2, k*.05));
    for (let j = 1; j < 6; j++){ const u = j/6; ball(c, a[0], a[1] + (b[1] - a[1])*u, Math.max(1, k*.026), K[j % 2 ? 0 : 2 % K.length]); } ball(c, b[0], b[1], k*.055, K[n ? 1 : 0]); });
  if (up < .6) return; const sway = Math.sin(now/700 + i)*k*.012, t = z => [P(A[0], A[1], H*z), P(B[0], B[1], H*z)], [p, q] = t(.97), [p2, q2] = t(.8);
  swag(c, p, q, k*.12 + sway, party.rim, K, k*.12, now, i); swag(c, p2, q2, k*.13 - sway, party.rim === "lights" ? "marigolds" : "lights", K, k*.085, now, i + 2);
}

/* ---------- The middle of the board ----------
   Drawn flat on the ground, once, and kept as a picture. Each gets g (the tools below, in board units around the middle)
   and K. The area reaches about 3 from the middle. Colors are mixed with GROUND_SOFT white so they stay soft, and the dice and
   buttons stand out. Patterns drawn only in white (WHITE_GROUNDS) are see-through instead. */
const GROUND_SOFT = .34, GROUND_ALPHA = .88, WHITE_GROUNDS = ["alpona", "kolam"], WHITE_ALPHA = .62;
const groundArt = {key:"", im:null, x:0, y:0, w:0, h:0};
function drawGroundArt(party, id){
  const half = S/2 - D - ROAD - .06, k = V.k, dpr = Math.min(2, window.devicePixelRatio || 1), key = [id, k, V.ox, V.oy, dpr].join("|"), G = groundArt;
  if (G.key !== key){
    const top = P(S/2 - half, S/2 - half, 0), left = P(S/2 - half, S/2 + half, 0);
    Object.assign(G, {key, x:Math.floor(left[0]) - 2, y:Math.floor(top[1]) - 2, w:Math.ceil(half*4*k) + 4, h:Math.ceil(half*2*k) + 4});
    const im = G.im = document.createElement("canvas"), save = Object.assign({}, V); im.width = G.w*dpr; im.height = G.h*dpr;
    const c = im.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); Object.assign(V, {ctx:c, ox:V.ox - G.x, oy:V.oy - G.y, lift:0});
    try {
      const at = (a, b) => P(S/2 + a, S/2 + b, 0), fill = (pts, color) => poly(pts.map(([a, b]) => at(a, b)), color);
      const line = (pts, color, w) => { c.strokeStyle = color; c.lineWidth = Math.max(1, k*w); c.lineJoin = c.lineCap = "round"; c.beginPath(); pts.forEach(([a, b], n) => { const q = at(a, b); n ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); };
      const circle = (a, b, r, n) => Array.from({length:n || 40}, (_, j) => { const t = j/(n || 40)*Math.PI*2; return [a + Math.cos(t)*r, b + Math.sin(t)*r]; });
      const round = (n, turn, fn) => { for (let j = 0; j < n; j++) fn(((j + (turn || 0))/n)*Math.PI*2, j); };
      const petal = (t, r0, r1, w) => { const out = [], L = [Math.cos(t), Math.sin(t)]; [1, -1].forEach(s => { for (let j = 0; j <= 8; j++){ const u = s > 0 ? j/8 : 1 - j/8, r = r0 + (r1 - r0)*u, o = s*w*Math.sin(Math.PI*Math.pow(u, .8)); out.push([L[0]*r - L[1]*o, L[1]*r + L[0]*o]); } }); return out; };
      const g = {half, at, fill, line, circle, round,
        disc:(r, color) => fill(circle(0, 0, r), color), ring:(r, color, w) => { const q = circle(0, 0, r); line([...q, q[0]], color, w); },
        dot:(a, b, r, color) => fill(circle(a, b, r, 14), color),
        dots:(n, r, size, colors, turn) => round(n, turn, (t, j) => fill(circle(Math.cos(t)*r, Math.sin(t)*r, size, 14), [].concat(colors)[j % [].concat(colors).length])),
        petals:(n, r0, r1, w, colors, turn) => round(n, turn, (t, j) => fill(petal(t, r0, r1, w), [].concat(colors)[j % [].concat(colors).length])),
        outline:(n, r0, r1, w, color, lw, turn) => round(n, turn, t => line(petal(t, r0, r1, w), color, lw)),
        star:(n, r0, r1, color, turn) => fill(Array.from({length:n*2}, (_, j) => { const t = ((j + (turn || 0))/n)*Math.PI, r = j % 2 ? r1 : r0; return [Math.cos(t)*r, Math.sin(t)*r]; }), color)};
      c.beginPath(); [[-half, -half], [half, -half], [half, half], [-half, half]].forEach(([a, b], n) => { const q = at(a, b); n ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.clip();
      GROUNDS[party.ground](g, party.colors);
      if (!WHITE_GROUNDS.includes(party.ground)){ c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-atop"; c.fillStyle = `rgba(255,255,255,${GROUND_SOFT})`; c.fillRect(0, 0, im.width, im.height); }
    } finally { Object.assign(V, save); }
  }
  const c = V.ctx, a = c.globalAlpha; c.globalAlpha = a*(WHITE_GROUNDS.includes(party.ground) ? WHITE_ALPHA : GROUND_ALPHA); c.drawImage(G.im, G.x, G.y, G.w, G.h); c.globalAlpha = a;
}
/* the same numbers every time, so a pattern never changes between redraws */
const steady = seed => () => { seed = (seed*16807) % 2147483647; return seed/2147483647; };
const GROUNDS = {
  alpona(g){   // white rice paste patterns
    const W = "#ffffff"; g.ring(2.750, W, .05); g.ring(2.600, W, .025); g.outline(24, 2.050, 2.550, .16, W, .04); g.dots(24, 2.320, .05, W); g.ring(1.980, W, .05); g.petals(12, 1.200, 1.900, .17, W); g.dots(12, 1.800, .06, W, .5); g.outline(12, 1.150, 1.850, .14, W, .03, .5); g.ring(1.080, W, .04); g.petals(8, .25, 1, .16, W); g.dots(8, .92, .05, W, .5); g.disc(.17, W);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y]) => { for (let n = 0; n < 4; n++){ const q = []; for (let j = 0; j <= 14; j++){ const t = j/14*4.200, r = .06 + j*.02; q.push([x*(2.550 - n*.12*(n % 2 ? 1 : 0)) + Math.cos(t + n*1.600)*r, y*2.550 + Math.sin(t + n*1.600)*r]); } g.line(q, W, .03); } });
  },
  rangoli(g, K){ g.disc(2.750, K[3]); g.petals(16, 1.750, 2.720, .3, [K[1], K[2]]); g.petals(16, 1.900, 2.500, .13, "#ffffff"); g.dots(16, 2.600, .08, K[0], .5); g.disc(1.800, K[0]); g.ring(1.800, "#ffffff", .05); g.petals(12, .85, 1.720, .24, K[1]); g.petals(12, .95, 1.550, .1, K[3]); g.dots(12, 1.620, .06, "#ffffff", .5); g.disc(.92, K[2]); g.ring(.92, "#ffffff", .05); g.petals(8, .12, .85, .18, K[3]); g.petals(8, .2, .7, .08, K[1]); g.disc(.17, "#ffffff"); },
  pookalam(g, K){ [[2.750, "#3f9d52"], [2.620, K[1]], [2.250, K[0]], [1.850, K[2]], [1.450, K[3]], [1.050, K[4]], [.65, K[0]], [.3, K[1]]].forEach(([r, color]) => g.disc(r, color)); g.petals(20, 1.900, 2.600, .18, K[3]); g.petals(20, 2, 2.500, .09, K[2]); g.petals(14, 1.080, 1.820, .2, K[0]); g.petals(14, 1.180, 1.650, .08, K[2]); g.petals(10, .4, 1.020, .16, K[3]); g.petals(8, .05, .6, .11, K[2]); g.dots(28, 2.680, .06, K[0]); },
  marigold(g, K){ g.petals(24, 2.150, 2.800, .15, "#3f9d52"); g.disc(2.450, K[0]); g.petals(28, 1.800, 2.520, .17, [K[0], K[1]]); g.disc(1.850, K[1]); g.petals(22, 1.200, 1.850, .15, [K[2], K[0]]); g.disc(1.250, K[0]); g.petals(16, .55, 1.250, .15, [K[1], "#ffe27a"]); g.disc(.62, K[2]); g.petals(10, .05, .58, .11, K[1]); g.dots(22, 1.820, .05, "#ffffff", .5); },
  sun(g, K){ g.star(24, 2.800, 2.050, K[1]); g.star(24, 2.550, 2, K[0], 1); g.disc(2, K[1]); g.ring(2, "#ffffff", .05); g.petals(16, 1.150, 1.900, .2, K[0]); g.petals(16, 1.250, 1.700, .08, "#fff1b0"); g.disc(1.180, K[2]); g.petals(12, .35, 1.100, .18, K[1]); g.disc(.42, K[0]); g.dots(16, 2.350, .06, "#ffffff", .5); },
  kolam(g){   // white lines looping around a grid of dots
    const W = "#ffffff", d = .52; for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++){ if (Math.abs(x) + Math.abs(y) > 5) continue; g.dot(x*d, y*d, .045, W); if ((x + y) % 2 === 0){ const q = []; for (let j = 0; j <= 28; j++){ const t = j/28*Math.PI*2, r = d*(.72 + .2*Math.cos(4*t)); q.push([x*d + Math.cos(t)*r, y*d + Math.sin(t)*r]); } g.line(q, W, .035); } }
    g.ring(2.850, W, .04); g.dots(36, 2.720, .04, W);
  },
  tulips(g, K){   // four flower beds with paths between them
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y], b) => { for (let r = 0; r < 5; r++){ const v = .75 + r*.45, color = K[(r + b) % K.length]; g.fill([[x*.65, y*(v - .16)], [x*(g.half - .12), y*(v - .16)], [x*(g.half - .12), y*(v + .16)], [x*.65, y*(v + .16)]], "#4fa35a");
      for (let j = 0; j < 13; j++){ const a = .75 + j*.185; if (a < g.half - .15) g.dot(x*a, y*(v + (j % 2 ? .05 : -.05)), .085, color); } } }); g.ring(.5, "#ffffff", .05); g.petals(8, .08, .46, .1, [K[0], K[1]]);
  },
  fields(g, K){   // four golden fields
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y], b) => { const e = g.half - .12; g.fill([[x*.55, y*.55], [x*e, y*.55], [x*e, y*e], [x*.55, y*e]], b % 3 ? "#f3cc55" : "#eab940"); for (let r = 0; r < 12; r++){ const v = .68 + r*.2; if (v > e) break; for (let j = 0; j < 12; j++){ const a = .62 + j*.21; if (a + .1 < e) g.line(b % 3 ? [[x*a, y*v], [x*(a + .1), y*(v - .05)]] : [[x*v, y*a], [x*(v - .05), y*(a + .1)]], "#c98a1c", .035); } } });
    g.disc(.42, K[1]); g.petals(10, .1, .42, .08, K[0]);
  },
  splashes(g, K){ const r = steady(771); for (let n = 0; n < 17; n++){ const t = n*2.400, far = n < 5 ? 1.150 + r()*.5 : 1.500 + r()*1.500, x = Math.cos(t)*far, y = Math.sin(t)*far, size = .35 + r()*.5, color = K[n % K.length], pts = [];
      for (let j = 0; j < 22; j++){ const a = j/22*Math.PI*2, e = size*(.72 + r()*.42); pts.push([x + Math.cos(a)*e, y + Math.sin(a)*e]); } g.fill(pts, color); for (let j = 0; j < 7; j++){ const a = r()*Math.PI*2, e = size*(1.200 + r()*.8); g.dot(x + Math.cos(a)*e, y + Math.sin(a)*e, .03 + r()*.06, color); } } },
  garba(g, K){ g.ring(2.800, K[0], .09); g.petals(32, 2.350, 2.720, .1, [K[0], K[1], K[2], K[3]]); g.ring(2.300, "#ffffff", .05); g.star(20, 2.250, 1.850, K[1]); g.dots(20, 2.020, .09, "#f6fbff"); g.ring(1.800, K[2], .09); g.petals(16, 1.150, 1.720, .16, [K[3], K[0]]); g.dots(16, 1.450, .06, "#f6fbff"); g.disc(1.100, K[1]); g.star(12, 1.050, .75, K[0]); g.disc(.72, K[2]); g.petals(8, .1, .66, .14, "#ffffff"); g.disc(.18, K[0]); },
  stars(g, K){   // eight pointed stars
    g.ring(2.800, K[1], .06); g.star(8, 2.750, 2.050, K[0]); g.star(8, 2.450, 1.850, K[2]); g.star(8, 2.250, 1.700, K[1]); g.disc(1.620, K[0]); g.ring(1.620, "#ffffff", .05); g.star(8, 1.550, 1.100, K[2], .5); g.star(8, 1.350, .95, K[3], .5); g.star(8, .85, .55, K[1]); g.disc(.3, K[2]); g.dots(8, 2.650, .09, K[1], .5); g.dots(16, 1.820, .05, "#ffffff");
  },
  star(g, K){ g.ring(2.800, K[1], .12); g.dots(24, 2.800, .1, [K[0], K[2]]); g.petals(8, .7, 2.500, .42, K[1]); g.petals(8, .6, 2.350, .38, K[0], .5); g.petals(8, .8, 1.900, .12, "#ff8a8f", .5); g.star(8, 1.250, .62, K[2]); g.star(8, .95, .5, K[3]); g.disc(.28, K[2]); },
  party(g, K){ const r = steady(4242); for (let n = 0; n < 95; n++){ const x = (r()*2 - 1)*2.900, y = (r()*2 - 1)*2.900, s = .07 + r()*.09, a = r()*6.280, color = K[n % K.length]; if (Math.hypot(x, y) < .8) continue;
      if (n % 3 === 0) g.dot(x, y, s, color); else if (n % 3 === 1) g.fill([0, 2.100, 4.200].map(t => [x + Math.cos(t + a)*s*1.400, y + Math.sin(t + a)*s*1.400]), color); else g.line([[x, y], [x + Math.cos(a)*s*2, y + Math.sin(a)*s*2]], color, .07); }
    for (let n = 0; n < 8; n++){ const t = n/8*Math.PI*2, q = []; for (let j = 0; j <= 24; j++){ const u = j/24, e = 1 + u*1.500, w = Math.sin(u*14)*.12; q.push([Math.cos(t)*e - Math.sin(t)*w, Math.sin(t)*e + Math.cos(t)*w]); } g.line(q, K[n % K.length], .06); } }
};

/* ---------- Host city tiles ----------
   A light wash of color and two rows of dots. r is the tile's rectangle (see sub() and along() in render.js). */
function drawHostTile(r, party){
  const K = party.colors, body = sub(r, .1, .75), [x, y] = [edgeDir(r.side) === "X" ? 1 : 0, edgeDir(r.side) === "X" ? 0 : 1];
  const a = V.ctx.globalAlpha; V.ctx.globalAlpha = a*.16; rect3(body.X0, body.Y0, body.X1, body.Y1, .0022, K[0]); V.ctx.globalAlpha = a;
  const dot = (f, off, n) => { const m = along(r, f), p = P(m[0] + x*off, m[1] + y*off, .003), s = V.k*.026; oval(V.ctx, p[0], p[1], s*1.300, s*.7, K[n % K.length] === "#ffffff" ? K[0] : K[n % K.length]); };
  for (let n = 0; n < 9; n++) dot(.722, -.4 + n*.1, n);
  for (let n = 0; n < 6; n++) [-1, 1].forEach(s => dot(.15 + n*.095, s*.43, n + 1));
}

/* ---------- The background ----------
   Painted once on its own canvas behind the board, and again when the window or the light or dark mode changes.
   SCENE_ALPHA is how strong it looks in light and dark mode: keep it low, so the board stays in focus. */
const SCENE_ALPHA = [.5, .34];
const isDarkMode = () => { const t = document.documentElement.dataset.theme; return t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches); };
function paintBackdrop(party){
  const cv = document.getElementById("backdrop"), stage = document.getElementById("stage"); if (!cv || !stage) return;
  if (!party){ stage.style.background = ""; cv.hidden = true; cv.width = cv.height = 1; return; }
  const dark = isDarkMode(), sky = dark ? party.night : party.sky, box = stage.getBoundingClientRect(), W = Math.max(280, box.width), H = Math.max(320, box.height), dpr = Math.min(2, window.devicePixelRatio || 1);
  stage.style.background = `radial-gradient(ellipse at 50% 45%, ${sky[0]}, ${sky[1]} 78%)`;
  cv.hidden = false; cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr); cv.style.opacity = SCENE_ALPHA[dark ? 1 : 0];
  const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineJoin = c.lineCap = "round";
  SCENES[party.scene](sceneTools(c, W, H, party, dark), party.colors, W, H);
}
/* Tools for the scenes. U is a handy size: how big a drawing at the bottom of the screen is. */
function sceneTools(c, W, H, party, dark){
  const U = Math.max(54, Math.min(120, Math.min(W, H)*.13)), K = party.colors, r = steady(99);
  const t = {c, U, r, dark,
    motif:(x, y, size, name) => drawMotif(name || party.prop, c, x, y, size, K, 0),
    pair:(size, name) => [.24, .76].forEach(x => t.motif(W*x, H - U*.12, U*(size || 1), name)),   // one on each side of the bottom
    garland:(style, y, n, sag, size) => { for (let k = 0; k < n; k++) swag(c, [W*k/n, y], [W*(k + 1)/n, y], sag*U, style, K, (size || .16)*U, 0, k); },
    hang:(n, lens, fn) => { for (let k = 0; k < n; k++){ const x = W*(k + .5)/n, y = U*lens[k % lens.length]; stroke(c, [[x, 0], [x, y]], dark ? "#c9b98a" : "#b08a4a", 1.500); fn(x, y, k); } },
    cloud:(x, y, s, color) => { [[-1, 0, .6], [-.4, -.35, .75], [.35, -.3, .7], [1, 0, .55], [0, .08, .8]].forEach(([a, b, e]) => oval(c, x + a*s, y + b*s, e*s, e*s*.72, color || "#ffffff")); },
    hill:(h, color, wave) => shapeOf(c, color, () => { c.moveTo(0, H); for (let k = 0; k <= 24; k++) c.lineTo(W*k/24, H - h - Math.sin(k*.9 + (wave || 0))*h*.22); c.lineTo(W, H); c.closePath(); }),
    water:(h, color) => { c.fillStyle = color; c.fillRect(0, H - h, W, h); for (let n = 0; n < 4; n++) for (let x = (n % 2)*40; x < W; x += 110) shapeOf(c, null, () => { const y = H - h*(.8 - n*.22); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 5, x + 28, y); c.quadraticCurveTo(x + 42, y + 5, x + 56, y); }, "rgba(255,255,255,.8)", 2.500); },
    palm:(x, h, lean) => { const tx = x + lean, ty = H - h; shapeOf(c, null, () => { c.moveTo(x, H); c.quadraticCurveTo(x + lean*.15, H - h*.6, tx, ty); }, "#9a7448", U*.11); [[-1, .05], [-.8, -.42], [-.25, -.65], [.35, -.62], [.85, -.35], [1, .1], [-.6, .4], [.62, .42]].forEach(([a, b]) => shapeOf(c, "#4fae62", () => { c.moveTo(tx, ty); c.quadraticCurveTo(tx + a*U*.6, ty + b*U - U*.5, tx + a*U*1.150, ty + b*U*.9 + U*.1); c.quadraticCurveTo(tx + a*U*.5, ty + b*U - U*.15, tx, ty); })); [-1, 0, 1].forEach(a => ball(c, tx + a*U*.1, ty + U*.08, U*.085, "#8a5a34")); },
    cane:(x, h, lean) => { for (let n = 0; n < 4; n++){ const x0 = x + (n - 1.500)*U*.16, tx = x0 + lean + (n - 1.500)*U*.12, hh = h*(.82 + (n % 3)*.09); stroke(c, [[x0, H], [tx, H - hh]], "#a07ab8", U*.075); for (let j = 1; j < 6; j++){ const u = j/6, px = x0 + (tx - x0)*u, py = H - hh*u; stroke(c, [[px - U*.04, py], [px + U*.04, py]], "#6f4a88", 2); } [-1, -.5, .5, 1].forEach(s => shapeOf(c, "#5cb866", () => { c.moveTo(tx, H - hh); c.quadraticCurveTo(tx + s*U*.35, H - hh - U*.5, tx + s*U*.75, H - hh + U*.05); c.quadraticCurveTo(tx + s*U*.3, H - hh - U*.22, tx, H - hh); })); } },
    rays:(x, y, r0, r1, n, color) => { for (let k = 0; k < n; k++){ const a = k/n*Math.PI*2, w = Math.PI/n*.45; shapeOf(c, color, () => path(c, [[x + Math.cos(a - w)*r0, y + Math.sin(a - w)*r0], [x + Math.cos(a)*r1, y + Math.sin(a)*r1], [x + Math.cos(a + w)*r0, y + Math.sin(a + w)*r0]])); } },
    burst:(x, y, size, color) => { for (let k = 0; k < 16; k++){ const a = k/16*Math.PI*2; stroke(c, [[x + Math.cos(a)*size*.3, y + Math.sin(a)*size*.3], [x + Math.cos(a)*size*.82, y + Math.sin(a)*size*.82]], color, 2.500); ball(c, x + Math.cos(a)*size, y + Math.sin(a)*size, 3.500, color); } },
    star:(x, y, size, color, n, inner) => shapeOf(c, color, () => { for (let k = 0; k < n*2; k++){ const a = -Math.PI/2 + k*Math.PI/n, e = k % 2 ? size*(inner || .45) : size; c.lineTo(x + Math.cos(a)*e, y + Math.sin(a)*e); } c.closePath(); }),
    blob:(x, y, size, color) => { const g = c.createRadialGradient(x, y, 0, x, y, size); g.addColorStop(0, color); g.addColorStop(.45, color + "aa"); g.addColorStop(1, color + "00"); ball(c, x, y, size, g); },
    reeds:(x0, x1, n) => { for (let k = 0; k < n; k++){ const x = x0 + (x1 - x0)*(k + r()*.8)/n, h = U*(1.200 + r()*1.100), lean = (r() - .25)*U*.6; shapeOf(c, null, () => { c.moveTo(x, H); c.quadraticCurveTo(x, H - h*.6, x + lean, H - h); }, "#8fb36a", 2.500);
      for (let j = 0; j < 9; j++){ const u = j/9, px = x + lean*(1 + u*.5), py = H - h - u*U*.65; oval(c, px + lean*.12, py, U*.1*(1 - u*.65), U*.12, j % 2 ? "#ffffff" : "#eef3f6", null, 0, .5); } } },
    flowersAt:(y, n, size) => { for (let k = 0; k < n; k++){ const x = W*(k + .5)/n; stroke(c, [[x, H], [x, y + (k % 3)*size*.4]], "#4fae62", 3); flower(c, x, y + (k % 3)*size*.4, size, K[k % K.length], "#fff3c4"); } }};
  return t;
}
const SCENES = {
  kash(t, K, W, H){   // autumn clouds over tall white kash grass, and a pair of drums
    [[.2, .27, 1], [.82, .3, 1.100], [.5, .16, .8], [.08, .5, .7], [.95, .55, .6]].forEach(([x, y, s]) => t.cloud(W*x, H*y, t.U*s)); t.garland("saree", 0, Math.max(3, Math.round(W/260)), .4, .13);
    t.hill(t.U*.55, "#b5dd94"); t.reeds(0, W*.36, Math.round(W/46)); t.reeds(W*.64, W, Math.round(W/46)); t.pair(1.250);
  },
  lanterns(t, K, W, H){   // paper lanterns, fireworks and a row of diyas
    [[.16, .36, .9, 1], [.84, .33, 1, 0], [.07, .6, .6, 2], [.94, .6, .65, 1]].forEach(([x, y, s, k]) => t.burst(W*x, H*y, t.U*s, K[k])); t.garland("marigolds", 0, Math.max(3, Math.round(W/230)), .32, .14);
    t.hang(Math.max(4, Math.round(W/170)), [1.500, 2.200, 1.800, 2.500], (x, y, k) => { const s = t.U*.34, col = K[k % 3]; t.blob(x, y + s, s*2.200, "#ffd76a"); t.star(x, y + s, s*1.150, K[3], 8, .72); t.star(x, y + s, s*.95, col, 8, .72); ball(t.c, x, y + s, s*.35, "#fff3c4"); [-1, 0, 1].forEach(j => stroke(t.c, [[x + j*s*.4, y + s*1.900], [x + j*s*.5, y + s*3]], K[(k + j + 4) % 4], 4)); });
    const n = Math.max(6, Math.round(W/110)); for (let k = 0; k < n; k++) t.motif(W*(k + .5)/n, H - 6, t.U*.5);
  },
  powder(t, K, W, H){   // clouds of color
    [[0, .3, 2.600], [.14, .62, 2.200], [.02, .95, 2.800], [1, .28, 2.600], [.87, .64, 2.300], [.98, .97, 2.800], [.3, .12, 1.900], [.7, .13, 2], [.34, .95, 1.900], [.66, .96, 1.900]].forEach(([x, y, s], k) => t.blob(W*x, H*y, t.U*s, K[k % K.length]));
    for (let k = 0; k < 90; k++){ const side = t.r() < .5 ? t.r()*.3 : 1 - t.r()*.3; ball(t.c, W*side, H*t.r(), 2 + t.r()*t.U*.06, K[k % K.length]); } t.pair(1.300);
  },
  marigolds(t, K, W, H){   // curtains of marigolds, and drums
    const n = Math.max(8, Math.round(W/64)); for (let k = 0; k <= n; k++){ const x = W*k/n, edge = Math.abs(k/n - .5)*2, len = t.U*(1 + edge*edge*3.200 + (k % 2)*.35); for (let y = 0; y < len; y += t.U*.13) ball(t.c, x, y, t.U*.085, K[Math.floor(y/(t.U*.13)) % 5 === 4 ? 1 : 0]); t.star(x, len + t.U*.08, t.U*.12, K[2], 5); }
    t.garland("leaves", 0, Math.max(4, Math.round(W/190)), .3, .17); t.hill(t.U*.3, "#ffc98f"); t.pair(1.250); [.1, .9].forEach(x => t.motif(W*x, H - t.U*1.200, t.U*1.150, "dhol"));
  },
  backwater(t, K, W, H){   // palms, and a long snake boat on the backwaters
    [[.22, .24, .8], [.78, .27, .9]].forEach(([x, y, s]) => t.cloud(W*x, H*y, t.U*s)); t.garland("leaves", 0, Math.max(3, Math.round(W/230)), .3, .17); t.water(t.U*1.050, "#8fd6dc");
    [[.2, 1], [.8, -1]].forEach(([x, s], b) => { const X = W*x, y = H - t.U*.5, L = t.U*1.500, c = t.c; shapeOf(c, "#5b3a24", () => { c.moveTo(X - s*L, y - t.U*.06); c.quadraticCurveTo(X, y + t.U*.32, X + s*L*.85, y - t.U*.1); c.quadraticCurveTo(X + s*L*1.150, y - t.U*.35, X + s*L*1.200, y - t.U*1.050); c.quadraticCurveTo(X + s*L, y - t.U*.2, X + s*L*.7, y); c.quadraticCurveTo(X, y + t.U*.1, X - s*L, y - t.U*.06); });
      for (let k = 0; k < 7; k++){ const px = X + (k - 3)*L*.22; ball(c, px, y - t.U*.22, t.U*.065, "#8a5a34"); oval(c, px, y - t.U*.07, t.U*.06, t.U*.1, "#ffffff"); stroke(c, [[px, y - t.U*.1], [px - s*t.U*.14, y + t.U*.2]], "#e3bd6a", 2.500); } });
    [[.02, 3.600, .5], [.1, 2.700, .35], [.98, 3.500, -.5], [.9, 2.600, -.35]].forEach(([x, h, l]) => t.palm(W*x, t.U*h, t.U*l));
  },
  mountains(t, K, W, H){   // snowy mountains, and rows of tulips
    const c = t.c, range = (base, h, color, seed, n) => { const r = steady(seed), pts = []; for (let k = 0; k <= n; k++) pts.push([W*k/n, base - (k % 2 ? h*(.65 + r()*.35) : h*.12*r())]); shapeOf(c, color, () => { path(c, [[0, base], ...pts, [W, base]]); c.closePath(); });
      pts.forEach(([x, y], k) => { if (k % 2 === 0) return; const w = W/n, d = (base - y)*.34; shapeOf(c, "#ffffff", () => path(c, [[x, y], [x + w*.34, y + d], [x + w*.16, y + d*.72], [x, y + d*1.150], [x - w*.15, y + d*.75], [x - w*.34, y + d]])); }); };
    const base = H*.4; range(base, H*.25, "#b9cbe6", 31, 8); range(base + H*.04, H*.17, "#93afd6", 57, 12);
    const g = c.createLinearGradient(0, base - H*.06, 0, base + H*.06); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "#000"); c.save(); c.globalCompositeOperation = "destination-out"; c.fillStyle = g; c.fillRect(0, base - H*.06, W, H*.2); c.restore();
    for (let n = 0; n < 4; n++){ const y = H - t.U*(1 - n*.26); c.fillStyle = "#6fbf74"; c.fillRect(0, y, W, t.U*.3); for (let x = (n % 2)*t.U*.13; x < W; x += t.U*.26) shapeOf(c, K[n % K.length], () => { const s = t.U*(.1 + n*.015); c.moveTo(x - s, y - s); c.quadraticCurveTo(x - s*1.200, y + s, x, y + s); c.quadraticCurveTo(x + s*1.200, y + s, x + s, y - s); c.lineTo(x + s*.4, y - s*.4); c.lineTo(x, y - s*1.400); c.lineTo(x - s*.4, y - s*.4); c.closePath(); }); } t.pair(1.300);
  },
  harvest(t, K, W, H){   // a big sun, sugarcane and pots
    t.rays(W*.2, H*.3, t.U*.95, t.U*1.600, 16, K[1]); ball(t.c, W*.2, H*.3, t.U*.82, "#ffd75a"); t.cloud(W*.81, H*.27, t.U*.95); t.cloud(W*.93, H*.5, t.U*.6); t.garland("leaves", 0, Math.max(3, Math.round(W/210)), .3, .19); t.hill(t.U*.45, "#e6d184");
    [[.03, 3.600, .3], [.12, 2.600, .22], [.97, 3.600, -.3], [.88, 2.600, -.22]].forEach(([x, h, l]) => t.cane(W*x, t.U*h, t.U*l)); t.pair(1.350);
  },
  bunting(t, K, W, H){   // mirror work bunting, half mandalas and dance sticks
    [[0, .48], [W, .48]].forEach(([x, y]) => { [[1.700, K[0]], [1.350, K[1]], [1, K[2]], [.6, K[3]]].forEach(([s, color], n) => { t.star(x, H*y, t.U*s, color, 20 - n*3, .82); }); for (let k = 0; k < 20; k++) ball(t.c, x + Math.cos(k/20*6.283)*t.U*1.180, H*y + Math.sin(k/20*6.283)*t.U*1.180, t.U*.055, "#ffffff"); });
    t.garland("mirrors", 0, Math.max(3, Math.round(W/260)), .4, .26); t.garland("mirrors", t.U*.75, Math.max(4, Math.round(W/200)), .32, .2); t.pair(1.400); [.1, .9].forEach(x => t.motif(W*x, H - t.U*1.200, t.U));
  },
  wheat(t, K, W, H){   // a wheat field under a spring sky, and drums
    [[.18, .28, .8], [.8, .25, .9], [.94, .52, .6]].forEach(([x, y, s]) => t.cloud(W*x, H*y, t.U*s)); t.garland("flags", 0, Math.max(3, Math.round(W/240)), .35, .24); t.hill(t.U*.75, "#f5d875"); t.hill(t.U*.4, "#edc24e", 2);
    const c = t.c; for (let x = 4; x < W; x += 15){ const edge = Math.abs(x/W - .5)*2, h = t.U*(.55 + edge*.75 + t.r()*.35), l = (t.r() - .4)*14; stroke(c, [[x, H], [x + l, H - h]], "#cf9628", 2.500); for (let j = 0; j < 4; j++) [-1, 1].forEach(s => oval(c, x + l + s*3.500, H - h - j*7, 2.800, 5.500, j % 2 ? "#f7c64a" : "#e9ac2c", null, 0, s*.5)); } t.pair(1.200); [.1, .9].forEach(x => t.motif(W*x, H - t.U*1.350, t.U*1.100, "dhol"));
  },
  sunrise(t, K, W, H){   // the sun rising over a river, floating lamps and sugarcane
    const c = t.c, y = H*.3; t.rays(W/2, y, t.U*2.250, t.U*4.600, 22, "#ffd08a"); t.blob(W/2, y, t.U*3.400, "#ffb85c"); ball(c, W/2, y, t.U*1.950, "#ff9d4a"); t.garland("marigolds", 0, Math.max(3, Math.round(W/230)), .32, .14); t.water(t.U*1.150, "#f5b98e");
    const n = Math.max(5, Math.round(W/150)); for (let k = 0; k < n; k++) t.motif(W*(k + .5)/n, H - t.U*(k % 2 ? .18 : .6), t.U*.38, "diya"); [[.03, 3.500, .3], [.97, 3.500, -.3]].forEach(([x, h, l]) => t.cane(W*x, t.U*h, t.U*l)); t.pair(1.300);
  },
  moon(t, K, W, H){   // a crescent moon, stars and hanging lanterns
    const c = t.c, x = W*.17, y = H*.37, s = t.U*1.050; t.blob(x, y, s*2, "#ffe9a6"); shapeOf(c, K[1], () => { c.arc(x, y, s, .55, Math.PI*2 - .55, false); c.arc(x + s*.42, y, s*.72, Math.PI*2 - .87, .87, true); c.closePath(); }); t.star(x + s*.75, y, s*.3, K[1], 5);
    for (let k = 0; k < 34; k++){ const a = t.r(), b = t.r(); if (Math.hypot(a - .5, b - .5) < .25) continue; t.star(W*a, H*b*.85, 5 + t.r()*9, K[k % 2 ? 1 : 0], 4, .35); } t.garland("lights", 0, Math.max(3, Math.round(W/250)), .35, .2);
    t.hang(Math.max(4, Math.round(W/190)), [1.200, 1.900, 1.500, 2.200], (hx, hy, k) => k % 2 ? t.star(hx, hy + t.U*.2, t.U*.24, K[1], 8, .62) : t.motif(hx, hy + t.U*.8, t.U*.82)); [[0, H], [W, H]].forEach(([a, b]) => [[2.300, K[0]], [1.850, "#ffffff"], [1.600, K[1]], [1.100, K[3]]].forEach(([e, color]) => t.star(a, b, t.U*e, color, 8, .74))); t.pair(1.250);
  },
  pines(t, K, W, H){   // snowy pine hills, paper stars and fairy lights
    t.garland("lights", 0, Math.max(3, Math.round(W/230)), .4, .22); t.hang(Math.max(4, Math.round(W/190)), [1.200, 2.100, 1.600, 2.400], (x, y, k) => { t.blob(x, y + t.U*.25, t.U*.7, "#ffe08a"); t.star(x, y + t.U*.25, t.U*.36, K[k % 3], 5, .5); t.star(x, y + t.U*.25, t.U*.2, "#fff3c4", 5, .5); });
    t.hill(t.U*.95, "#dfeef5"); const c = t.c, n = Math.round(W/52); for (let k = 0; k < n; k++){ const x = W*(k + .5)/n, edge = Math.abs(x/W - .5)*2, h = t.U*(.65 + edge*1.500 + (k % 3)*.2), y = H - t.U*.3 + (k % 2)*t.U*.2; for (let j = 0; j < 3; j++){ const w = h*(.34 - j*.075), b = y - j*h*.25; shapeOf(c, j % 2 ? "#4f9d75" : "#3f8d66", () => path(c, [[x - w, b], [x, b - h*.45], [x + w, b]])); shapeOf(c, "#ffffff", () => path(c, [[x - w*.35, b - h*.29], [x, b - h*.45], [x + w*.35, b - h*.29], [x, b - h*.25]])); } } t.hill(t.U*.3, "#ffffff", 2); t.pair(1.450);
  },
  balloons(t, K, W, H){   // balloons, flags and the sea
    const c = t.c; t.garland("flags", 0, Math.max(3, Math.round(W/230)), .4, .26); t.garland("flags", t.U*.6, Math.max(4, Math.round(W/190)), .3, .2); t.water(t.U*.75, "#8fdcec");
    [.11, .89].forEach((x, side) => { const X = W*x, Y = H*.58; [[-.5, -1, 0], [.5, -1.100, 1], [0, -1.750, 2], [-.75, -1.900, 3], [.8, -1.950, 4], [.05, -.55, 2]].forEach(([a, b, k]) => { const px = X + a*t.U*.75, py = Y + b*t.U*.75; shapeOf(c, null, () => { c.moveTo(px, py + t.U*.4); c.quadraticCurveTo(px - t.U*.1, Y, X, Y + t.U*.8); }, "#b9a9c9", 1.500); oval(c, px, py, t.U*.33, t.U*.4, K[(k + side) % K.length]); oval(c, px - t.U*.11, py - t.U*.13, t.U*.06, t.U*.1, "rgba(255,255,255,.65)", null, 0, .4); }); });
    [[.03, 2.600, .3], [.97, 2.600, -.3]].forEach(([x, h, l]) => t.palm(W*x, t.U*h, t.U*l)); t.pair(1.350);
  }
};

/* ---------- Drifting things ----------
   Float past behind the board. n: how many (on a desktop screen; phones get fewer), speed: screens per minute (negative: upward),
   draw(c, K, k, now): one of them, drawn around (0, 0) about 10 px wide. */
const DRIFTS = {
  petals:   {n:22, speed:3.200, spin:1, draw:(c, K, k) => oval(c, 0, 0, 6, 3.600, K[k % 3])},
  shiuli:   {n:20, speed:2.800, spin:1, draw:c => flower(c, 0, 0, 8, "#ffffff", "#f97316", 6)},
  leaves:   {n:16, speed:3, spin:1, draw:(c, K, k) => k % 3 ? shapeOf(c, "#4fae62", () => { c.moveTo(-8, 0); c.quadraticCurveTo(0, -6, 8, 0); c.quadraticCurveTo(0, 6, -8, 0); }) : flower(c, 0, 0, 6, K[1], K[0])},
  confetti: {n:30, speed:4.500, spin:2.500, draw:(c, K, k) => { c.fillStyle = K[k % K.length]; c.fillRect(-5, -2.500, 10, 5); }},
  snow:     {n:30, speed:2.600, spin:0, draw:(c, K, k) => ball(c, 0, 0, 2 + k % 3, "#ffffff", "rgba(150,185,205,.55)", 1)},
  sparkles: {n:22, speed:1.200, spin:0, draw:(c, K, k, now) => { const s = 5 + 4*Math.sin(now/500 + k*1.700); shapeOf(c, K[k % 2 ? 1 : 0], () => { for (let j = 0; j < 8; j++){ const a = j*Math.PI/4, e = j % 2 ? s*.3 : s; c.lineTo(Math.cos(a)*e, Math.sin(a)*e); } c.closePath(); }); }},
  lanterns: {n:11, speed:-1.800, spin:0, draw:(c, K, k, now) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, "rgba(255,196,92,.6)"); g.addColorStop(1, "rgba(255,180,80,0)"); ball(c, 0, 0, 30, g); shapeOf(c, "#ffb54a", () => path(c, [[-7, -11], [7, -11], [9, 8], [-9, 8]])); c.fillStyle = "#fff0b8"; c.fillRect(-5, 1 + Math.sin(now/160 + k), 10, 6); }},
  powder:   {n:12, speed:-.9, spin:0, draw:(c, K, k, now) => { const color = K[k % K.length], s = 34 + (k % 4)*13, g = c.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, color + "66"); g.addColorStop(1, color + "00"); ball(c, 0, 0, s*(1 + Math.sin(now/1800 + k)*.1), g); }}
};
function drawDrift(party, W, H, now){
  const D0 = DRIFTS[party.drift], c = V.ctx, n = Math.round(D0.n*Math.max(.55, Math.min(1.200, W/1300))), r = steady(1234);
  for (let k = 0; k < n; k++){
    const x0 = r(), y0 = r(), pace = .7 + r()*.6, size = .8 + r()*.6, way = now/60000*D0.speed*pace + y0, u = ((way % 1) + 1) % 1;
    c.save(); c.globalAlpha = .75*Math.min(1, u*8, (1 - u)*8); c.translate(x0*W + Math.sin(now/1900 + k*2.100)*26, u*(H + 80) - 40);
    if (D0.spin) c.rotate(now/1400*D0.spin*(k % 2 ? 1 : -1) + k); c.scale(size, size); D0.draw(c, party.colors, k, now); c.restore();
  }
}

/* ---------- The picture on the greeting card ---------- */
function celebrationArt(party, W, H){
  const cv = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = W*dpr; cv.height = H*dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; cv.setAttribute("aria-hidden", "true");
  const c = cv.getContext("2d"), K = party.colors, t = sceneTools(c, W, H, party, false); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineJoin = c.lineCap = "round";
  const g = c.createRadialGradient(W/2, H*.6, 10, W/2, H*.6, W*.7); g.addColorStop(0, "#ffffff"); g.addColorStop(1, party.sky[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalAlpha = .22; t.rays(W/2, H*.6, 20, W*.8, 14, K[0]); c.globalAlpha = 1;
  oval(c, W/2, H*.95, W*.6, H*.2, party.grass);
  for (let k = 0; k < 26; k++){ const x = W*t.r(), y = H*(.2 + t.r()*.5); if (Math.abs(x - W/2) > H*.28) ball(c, x, y, 1.500 + t.r()*2.500, K[k % K.length] === "#ffffff" ? K[0] : K[k % K.length]); }
  for (let k = 0; k < 3; k++) swag(c, [W*k/3, -2], [W*(k + 1)/3, -2], H*.085, party.rim, K, H*.07, 0, k);
  [[.17, .34], [.83, .34]].forEach(([x, s]) => t.motif(W*x, H*.94, H*s)); t.motif(W/2, H*.95, H*.66);
  return cv;
}
