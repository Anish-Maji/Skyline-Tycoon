"use strict";
/* ================= APP ================= */
const $ = id => document.getElementById(id);
const app = {mode:null, setup:null, pickSeat:null, s:null, me:null, db:null, user:null, code:null, unsub:null, writing:false, readOnly:false, sel:-1, lastRoll:-1, lastCard:-1, lastOwnCount:0, lastStatus:null, loadTimer:null, popKey:null, popDismissed:null};
const esc = v => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
function store(k, v){ try{ if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch(e){} }
function load(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
let toastT = null;
function toast(m){ const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
const PIPS = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
function setDie(el, v){ el.innerHTML = ""; for (let k = 0; k < 9; k++){ const i = document.createElement("i"); if (PIPS[v].includes(k)) i.className = "on"; el.appendChild(i); } }
function isHost(){ return app.mode === "online" && app.s && app.s.host === app.me; }
/* Online, one browser plays the bots: the host's, or if the host has left, the first player still in the game */
function activeHumans(s){ return s.players.filter(p => !p.bot && !p.bankrupt && !p.left); }
function isDriver(){ if (app.mode !== "online" || !app.s) return false; const h = activeHumans(app.s); const host = h.find(p => p.id === app.s.host); return (host || h[0] || {}).id === app.me; }
function canControl(p){ if (!p || app.s.status !== "playing") return false; if (app.mode === "offline") return !p.bot; return !app.readOnly && p.id === app.me && !p.bot; }

function setState(s, opts){
  applyLayout(s.layout);   // this game's city order and prices
  const prev = app.s; app.s = s; board.setState(s, opts);
  /* money animation for purchases and buyouts (not when loading a game) */
  /* Every payment since the last state gets its cash stack, one after another (s.txs keeps the last few) */
  const seq = s.txSeq || (s.tx ? s.tx.seq : 0);
  if ((opts && opts.reset) || !prev || app.lastTx == null) app.lastTx = seq;
  else if (seq > app.lastTx){
    const ix = id => id == null ? -1 : s.players.findIndex(p => p.id === id);
    (s.txs || [s.tx]).filter(t => t && t.seq > app.lastTx).forEach(t => board.moneyFly(ix(t.from), ix(t.to), t.amt));
    app.lastTx = seq;
  }
  if (s.status === "playing" && s.rollId === 0 && (!prev || prev.status !== "playing" || (opts && opts.reset))){ board.celebrate(s.festivals);
    if (Date.now() - (s.moveAt || 0) < 15000){ if (celebrationOf(s)) showPartyCard(s); else showFirstCard(s); } }   // a game that just started (not one reloaded later): show who goes first
  if (prev && !(opts && opts.reset) && s.expo != null && s.expo !== prev.expo) board.celebrate([s.expo], "GRAND EXPO!");   // the Expo's own flags go up   // a new game begins: festival flags pop up
  if (s.status === "playing" || s.status === "over"){
    if (prev && s.rollId !== app.lastRoll && app.lastRoll !== -1){ sfx("dice"); const d1 = $("d1"), d2 = $("d2"); d1.classList.remove("roll"); d2.classList.remove("roll"); void d1.offsetWidth; d1.classList.add("roll"); d2.classList.add("roll"); }
    const oc = Object.keys(s.own).length; if (prev && oc > app.lastOwnCount) sfx("buy");
    if (prev && !(opts && opts.reset)) newFullSets(prev, s).forEach(b => bannerQ.push(b));
    if (s.card && s.card.seq !== app.lastCard){ app.lastCard = s.card.seq; showCard(Object.assign({}, s.card)); }
    /* "Not enough money" moments that don't wait for anyone (engine poorAlert): the band for every player */
    if (!prev || (opts && opts.reset)) app.lastAlert = s.alert ? s.alert.seq : null;
    else if (s.alert && s.alert.seq !== app.lastAlert){ app.lastAlert = s.alert.seq; const a = s.alert; alertQ.push(poorText(s, a.pid, a.k, a.tile, a.why)); }
    /* "Nothing to build here" notes (engine noBuildNotice), only for the player they are about, once the walk is over */
    if (!prev || (opts && opts.reset)) app.lastNotice = s.notice ? s.notice.seq : null;   // a game loaded or started: old notes stay quiet
    else if (s.notice && s.notice.seq !== app.lastNotice){ app.lastNotice = s.notice.seq;
      const who = byId(s, s.notice.pid), mine = app.mode === "online" ? s.notice.pid === app.me : who && !who.bot; if (mine) noticeQ.push(s.notice.msg); }
    if (prev && s.status === "over" && app.lastStatus !== "over") sfx("win");
    app.lastOwnCount = oc; app.lastRoll = s.rollId; app.lastStatus = s.status;
  }
  if (!prev || (opts && opts.reset)){ Object.values(heldRows).forEach(r => { r.innerHTML = ""; }); renderHeld(true); }   // a game loaded or started: its icons are simply there
  render(); scheduleBot();
}
let cardT = null;
/* The Chance card that pops up in the middle for everyone, whoever drew it:
   a ribbon with the card name, its picture, the text, and who drew it. Colored by kind: Boost, Setback or World event.
   It closes by itself after CARD_SHOW_MS, or when tapped. */
const CARD_SHOW_MS = 4200, CARD_AFTER_MS = 350;   // how long the card stays, and the pause after the character lands
/* True while a Chance card is waiting to show or is on screen. The next move waits for it. */
let cardOpen = false;
const cardBusy = () => cardOpen || bannerOpen || partyOpen || firstOpen || landingBusy() || Date.now() < poorUI.until || alertQ.length > 0;   // and the "not enough money" band
/* ---------- Festival greeting ----------
   A game that celebrates a festival opens with a card: the festival's picture, its greeting and the host cities. It stays
   PARTY_CARD_MS (or until tapped), then the FIRST MOVE card follows. The first roll waits for both. */
const PARTY_CARD_MS = 5200; let partyOpen = false, partyT = null;
function showPartyCard(s){
  const party = celebrationOf(s), el = $("partyCard"), W = innerWidth <= 640 ? 230 : 290; if (!party) return showFirstCard(s);
  /* the festival's first color that is dark enough for white text */
  const light = c => { const v = parseInt(c.slice(1), 16); return (.299*(v >> 16) + .587*((v >> 8) & 255) + .114*(v & 255))/255; };
  $("pcCard").style.setProperty("--pc", party.colors.find(c => light(c) < .58) || party.colors[0]);
  const pic = $("pcPic"); pic.innerHTML = ""; pic.appendChild(celebrationArt(party, W, Math.round(W*.62)));
  $("pcTitle").textContent = party.greeting; $("pcText").textContent = `${regionCities(party.region)} host the celebrations. They cost more and earn more rent.`;
  partyOpen = true; el.hidden = false; el.classList.remove("show", "leaving"); void el.offsetWidth; el.classList.add("show"); sfx("festival");
  const close = () => { if (!partyOpen || el.classList.contains("leaving")) return; clearTimeout(partyT); el.classList.add("leaving");
    setTimeout(() => { el.hidden = true; el.classList.remove("show", "leaving"); partyOpen = false;
      if (app.s && app.s.status === "playing" && app.s.rollId === 0 && celebrationOf(app.s)) showFirstCard(app.s); else { render(); scheduleBot(); } }, 320); };   // not if they left meanwhile
  el.onclick = close; clearTimeout(partyT); partyT = setTimeout(close, PARTY_CARD_MS);
}
/* ---------- Who goes first ----------
   When a game starts, a card in the starting player's color pops up with their character and name, with stars and
   confetti around it. It stays FIRST_CARD_MS (or until tapped) and the first roll waits for it. */
const FIRST_CARD_MS = 3200; let firstOpen = false, firstT = null;
function showFirstCard(s){
  const p = s.players[s.turn]; if (!p) return;
  const el = $("firstCard"), card = $("fcCard"), pic = $("fcPic"), fx = $("fcFx"), B = innerWidth <= 640 ? 110 : 150;
  card.style.setProperty("--pc", p.color);
  pic.innerHTML = ""; pic.appendChild(tycoonArt.liveCanvas(B, B, (c, t) => drawTycoon(c, B/2, B/2 + B*1.3, B*1.6, p.look ?? s.turn, {facing:"right", t})));
  $("fcName").textContent = app.mode === "online" && p.id === app.me ? "YOU" : p.name.toUpperCase();
  /* stars and confetti dots around the card, each popping in a little after the card */
  /* positions in % of the card from its middle: a big star and a small one at the top right, one at the bottom left */
  const STARS = [[44, -44, 1.3, "#ffb21a"], [56, -20, .7, "#ffb21a"], [-50, 38, 1, "#ffb21a"]], DOTS = [[30, -54, "#ff5d8f"], [22, -46, "#4fc3f7"], [58, -40, "#8bd450"], [60, -6, "#4fc3f7"], [-58, 26, "#ff5d8f"], [-44, 22, "#4fc3f7"], [-38, 52, "#8bd450"], [-60, 48, "#ff5d8f"]];
  fx.innerHTML = STARS.map(([x, y, sc, c], n) => `<svg class="fc-star" style="left:calc(50% + ${x}%);top:calc(50% + ${y}%);--s:${sc};--c:${c};animation-delay:${.25 + n*.12}s" viewBox="0 0 40 40"><path d="M20 2l5.3 11.6 12.7 1.4-9.5 8.6 2.7 12.5L20 29.8 8.8 36.1l2.7-12.5L2 15l12.7-1.4z"/></svg>`).join("")
    + DOTS.map(([x, y, c], n) => `<i class="fc-dot" style="left:calc(50% + ${x}%);top:calc(50% + ${y}%);--c:${c};animation-delay:${.3 + n*.06}s"></i>`).join("");
  firstOpen = true; el.hidden = false; el.classList.remove("show", "leaving"); void el.offsetWidth; el.classList.add("show"); sfx("card");
  const close = () => { if (!firstOpen) return; clearTimeout(firstT); el.classList.add("leaving");
    setTimeout(() => { el.hidden = true; el.classList.remove("show", "leaving"); pic.innerHTML = ""; firstOpen = false; render(); scheduleBot(); }, 320); };
  el.onclick = close; clearTimeout(firstT); firstT = setTimeout(close, FIRST_CARD_MS);
}   // landingBusy: a landing sound with wait:true is still playing (audio.js)
/* ---------- Full set banner ----------
   When a player comes to own every city of a color, a wide band in that color sweeps across the board:
   FULL SET, who and which region, and that rent there is now doubled. It waits for the walk, the building pop,
   the cash stack and any Chance card, stays SET_BANNER_MS, and the next move waits for it. */
const SET_BANNER_MS = 2800;
const bannerQ = []; let bannerOpen = false;
const noticeQ = [];   // short notes for you (e.g. why nothing can be built), shown as a toast when the board is still
setInterval(() => { if (noticeQ.length && !board.busy() && !cardOpen && !bannerOpen) toast(noticeQ.shift()); }, 200);
function fullSets(s){ const out = {}; REGIONS.forEach(r => { const tiles = TILES.map((t, i) => t.g === r.id ? i : -1).filter(i => i >= 0);
  const o = s.own[tiles[0]] && s.own[tiles[0]].o; if (o && tiles.every(i => s.own[i] && s.own[i].o === o)) out[r.id] = o; }); return out; }
function newFullSets(prev, s){ const a = fullSets(prev), b = fullSets(s); return Object.keys(b).filter(g => a[g] !== b[g]).map(g => ({g, pid:b[g]})); }
setInterval(() => {
  if (bannerOpen || !bannerQ.length || cardOpen || board.busy()) return;
  const b = bannerQ.shift(), s = app.s, who = s && byId(s, b.pid), r = region(b.g); if (!who || !r) return;
  bannerOpen = true; const el = $("setBanner");
  el.style.setProperty("--sc", GROUPS[r.id].color); el.style.setProperty("--pc", who.color);
  $("sbSub").textContent = `${app.mode === "online" && who.id === app.me ? "You own" : who.name + " owns"} all of ${r.name} · rent doubled`;
  el.hidden = false; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show"); sfx("fullset");
  setTimeout(() => { el.hidden = true; el.classList.remove("show"); bannerOpen = false; render(); scheduleBot(); }, SET_BANNER_MS);
}, 150);
function showCard(card, waited){
  cardOpen = true;
  /* Wait until the dice are gone and the character is standing on the Chance tile, then a short beat (CARD_AFTER_MS).
     The 15 s limit is only a safety net. */
  waited = waited || 0;
  if (board.busy(true) && waited < 15000){ clearTimeout(cardT); cardT = setTimeout(() => showCard(card, waited + 100), 100); return; }
  if (!card.ready && waited < 15000){ card.ready = true; clearTimeout(cardT); cardT = setTimeout(() => showCard(card, waited + CARD_AFTER_MS), CARD_AFTER_MS); return; }
  const K = CARD_KINDS[card.kind] || {label:"Chance", color:"#f0582f"}, C = CARDS.find(x => x.id === card.id) || {};
  const el = $("card"), who = app.s && byId(app.s, card.pid);
  el.style.setProperty("--kc", K.color);
  $("cardTitle").textContent = (card.title || C.title || "Chance").toUpperCase();
  $("cardText").textContent = C.text || card.text;
  $("cardKind").textContent = "Chance · " + K.label;
  $("cardWho").textContent = who ? (app.mode === "online" && who.id === app.me ? "You drew this" : who.name + " drew this") : "";
  $("cardWho").style.setProperty("--pc", who ? who.color : "transparent");
  const art = $("cardArt"); art.innerHTML = ""; art.appendChild(chanceArt(card.id, K.color));
  sfx("card"); el.hidden = false; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  clearTimeout(cardT); cardT = setTimeout(hideCard, CARD_SHOW_MS);
}
board.holdMoney(() => cardOpen);   // a Chance card goes first, then the cash stack
board.holdChase(() => cardOpen);   // the Storm warning card first, then the dog chases the player to Lost Island
function hideCard(){ clearTimeout(cardT); $("card").hidden = true; if (cardOpen){ cardOpen = false; render(); scheduleBot(); } }
$("card").onclick = hideCard;

/* " · auto move in 12s" when an online player is about to run out of time */
function turnClock(s){ if (app.mode !== "online" || s.status !== "playing" || chancePickMs(s)) return ""; const left = idleLeft(s); return left == null || left >= 15000 ? "" : left > 0 ? ` · auto move in ${Math.ceil(left/1000)}s` : " · auto move soon"; }
/* Whose turn the screen shows. The engine passes the turn on as soon as a move is decided, but while that move is still
   playing out on the board (dice, walk, cash stack, building) the player who rolled stays highlighted. Same rule as the board. */
function shownTurn(s){
  const i = s.roller ? s.players.findIndex(p => p.id === s.roller && !p.bankrupt) : -1;
  return i >= 0 && i !== s.turn && s.status === "playing" && board.busy() ? i : s.turn;
}
function turnText(s){ const p = s.players[shownTurn(s)]; return `${p.name}'s turn${p.jail && shownTurn(s) === s.turn ? " · on Lost Island" : ""}${shownTurn(s) === s.turn ? turnClock(s) : ""}`; }
setInterval(() => { if (app.mode === "online" && app.s && app.s.status === "playing") $("turnline").textContent = turnText(app.s); }, 1000);
function render(){
  const s = app.s; if (!s) return;
  setDie($("d1"), s.dice[0]); setDie($("d2"), s.dice[1]); $("d1").parentNode.setAttribute("aria-label", `Dice: ${s.dice[0]} and ${s.dice[1]}`);
  const cur = s.players[s.turn];
  $("turnline").textContent = s.status === "demo" ? "Demo board" : s.status === "over" ? "Game over" : s.status === "lobby" ? "Waiting in lobby" : turnText(s);
  renderPlayers(); renderActions(); syncPopup(); board.think(thinkingText(s));
  $("roomChip").hidden = app.mode !== "online"; if (app.mode === "online") $("roomChip").textContent = "Room " + app.code;
  if (s.status === "over" && app.mode) showOver();
}
/* What the current player is deciding, shown in a thought bubble over their head so everyone can follow along */
const THINKING = {buy:"Thinking about buying", upgrade:"Thinking about building", takeover:"Thinking about a buyout",
  expo:"Picking an Expo city", freebuild:"Picking a city to build", forcebuy:"Picking a city to buy", demolish:"Picking a building to knock down", quake:"Picking a city to shake down", blackout:"Picking a city to black out", gift:"Picking who gets a city", debt:"Working out how to pay"};
function thinkingText(s){
  if (s.status !== "playing") return null;
  if (s.phase === "fly") return "Picking where to fly";
  return s.phase === "act" && s.pending ? THINKING[s.pending.k] || null : null;
}
/* Corner panels, in seat order: top-left, top-right, bottom-right, bottom-left. Each seat's money pile sits next to its panel. */
const CORNERS = ["tl", "tr", "br", "bl"];
function renderPlayers(){
  const s = app.s, box = $("players"); box.innerHTML = "";
  s.players.forEach((p, idx) => {
    const corner = CORNERS[idx % 4], d = document.createElement("div");
    d.className = `cp ${corner}` + (idx === shownTurn(s) && s.status === "playing" ? " turn" : "") + (p.bankrupt ? " out" : ""); d.style.setProperty("--pc", p.color);
    const tag = p.bot ? "Bot" : (app.mode === "online" && p.id === app.me ? "You" : "");
    const props = owned(s, p.id).length;
    const av = document.createElement("div"); av.className = "cp-av";
    const size = innerWidth <= 640 ? 46 : 68, facing = corner === "tl" || corner === "bl" ? "right" : "left";
    /* the picture fills the whole box (82 tall on desktop, 46 square on phones) with the face in the middle */
    const avH = innerWidth <= 640 ? 46 : 82, avScale = innerWidth <= 640 ? 1.6 : 1.78, avLift = innerWidth <= 640 ? 1.3 : 1.38;
    av.appendChild(tycoonArt.liveCanvas(size, avH, (c, t) => drawTycoon(c, size/2, avH/2 + size*avLift, size*avScale, p.look ?? idx, {facing, t:t + idx*1.3})));
    d.appendChild(av);
    if (canThrowAt(idx)){ av.classList.add("throwable"); av.title = `Throw a tomato at ${p.name}`; av.setAttribute("role", "button"); av.tabIndex = 0;
      av.onclick = () => throwTomato(idx); av.onkeydown = e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); throwTomato(idx); } }; }
    const info = document.createElement("div"); info.className = "cp-info";
    info.innerHTML = `<div class="cp-name"></div><div class="cp-cash"></div><div class="cp-sub">${tag ? tag + " · " : ""}${props} ${props === 1 ? "property" : "properties"}${!p.laps && s.status === "playing" ? " · first lap" : ""}</div>`;
    info.querySelector(".cp-name").textContent = p.name; info.querySelector(".cp-cash").textContent = p.bankrupt ? "Out" : moneyFull(shownCash(idx));
    if (isHost() && s.status === "playing" && !p.bankrupt && p.id !== app.me){
      const b = document.createElement("button"); b.className = "mini"; b.textContent = "Remove";
      b.onclick = () => { if (b.dataset.confirm){ dispatch({t:"remove", pid:p.id}, true); } else { b.dataset.confirm = "1"; b.textContent = "Confirm remove"; setTimeout(() => { b.textContent = "Remove"; delete b.dataset.confirm; }, 3000); } };
      const row = document.createElement("div"); row.className = "cp-act"; row.appendChild(b); info.appendChild(row);
    }
    d.appendChild(info);
    /* the panel and the icons of what they hold: under the panel, or above it for the two bottom panels */
    const slot = document.createElement("div"); slot.className = "cp-slot " + corner; const row = heldRow(p.id); slot.append(d, row); box.appendChild(slot);
    if (idx === throwerIdx()) row.appendChild(reactBtn); else if (reactBtn.parentNode === row) reactBtn.remove();
  });
  if (reactFrom >= 0 && reactFrom !== throwerIdx()) closeReact();   // offline, it's someone else's turn now
  fitCash();
}
/* ---------- What each player holds ----------
   Small icons (HELD_ICONS in cards.js) by each corner panel: Shield, Escape card, Tax exemption and Flight. An icon pops in
   once the board is still and the Chance card has closed (so it never gives the card away), and shrinks away once used.
   The rows are kept between renders, so the animations aren't cut off. */
const heldRows = {};   // player id -> its row of icons
function heldRow(id){ if (!heldRows[id]){ const r = heldRows[id] = document.createElement("div"); r.className = "cp-held"; } return heldRows[id]; }
function renderHeld(instant){
  const s = app.s; if (!s || !s.players) return;
  const anim = (el, frames, ms) => instant || reducedMotion.matches || !el.isConnected ? null : el.animate(frames, {duration:ms, easing:"ease-out"});
  s.players.forEach(p => { const row = heldRow(p.id);
    HELD_ICONS.forEach((h, order) => {
      const count = p.bankrupt || s.status === "lobby" ? 0 : h.n(p); let b = row.querySelector(`[data-held="${h.id}"]:not(.leaving)`);
      const was = b ? +b.dataset.count : 0; if (count === was) return;
      if (!count){ b.classList.add("leaving"); b.disabled = true;
        const a = anim(b, [{transform:"scale(1)", opacity:1}, {transform:"scale(1.3)", opacity:1, offset:.35}, {transform:"scale(0)", opacity:0}], 600); if (a) a.onfinish = a.oncancel = () => b.remove(); else b.remove(); return; }
      if (!b){ b = document.createElement("button"); b.type = "button"; b.className = "held"; b.dataset.held = h.id; b.style.order = order;
        b.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">${h.svg}</svg><i></i>`; b.onclick = () => toast(`${h.name}: ${h.does}`); row.appendChild(b); }
      b.dataset.count = count; b.querySelector("i").textContent = count > 1 ? count : "";
      b.title = `${h.name}${count > 1 ? " x" + count : ""}: ${h.does}`; b.setAttribute("aria-label", `${p.name} has ${b.title}`);
      anim(b, [{transform:"scale(0)"}, {transform:"scale(1.15)", offset:.7}, {transform:"scale(1)"}], 450);
    });
  });
}
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
setInterval(() => { if (!cardOpen && !board.busy()) renderHeld(); }, 150);
/* The cash a corner panel shows: the real cash, minus money still on its way in, plus money that hasn't left yet.
   So the payer's number drops when the cash stack starts moving, and the other player's goes up when it lands. */
function shownCash(idx){ const p = app.s.players[idx]; return p.cash + board.cashPending(idx); }
let shownKey = "";
setInterval(() => { const s = app.s; if (!s || !s.players) return; const v = s.players.map((p, i) => p.bankrupt ? "Out" : moneyFull(shownCash(i)));
  const key = v.join("|"); if (key === shownKey) return; shownKey = key;
  document.querySelectorAll("#players .cp-cash").forEach((e, i) => { if (v[i] != null) e.textContent = v[i]; }); fitCash(); }, 100);
/* ---------- Tomato throw ----------
   Tap another player's picture in their corner panel: a tomato flies from your picture in an arc and splats on theirs.
   Just for fun, no effect on the game. Online, throws go through a small side doc (sendFx, watchFx) so everyone sees them
   without touching the game state. TOMATO_COOLDOWN_MS stops spamming. */
const TOMATO_FLY_MS = 700, SPLAT_MS = 2800, TOMATO_COOLDOWN_MS = 1500;
let lastThrow = 0, fxUnsub = null, fxRun = 0;
/* who is throwing from this screen: online, me; offline, the player whose turn it is (or the first person if a bot is playing) */
function throwerIdx(){ const s = app.s; if (!s || s.status !== "playing") return -1;
  /* Everyone can throw and be hit, bankrupt players included: going broke doesn't take away the fun */
  if (app.mode === "online") return app.readOnly ? -1 : s.players.findIndex(p => p.id === app.me && !p.left);
  if (app.mode === "offline"){ const cur = s.players[s.turn]; return !cur.bot ? s.turn : s.players.findIndex(p => !p.bot); }
  return -1; }
function canThrowAt(idx){ const me = throwerIdx(), t = app.s.players[idx]; return me >= 0 && idx !== me && !!t; }
function throwTomato(toIdx){
  const from = throwerIdx(); if (from < 0 || from === toIdx || Date.now() - lastThrow < TOMATO_COOLDOWN_MS) return; lastThrow = Date.now();
  playTomato(from, toIdx);
  sendFx({from:app.s.players[from].id, to:app.s.players[toIdx].id});
}
function avatarBox(idx){ const el = document.querySelectorAll("#players .cp")[idx]; const a = el && el.querySelector(".cp-av"); return a ? a.getBoundingClientRect() : null; }
const TOMATO_SVG = `<svg viewBox="0 0 40 40"><ellipse cx="20" cy="23" rx="16" ry="14.5" fill="#e0301e"/><ellipse cx="14" cy="18" rx="5" ry="3.4" fill="#ff7a5c" opacity=".8"/>
  <path d="M20 9 l-7 2 5 1 -3 4 5 -2 3 4 1 -5 5 1 -4 -3" fill="#3f9b3a"/><rect x="19" y="5" width="2.4" height="6" rx="1" fill="#2e7a2b"/></svg>`;
const SPLAT_SVG = `<svg viewBox="0 0 100 100"><g fill="#d9301e"><path d="M50 18 C62 14 66 28 76 26 C88 24 90 40 82 46 C92 54 86 70 74 68 C72 80 58 86 50 78 C40 88 26 80 28 70 C14 70 10 54 20 48 C10 38 20 24 32 30 C34 18 44 14 50 18Z"/>
  <circle cx="88" cy="24" r="5"/><circle cx="12" cy="30" r="4"/><circle cx="90" cy="70" r="3.5"/><circle cx="16" cy="78" r="5"/><circle cx="64" cy="10" r="3"/></g>
  <g fill="#b3200f"><circle cx="44" cy="44" r="5"/><circle cx="58" cy="54" r="3.5"/><circle cx="40" cy="60" r="2.5"/></g><ellipse cx="40" cy="36" rx="9" ry="5" fill="#ff7a5c" opacity=".55"/>
  <g class="drips" fill="#d9301e"><rect x="34" y="70" width="6" height="22" rx="3"/><rect x="58" y="72" width="5" height="16" rx="2.5"/><rect x="72" y="62" width="4" height="12" rx="2"/></g></svg>`;
function playTomato(fromIdx, toIdx){
  const a = avatarBox(fromIdx), b = avatarBox(toIdx); if (!a || !b) return;
  const layer = $("fxLayer"), t = document.createElement("div"); t.className = "tomato"; t.innerHTML = TOMATO_SVG; layer.appendChild(t);
  const x0 = a.left + a.width/2, y0 = a.top + a.height/2, x1 = b.left + b.width/2, y1 = b.top + b.height/2, lift = Math.max(90, Math.abs(x1 - x0)*.22), up = Math.min(y0, y1) - lift, peak = up > 30 ? up : Math.max(y0, y1) + lift;   // arc up, or down when there is no room above
  const frames = []; for (let k = 0; k <= 12; k++){ const u = k/12, x = x0 + (x1 - x0)*u, y = (1 - u)*(1 - u)*y0 + 2*(1 - u)*u*peak + u*u*y1;
    frames.push({transform:`translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${u*540}deg) scale(${.8 + .5*Math.sin(Math.PI*u)})`}); }
  sfx("throw");
  const anim = t.animate(frames, {duration:TOMATO_FLY_MS, easing:"linear"});
  anim.onfinish = () => { t.remove(); splatOn(toIdx); };
}
function splatOn(idx){
  const b = avatarBox(idx); if (!b) return; sfx("splat");
  const s = document.createElement("div"); s.className = "splat"; s.innerHTML = SPLAT_SVG; const size = Math.max(b.width, b.height)*1.35;
  Object.assign(s.style, {left:(b.left + b.width/2 - size/2) + "px", top:(b.top + b.height/2 - size/2) + "px", width:size + "px", height:size + "px"});
  $("fxLayer").appendChild(s); setTimeout(() => s.classList.add("gone"), SPLAT_MS); setTimeout(() => s.remove(), SPLAT_MS + 500);
}
/* ---------- Just-for-fun effects online ----------
   Tomato throws {from, to} and reactions {from, say} share one small doc per room (fx/CODE). Each has its own random id,
   and a new id means a new effect. Nothing here compares times, because clocks differ between devices. */
const fxId = f => f ? f.id || f.at : null;
function sendFx(o){
  if (app.mode !== "online" || !app.db || !app.code) return;
  app.db.doc("fx/" + app.code).set(Object.assign({id:Math.random().toString(36).slice(2) + Date.now().toString(36), at:Date.now()}, o)).catch(() => {});
}
/* Plays the effects the other players send. Whatever is already in the doc when you arrive is old, so it is skipped. */
async function watchFx(code){
  if (fxUnsub){ fxUnsub(); fxUnsub = null; } const run = ++fxRun; if (!code || !app.db) return;
  const doc = app.db.doc("fx/" + code); let last, known = false;
  try{ const snap = await doc.get(); last = snap.exists ? fxId(snap.data()) : null; known = true; }catch(e){}   // couldn't look: the first one to arrive counts as old
  if (run !== fxRun || app.code !== code) return;   // left the room meanwhile
  const retry = () => { if (run !== fxRun) return; fxUnsub = null; setTimeout(() => { if (run === fxRun && app.code === code) watchFx(code); }, 15000); };   // refused or dropped: try again in 15 s
  try{ fxUnsub = doc.onSnapshot(snap => {
    const f = snap.exists ? snap.data() : null, id = fxId(f); if (!known){ known = true; last = id; return; }
    if (!f || id === last) return; last = id;
    const s = app.s; if (f.from === app.me || !s || s.status !== "playing") return;
    const a = s.players.findIndex(p => p.id === f.from), b = s.players.findIndex(p => p.id === f.to); if (a < 0) return;
    if (f.say) showReaction(a, f.say); else if (b >= 0) playTomato(a, b);
  }, retry); }catch(e){ retry(); }
}
/* ---------- Quick reactions ----------
   The smiley button next to your panel (offline: the panel of whoever can throw tomatoes) opens a small picker with the
   emojis and messages in REACTIONS (config.js). The one you tap pops up in a speech bubble by your picture for
   REACT_SHOW_MS, and everyone in the room sees it. REACT_COOLDOWN_MS stops spamming. */
const REACT_SHOW_MS = 3200, REACT_COOLDOWN_MS = 1500;
const reactBtn = document.createElement("button"), reactPop = $("reactPop");
let reactFrom = -1, lastReact = -1e9;   // who the open picker speaks for (-1: closed)
reactBtn.type = "button"; reactBtn.className = "held react-btn"; reactBtn.title = "Send a reaction";
reactBtn.setAttribute("aria-label", "Send a reaction"); reactBtn.setAttribute("aria-haspopup", "dialog"); reactBtn.setAttribute("aria-expanded", "false");
reactBtn.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="#ffd23f" stroke="#c98a12" stroke-width="1.6"/><circle cx="14.5" cy="16.5" r="2.4" fill="#3a2a1c"/><circle cx="25.5" cy="16.5" r="2.4" fill="#3a2a1c"/><path d="M12 23q8 9.500 16 0z" fill="#3a2a1c"/></svg>`;
reactBtn.onclick = () => reactFrom >= 0 ? closeReact() : openReact();
[["rp-emojis", REACTIONS.emojis], ["rp-msgs", REACTIONS.messages]].forEach(([cls, list]) => { const row = document.createElement("div"); row.className = cls;
  list.forEach(say => { const b = document.createElement("button"); b.type = "button"; b.textContent = say; b.onclick = () => react(say); row.appendChild(b); }); reactPop.appendChild(row); });
function openReact(){
  const from = throwerIdx(); if (from < 0 || performance.now() - lastReact < REACT_COOLDOWN_MS) return;
  reactFrom = from; reactPop.style.setProperty("--pc", app.s.players[from].color); reactPop.hidden = false; reactBtn.setAttribute("aria-expanded", "true");
  /* under the button, or above it for the two bottom panels, and always on the screen */
  const r = reactBtn.getBoundingClientRect(), w = reactPop.offsetWidth, h = reactPop.offsetHeight, up = r.top > innerHeight/2;
  reactPop.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width/2 - w/2)) + "px";
  reactPop.style.top = Math.max(10, Math.min(innerHeight - h - 10, up ? r.top - h - 8 : r.bottom + 8)) + "px";
  reactPop.querySelector("button").focus({preventScroll:true});
}
function closeReact(refocus){ if (reactFrom < 0) return; reactFrom = -1; reactPop.hidden = true; reactBtn.setAttribute("aria-expanded", "false"); if (refocus) reactBtn.focus({preventScroll:true}); }
function react(say){
  const from = reactFrom; closeReact(true);
  if (from < 0 || from !== throwerIdx() || performance.now() - lastReact < REACT_COOLDOWN_MS) return;
  lastReact = performance.now(); reactBtn.classList.add("resting"); setTimeout(() => reactBtn.classList.remove("resting"), REACT_COOLDOWN_MS);
  showReaction(from, say); sendFx({from:app.s.players[from].id, say});
}
addEventListener("pointerdown", e => { if (reactFrom >= 0 && !reactPop.contains(e.target) && !reactBtn.contains(e.target)) closeReact(); });
addEventListener("keydown", e => { if (e.key === "Escape" && reactFrom >= 0) closeReact(true); });
addEventListener("resize", () => closeReact());
/* The speech bubble by player idx's picture. Only what is in REACTIONS can show. A new one replaces their last one. */
const reactions = {};   // player index -> their bubble on screen
function showReaction(idx, say){
  const emoji = REACTIONS.emojis.includes(say), slot = document.querySelectorAll("#players .cp-slot")[idx], av = avatarBox(idx), p = app.s && app.s.players[idx];
  if (!slot || !av || !p || (!emoji && !REACTIONS.messages.includes(say))) return;
  if (reactions[idx]) reactions[idx].remove();
  const el = reactions[idx] = document.createElement("div"); el.className = "reaction" + (emoji ? " emoji" : ""); el.style.setProperty("--pc", p.color); el.textContent = say;
  $("fxLayer").appendChild(el); sfx("react");
  /* under the panel and its icons, or above them for the bottom panels. If the buttons at the bottom of a phone are in the way, it goes above them. */
  const box = slot.getBoundingClientRect(), tb = document.querySelector(".toolbar").getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, up = box.top > innerHeight/2, mid = av.left + av.width/2;
  const x = Math.max(8, Math.min(innerWidth - w - 8, mid - w/2)); let y = up ? box.top - h - 14 : box.bottom + 14;
  if (x < tb.right && x + w > tb.left && y < tb.bottom && y + h + 12 > tb.top) y = up ? tb.top - h - 14 : tb.bottom + 14;
  el.classList.add(up ? "above" : "below"); el.style.left = x + "px"; el.style.top = y + "px"; el.style.setProperty("--tail", Math.max(18, Math.min(w - 18, mid - x)) + "px");
  /* emojis also float up from the picture */
  if (emoji && !reducedMotion.matches) for (let k = 0; k < 5; k++){
    const f = document.createElement("div"); f.className = "floater"; f.textContent = say; f.style.left = mid + "px"; f.style.top = (av.top + av.height/2) + "px"; $("fxLayer").appendChild(f);
    const dx = (k - 2)*20, far = (up ? -1 : 1)*(70 + (k % 3)*22);
    f.animate([{transform:"translate(-50%,-50%) scale(.4)", opacity:0}, {transform:`translate(calc(-50% + ${dx*.5}px), calc(-50% + ${far*.3}px)) scale(1)`, opacity:1, offset:.25}, {transform:`translate(calc(-50% + ${dx}px), calc(-50% + ${far}px)) scale(.8)`, opacity:0}], {duration:1300, delay:k*90, easing:"ease-out", fill:"both"}).onfinish = () => f.remove();
  }
  setTimeout(() => el.classList.add("gone"), REACT_SHOW_MS);
  setTimeout(() => { el.remove(); if (reactions[idx] === el) delete reactions[idx]; }, REACT_SHOW_MS + 300);
}
/* Full amounts can get long: shrink a corner panel's cash text until it fits */
function fitCash(){ document.querySelectorAll(".cp-cash").forEach(e => { e.style.fontSize = ""; let f = parseFloat(getComputedStyle(e).fontSize); while (e.scrollWidth > e.clientWidth && f > 9){ f -= 1; e.style.fontSize = f + "px"; } }); }
addEventListener("resize", fitCash);
/* ---------- Chance pick timer ----------
   Free build, Force sale and Demolition can't be skipped. The player has PICK_MS to choose a city;
   then a random one from the glowing cities is picked for them. The countdown shows under the buttons. */
const PICK_MS = 50000, PICK_MS_BY = {gift:65000};   // 50 s for a Chance pick; Gift a city gets 65 s (picking a city and who gets it)
const pickTimer = {key:null, until:0};
function startPickTimer(s, k){
  const key = s.rev + ":" + k; if (pickTimer.key !== key){ pickTimer.key = key; pickTimer.until = Date.now() + (PICK_MS_BY[k] || PICK_MS); }
  const t = document.createElement("div"); t.className = "pick-timer"; t.id = "pickTimer"; $("actions").appendChild(t); tickPick();
}
function tickPick(){
  const el = $("pickTimer"), s = app.s; if (!el || !s || !s.pending || !CHANCE_PICKS[s.pending.k] || pickTimer.key !== s.rev + ":" + s.pending.k){ return; }
  const left = Math.max(0, Math.ceil((pickTimer.until - Date.now())/1000)); el.textContent = `Random pick in ${left}s`; el.classList.toggle("late", left <= 5);
  if (left <= 0 && !app.writing){ const opts = chanceOptions(s, s.players[s.turn], s.pending.k); pickTimer.key = "done"; if (opts.length) dispatch({t:s.pending.k, tile:opts[Math.floor(Math.random()*opts.length)]}); else dispatch({t:"skip"}); }
}
setInterval(tickPick, 250);
function btn(label, onclick, cls){ const b = document.createElement("button"); b.className = "btn " + (cls||""); b.textContent = label; b.onclick = onclick; return b; }
/* The middle of the board: the turn line, a speech bubble with a prompt for the player whose move it is, and the buttons.
   The news log (who bought what, who paid rent) is not shown here. */
function renderActions(){
  const s = app.s, box = $("actions"); box.innerHTML = ""; board.setSelectable(null); hideDebt();
  const tell = t => { $("bubble").textContent = t; };
  tell("");
  if (s.status === "demo"){ tell("Pick a mode to start playing."); box.appendChild(btn("Play", showHome, "big")); return; }
  if (s.status === "over"){ const w = byId(s, s.winner); tell(w ? `${w.name} wins. ${s.winReason}.` : "Game over."); box.appendChild(btn("Back to menu", leaveGame, "big")); return; }
  if (s.status !== "playing") return;
  const p = s.players[s.turn];
  if (s.phase === "act" && s.pending && s.pending.k === "debt"){
    if (canControl(p) && !board.busy() && !app.writing){ tell(`Raise ${money(s.pending.amt)} by selling property.`); showDebt(s, p); }
    else tell(`${p.name} is selling property to pay ${money(s.pending.amt)}.`);
    return;
  }
  if (!canControl(p)){
    if (app.mode === "online" && app.readOnly) tell("You're watching. Ask the room owner for edit access to play.");
    return;
  }
  if (board.busy() || app.writing || cardBusy()) return;
  if (s.phase === "roll"){
    if (p.jail && !p.passes){ tell(`Stranded on Lost Island (try ${p.jail} of 3). Roll doubles or pay ${money(BAIL)} for a boat.`); box.appendChild(btn("Roll for doubles", () => dispatch({t:"roll"}))); if (p.cash >= BAIL) box.appendChild(btn(`Pay ${money(BAIL)}`, () => dispatch({t:"bail"}), "ghost")); }
    else { if (s.freed === p.id) tell("Your escape card got you off Lost Island. Roll the dice."); else if (s.doubles) tell("Doubles! Roll again."); box.appendChild(btn("Roll dice", () => dispatch({t:"roll"}), "big")); }
  } else if (s.phase === "fly"){
    tell("Flight ready. Tap a tile or pick one here.");
    board.setSelectable(new Set(TILES.map((t, i) => i).filter(i => i !== 24 && i !== 8)));
    const sl = document.createElement("select"); sl.id = "flySel"; sl.setAttribute("aria-label", "Destination");
    TILES.forEach((t, i) => { if (i === 24 || i === 8) return; const o = document.createElement("option"); o.value = i; o.textContent = t.name + (s.own[i] ? ` (${byId(s, s.own[i].o).name})` : t.price ? ` · ${money(t.price)}` : ""); sl.appendChild(o); });
    box.appendChild(sl); box.appendChild(btn("Fly", () => dispatch({t:"fly", tile:+sl.value}))); box.appendChild(btn("Skip", () => dispatch({t:"noFly"}), "ghost"));
  } else if (s.phase === "act" && s.pending){
    const k = s.pending.k;
    if (k === "expo"){
      tell("Host the Grand Expo. Pick a city to double its rent. Festival cities can't host it.");
      const mine = expoOptions(s, p); board.setSelectable(new Set(mine));
      const sl = document.createElement("select"); sl.id = "expoSel"; sl.setAttribute("aria-label", "Expo city");
      mine.forEach(j => { const o = document.createElement("option"); o.value = j; o.textContent = `${TILES[j].name} · ${money(rentOf(s, j))}`; sl.appendChild(o); });
      box.appendChild(sl); box.appendChild(btn("Host here", () => dispatch({t:"expo", tile:+sl.value})));
    } else if (k === "gift"){
      /* Gift a city: pick one of your cities (tap it or use the list), then tap the player who gets it */
      const opts = giftOptions(s, p).sort((a, b) => tileValue(a, s.own[a]) - tileValue(b, s.own[b])); board.setSelectable(new Set(opts));
      tell("Gift a city. Pick one of your cities, then tap who gets it.");
      const sl = document.createElement("select"); sl.id = "giftSel"; sl.setAttribute("aria-label", "City to give away");
      opts.forEach(j => { const o = document.createElement("option"); o.value = j; o.textContent = `${TILES[j].name} · ${levelName(s.own[j].l, j)}`; sl.appendChild(o); });
      box.appendChild(sl);
      giftTargets(s, p).forEach(o => { const b = btn("Give to " + o.name, () => dispatch({t:"gift", tile:+sl.value, to:o.id})); b.classList.add("gift-to"); b.style.setProperty("--pc", o.color); box.appendChild(b); });
      startPickTimer(s, "gift");
    } else if (k === "quake"){
      const opts = quakeOptions(s, p); board.setSelectable(new Set(opts));
      tell(("Earthquake. Tap a glowing rival city to wipe it out. It goes back to the market. " + shieldNote(s, p)).trim());
      const sl = document.createElement("select"); sl.setAttribute("aria-label", "City to wipe out");
      opts.forEach(j => { const st = s.own[j], o = document.createElement("option"); o.value = j; o.textContent = `${TILES[j].name} · ${byId(s, st.o).name} · ${levelName(st.l, j)}`; sl.appendChild(o); });
      box.appendChild(sl); box.appendChild(btn("Wipe out", () => dispatch({t:"quake", tile:+sl.value}))); startPickTimer(s, "quake");
    } else if (k === "demolish"){
      const opts = demolishOptions(s, p); board.setSelectable(new Set(opts));
      tell(("Demolition. Tap a glowing rival city to knock its building down one level. " + shieldNote(s, p)).trim());
      const sl = document.createElement("select"); sl.setAttribute("aria-label", "Building to knock down");
      opts.forEach(j => { const st = s.own[j], o = document.createElement("option"); o.value = j; o.textContent = `${TILES[j].name} · ${byId(s, st.o).name} · ${levelName(st.l, j)}`; sl.appendChild(o); });
      box.appendChild(sl); box.appendChild(btn("Knock down", () => dispatch({t:"demolish", tile:+sl.value}))); startPickTimer(s, "demolish");
    } else if (k === "blackout"){
      /* the list starts with the highest rent, since that city loses the most */
      const opts = blackoutOptions(s, p).sort((a, b) => rentOf(s, b) - rentOf(s, a)); board.setSelectable(new Set(opts));
      tell((`Blackout. Tap a glowing rival city. It collects no rent for ${EVENT_ROUNDS} rounds. ` + shieldNote(s, p)).trim());
      const sl = document.createElement("select"); sl.setAttribute("aria-label", "City to black out");
      opts.forEach(j => { const st = s.own[j], o = document.createElement("option"); o.value = j; o.textContent = `${TILES[j].name} · ${money(rentOf(s, j))} · ${byId(s, st.o).name}`; sl.appendChild(o); });
      box.appendChild(sl); box.appendChild(btn("Cut the power", () => dispatch({t:"blackout", tile:+sl.value}))); startPickTimer(s, "blackout");
    } else if (k === "freebuild" || k === "forcebuy"){
      const free = k === "freebuild", opts = free ? freeBuildOptions(s, p) : forceSaleOptions(s, p); board.setSelectable(new Set(opts));
      tell(free ? "Free build. Pick one of your cities to grow by one level." : ("Force sale. Pick a rival city to buy at its normal value. " + shieldNote(s, p)).trim());
      const sl = document.createElement("select"); sl.setAttribute("aria-label", free ? "City to build in" : "City to buy");
      opts.forEach(j => { const st = s.own[j], o = document.createElement("option"); o.value = j;
        o.textContent = free ? `${TILES[j].name} · ${levelName(st.l + 1, j)}` : `${TILES[j].name} · ${byId(s, st.o).name} · ${money(tileValue(j, st))}`; sl.appendChild(o); });
      box.appendChild(sl); box.appendChild(btn(free ? "Build free" : "Buy", () => dispatch({t:k, tile:+sl.value}))); startPickTimer(s, k);
    } else {
      /* buy, build or buyout: the city card or the beach card opens by itself (syncPopup), so no buttons here */
    }
  }
}
/* ---------- Not enough money ----------
   A red alert flashes first, then the sell card. Tags on the board show what each property sells for;
   tap a tag or the tile to select it. The card adds up cash plus the selected sales against the money needed. */
const DEBT_TEXT = {rent:"pay rent", tax:"pay tax", fine:"pay the fine", boat:"pay for the boat"};
const debtUI = {id:null, sel:new Set(), until:0, timer:null};
function debtId(s){ const d = s.pending; return [s.turn, d.amt, d.why, s.moveSeq, s.cardSeq, s.rollId].join(":"); }
function showDebt(s, p){
  const d = s.pending, id = debtId(s), now = performance.now();
  if (debtUI.id !== id){ debtUI.id = id; debtUI.sel = new Set(); debtUI.until = now + 1900;
    showAlert(poorText(s, p.id, "debt", null, d.why), 1900); }
  const mine = owned(s, p.id); debtUI.sel.forEach(i => { if (!mine.includes(i)) debtUI.sel.delete(i); });
  clearTimeout(debtUI.timer);
  if (now < debtUI.until){ debtUI.timer = setTimeout(render, debtUI.until - now + 20); return; }
  $("alertBand").hidden = true;
  board.setSelectable(new Set(mine)); $("hub").classList.add("dimmed");
  const sale = [...debtUI.sel].reduce((a, i) => a + saleValue(s, i), 0), left = p.cash + sale - d.amt;
  $("dNeed").textContent = money(d.amt); $("dCash").textContent = moneyFull(p.cash); $("dSale").textContent = sale ? "+" + money(sale) : money(0);
  $("dLeftK").textContent = left >= 0 ? "Left after paying" : "Still short"; $("dLeft").textContent = moneyFull(Math.abs(left)); $("dLeft").className = left >= 0 ? "ok" : "short";
  $("dMsg").textContent = `You don't have enough money to ${DEBT_TEXT[d.why] || "pay"}. Sell your property.`;
  $("dSell").disabled = !debtUI.sel.size; $("dSell").textContent = debtUI.sel.size ? `Sell ${debtUI.sel.size} for ${money(sale)}` : "Sell";
  $("dSell").onclick = () => dispatch({t:"sell", tiles:[...debtUI.sel]});
  $("dAuto").onclick = () => dispatch({t:"autosell"});
  const bk = $("dBankrupt"); bk.textContent = "Bankrupt"; delete bk.dataset.confirm;
  bk.onclick = () => { if (bk.dataset.confirm) dispatch({t:"bankrupt"}); else { bk.dataset.confirm = "1"; bk.textContent = "Tap again to confirm"; setTimeout(() => { if (bk.isConnected){ bk.textContent = "Bankrupt"; delete bk.dataset.confirm; } }, 3000); } };
  $("debt").hidden = false; placeSellTags(s, p);
}
function placeSellTags(s, p){
  const box = $("sellTags"); box.innerHTML = "";
  owned(s, p.id).forEach(i => {
    const [x, y] = board.screenOf(i), b = document.createElement("button");
    b.className = "selltag" + (debtUI.sel.has(i) ? " on" : ""); b.style.left = x + "px"; b.style.top = y + "px";
    b.setAttribute("aria-pressed", String(debtUI.sel.has(i))); b.setAttribute("aria-label", `Sell ${TILES[i].name} for ${money(saleValue(s, i))}`);
    b.innerHTML = `<span class="box"></span><span></span><span class="nm"></span>`; b.children[1].textContent = money(saleValue(s, i)); b.children[2].textContent = TILES[i].name;
    b.onclick = () => toggleSell(i); box.appendChild(b);
  });
  /* a tag that would sit on the sell card moves up to just above it (its city name still says which one), then nudge tags up until none overlap */
  const card = $("debt").hidden ? null : $("debt").getBoundingClientRect(), host = box.getBoundingClientRect(), placed = card ? [card] : [];
  [...box.children].sort((a, b) => parseFloat(b.style.top) - parseFloat(a.style.top)).forEach(t => {
    if (card){ const r = t.getBoundingClientRect(); if (r.left < card.right && card.left < r.right && r.top < card.bottom && card.top < r.bottom) t.style.top = (card.top - host.top - 20) + "px"; }   // 20: 6px gap plus the 14px the card is still rising
    for (let k = 0; k < 8; k++){ const r = t.getBoundingClientRect(); if (!placed.some(q => r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom)) break; t.style.top = (parseFloat(t.style.top) - r.height - 6) + "px"; }
    placed.push(t.getBoundingClientRect());
  });
}
function toggleSell(i){ if (debtUI.sel.has(i)) debtUI.sel.delete(i); else debtUI.sel.add(i); sfx("hop"); render(); }
function hideDebt(){ $("debt").hidden = true; $("sellTags").innerHTML = ""; $("hub").classList.remove("dimmed"); if (!(app.s && app.s.pending && app.s.pending.k === "debt")){ $("alertBand").hidden = true; debtUI.id = null; } }
addEventListener("resize", () => { if (!$("debt").hidden) render(); });

/* ============ Build popup (level cards) ============ */
const pop = {sel:1};
/* The big "not enough money" band across the board, also used before the sell card when a player is short */
const ALERT_MS = 1900;
const poorUI = {key:null, until:0, timer:null};
function showAlert(text, ms, then){
  const b = $("alertBand"); $("alertText").textContent = text; b.hidden = false; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show"); sfx("crash");
  poorUI.until = Date.now() + ms; clearTimeout(poorUI.timer); poorUI.timer = setTimeout(() => { b.hidden = true; if (then) then(); render(); scheduleBot(); }, ms);
}
/* The band's words: "YOU DON'T ..." for yourself, "RIYA DOESN'T ..." for anyone else (and on a shared screen with
   several people, always the name), so every player sees what happened to whom. */
function isYou(s, p){ return app.mode === "online" ? p.id === app.me : !p.bot && s.players.filter(q => !q.bot).length === 1; }
function poorText(s, pid, k, tile, why){
  const p = byId(s, pid) || {name:"Someone"}, subj = isYou(s, p) ? "YOU DON'T" : `${p.name.toUpperCase()} DOESN'T`;
  if (k === "pay" || k === "debt") return `${subj} HAVE ENOUGH MONEY TO ${(DEBT_TEXT[why] || "pay").toUpperCase()}`;
  const t = TILES[tile] || {}; return `${subj} HAVE ENOUGH MONEY TO ${k === "takeover" ? "BUY OUT" : "BUY"} THIS ${t.type === "beach" ? "BEACH" : "CITY"}`;
}
/* Everyone else watching: the same band, with the name, while that player's turn moves on (or they sell). Once per moment. */
const watchUI = {key:null};
function watchPoor(s, p){
  if (!p || s.phase !== "act" || !s.pending || canControl(p) || board.busy()) return;
  const k = s.pending.k; let key = null, text = null;
  if (k === "buy" || k === "takeover"){ const t = TILES[s.pending.tile], need = k === "takeover" ? s.pending.cost : t.price;
    if (need > p.cash){ key = s.rev + ":" + k; text = poorText(s, p.id, k, s.pending.tile); } }
  else if (k === "debt"){ key = "debt:" + debtId(s); text = poorText(s, p.id, "debt", null, s.pending.why); }
  if (key && watchUI.key !== key && Date.now() > poorUI.until){ watchUI.key = key; showAlert(text, ALERT_MS); }
}
/* Not-enough-money moments that don't wait for anyone (bots, automatic sales): the engine's s.alert, shown to all */
const alertQ = [];
setInterval(() => { if (alertQ.length && !board.busy() && !cardOpen && !bannerOpen && Date.now() > poorUI.until) showAlert(alertQ.shift(), ALERT_MS); }, 200);
function syncPopup(){
  const s = app.s, m = $("bmodal"); if (m.classList.contains("leaving")) return;
  const p = s && s.status === "playing" ? s.players[s.turn] : null;
  watchPoor(s, p);
  const ok = p && canControl(p) && s.phase === "act" && s.pending && ["buy","upgrade","takeover"].includes(s.pending.k) && !board.busy() && !app.writing;
  if (!ok){ m.hidden = true; app.popKey = null; return; }
  const key = s.rev + ":" + s.pending.k;
  if (app.popDismissed === key) { m.hidden = true; return; }
  if (app.popKey === key && !m.hidden) return;
  /* Can not afford it (a city, a beach or a buyout): the blue "not enough money" band says so, then the turn simply moves on, no locked card */
  const k = s.pending.k, t = TILES[s.pending.tile], need = k === "takeover" ? s.pending.cost : k === "buy" ? t.price : 0;
  if (need > p.cash && poorUI.key !== key){ poorUI.key = key;
    const after = () => { const c = app.s; if (c && c.rev + ":" + (c.pending && c.pending.k) === key) dispatch({t:"skip"}); };
    showAlert(poorText(s, p.id, k, s.pending.tile), ALERT_MS, after); return; }
  if (poorUI.key === key && poorUI.until > Date.now()) return;
  app.popKey = key; buildPopup(s, p); m.hidden = false; setTimeout(() => $("bbuy").focus(), 30);
}
/* Beach card: the resort picture on the left, the rent for 1 to 4 beaches on the right, with the row that applies highlighted */
function beachPanel(color, n){
  const d = document.createElement("div"); d.className = "bpanel";
  d.innerHTML = `<div class="bp-art"></div><div class="bp-info"><p>Rent depends on how many beaches the owner has</p><div class="bp-rows" role="table" aria-label="Beach rent"></div></div>`;
  d.querySelector(".bp-art").appendChild(levelArt(1, color, "beach", 2));
  const rows = d.querySelector(".bp-rows");
  [1, 2, 3, 4].forEach(k => { const r = document.createElement("div"); r.className = "bp-row" + (k === n ? " on" : ""); r.setAttribute("role", "row");
    r.innerHTML = `<span role="cell">${k} ${k === 1 ? "Beach" : "Beaches"}</span><b role="cell">${money(beachRent(k))}</b>`; rows.appendChild(r); });
  return d;
}
function buildPopup(s, p){
  const k = s.pending.k, i = s.pending.tile, t = TILES[i], st = s.own[i];
  const color = t.type === "city" ? GROUPS[t.g].color : BEACH_COLOR;
  $("bhead").style.background = color;
  const title = $("btitle"); title.textContent = t.name.toUpperCase();
  if (isHostCity(s, i)){ const tag = document.createElement("small"); tag.textContent = `Hosting ${celebrationOf(s).name}`; title.appendChild(tag); }
  const lv = $("blevels"); lv.innerHTML = "";
  if (k === "takeover"){
    const owner = byId(s, st.o);
    title.innerHTML = `<small></small>${esc(t.name.toUpperCase())}`; title.querySelector("small").textContent = "Owned by " + owner.name;
    const card = document.createElement("div"); card.className = "lv owned"; card.style.maxWidth = "180px"; card.style.justifySelf = "center";
    if (t.type === "beach") lv.appendChild(beachPanel(owner.color, owned(s, owner.id).filter(j => TILES[j].type === "beach").length));
    else { card.appendChild(levelArt(st.l, owner.color, t.type, 1, cityLook(i))); card.insertAdjacentHTML("beforeend", `<div class="lab">${levelName(st.l, i)}</div>`); lv.appendChild(card); }
    $("brent").innerHTML = `Rent rate: <b>${money(rentOf(s, i))}</b>`;
    const b = $("bbuy"); b.disabled = p.cash < s.pending.cost; b.textContent = b.disabled ? `Not enough money (${money(s.pending.cost)})` : `Take over for ${money(s.pending.cost)}`; b.onclick = () => closePop({t:"takeover"});
    $("bfoot").innerHTML = (p.cash < s.pending.cost ? `You need <b>${money(s.pending.cost - p.cash)}</b> more to buy it out.` : `${esc(owner.name)} gets the money and can't refuse. You'll have <b>${moneyFull(p.cash - s.pending.cost)}</b> left.`);
    $("bskip").textContent = "No thanks";
    return;
  }
  if (t.type === "beach"){
    const n = owned(s, p.id).filter(j => TILES[j].type === "beach").length + 1;
    lv.appendChild(beachPanel(p.color, n));
    $("brent").innerHTML = `Rent rate: <b>${money(beachRent(n))}</b>`;
    const b = $("bbuy"); b.disabled = p.cash < t.price; b.textContent = b.disabled ? `Not enough money (${money(t.price)})` : `Buy for ${money(t.price)}`; b.onclick = () => closePop({t:"buy"});
    $("bfoot").innerHTML = "Beaches can't be bought from you."; $("bskip").textContent = "Not now";
    return;
  }
  const cur = k === "buy" ? 0 : st.l, cap = buildCap(p), step = stepCap(s, cur);
  pop.sel = k === "buy" ? 1 : Math.min(cur === 4 ? 5 : 4, cur + 1, Math.max(cap, cur));
  if (costRange(t, cur, pop.sel) > p.cash) pop.sel = cur;   // can not afford even the first step: nothing is selected
  const cards = [];
  for (let L = 1; L <= 5; L++){
    const c = document.createElement("div"); c.className = "lv"; c.tabIndex = 0; c.setAttribute("role", "checkbox");
    c.appendChild(levelArt(L, p.color, "city", 1, cityLook(i)));
    c.insertAdjacentHTML("beforeend", `<div class="lab"><span class="box"></span>${levelName(L, i)}</div><div class="cost"></div>`);
    const costEl = c.querySelector(".cost");
    const isOwned = L <= cur, cost = isOwned ? 0 : costRange(t, cur, L);
    const allowed = !isOwned && L <= cap && L <= step && (L === 5 ? cur === 4 : L <= 4) && cost <= p.cash;
    if (isOwned){ c.classList.add("owned"); costEl.textContent = "Built"; c.tabIndex = -1; }
    else if (L > cap){ c.classList.add("locked", "lap"); costEl.textContent = money(costRange(t, cur, L)); c.tabIndex = -1;
      c.insertAdjacentHTML("afterbegin", `<span class="lap-tag">Not available during the first lap</span>`); }
    else if (L > step && !(L === 5 && cur < 4)){ c.classList.add("locked"); costEl.textContent = "Next visit"; c.tabIndex = -1; }
    else if (L === 5 && cur < 4){ c.classList.add("locked"); costEl.textContent = "After House 3"; c.tabIndex = -1; }
    else if (L === 1 || L < 5 || cur === 4){ costEl.textContent = (L === cur + 1 ? "" : "Total ") + money(cost); if (!allowed){ c.classList.add("locked"); c.tabIndex = -1; } }
    const choose = () => { if (!allowed) return; pop.sel = (pop.sel === L && L > Math.max(cur + 1, 1)) ? L - 1 : L; if (k === "upgrade" && pop.sel < cur + 1 && L === cur + 1 && pop.sel === L) pop.sel = L; refresh(); };
    c.onclick = choose; c.onkeydown = e => { if (e.key === " " || e.key === "Enter"){ e.preventDefault(); choose(); } };
    lv.appendChild(c); cards.push({c, L});
  }
  function refresh(){
    cards.forEach(({c, L}) => { const on = L <= pop.sel; c.classList.toggle("on", on); c.setAttribute("aria-checked", String(on)); });
    const lvl = Math.max(pop.sel, 1), cost = costRange(t, cur, pop.sel);
    $("brent").innerHTML = `Rent rate: <b>${money(cityRent(s, i, lvl, p.id))}</b>`;
    const b = $("bbuy"); b.disabled = pop.sel <= cur || cost > p.cash;
    b.textContent = pop.sel <= cur ? (costRange(t, cur, cur + 1) > p.cash ? `Not enough money (${money(costRange(t, cur, cur + 1))})` : "Pick something to build") : `${k === "buy" ? "Buy" : "Build"} for ${money(cost)}`;
    b.onclick = () => closePop(k === "buy" ? {t:"buy", to:pop.sel} : {t:"upgrade", to:pop.sel});
    $("bfoot").innerHTML = (pop.sel >= 5 ? `${LANDMARKS[t.code] ? "The " + levelName(5, i) : "A Hotel"} can't be bought from you.` : `Other players can buy it from you for: <b>${money(2*costRange(t, 0, lvl))}</b>`)
      + (cap < 5 ? `<br>First lap: you can build up to ${LEVEL_NAMES[cap]}. Pass Start to unlock the rest.` : "")
      + (step < 5 && cur < 4 ? "<br>You can build one level each time you land here." : "");
  }
  $("bskip").textContent = k === "buy" ? "Not now" : "Done building";
  refresh();
}
/* The card shrinks and fades out (CSS .leaving), then hides. The move is sent right away. */
/* A tap on a popup that is already sliding away is ignored, so a double tap can't answer the next decision by mistake */
function closePop(a){ const m = $("bmodal"); if (m.hidden || m.classList.contains("leaving")) return; app.popDismissed = app.popKey; leavePop(); dispatch(a); }
function leavePop(){ const m = $("bmodal"); if (m.hidden || m.classList.contains("leaving")) return; m.classList.add("leaving"); setTimeout(() => { m.hidden = true; m.classList.remove("leaving"); }, 260); }
$("bclose").onclick = () => closePop({t:"skip"});
$("bskip").onclick = () => closePop({t:"skip"});
$("bmodal").addEventListener("keydown", e => { if (e.key === "Escape") closePop({t:"skip"}); });

board.onClick(i => {
  const s = app.s; if (!s) return;
  const p = s.status === "playing" ? s.players[s.turn] : null;
  if (p && canControl(p) && !board.busy() && !app.writing){
    if (s.phase === "fly" && i !== 24 && i !== 8){ dispatch({t:"fly", tile:i}); return; }
    if (s.phase === "act" && s.pending && s.pending.k === "debt"){ if (s.own[i] && s.own[i].o === p.id && performance.now() >= debtUI.until) toggleSell(i); return; }
    if (s.phase === "act" && s.pending && s.pending.k === "gift" && giftOptions(s, p).includes(i)){ const sl = $("giftSel"); if (sl){ sl.value = i; sfx("hop"); } return; }
    if (s.phase === "act" && s.pending && s.pending.k === "quake" && quakeOptions(s, p).includes(i)){ dispatch({t:"quake", tile:i}); return; }
    if (s.phase === "act" && s.pending && s.pending.k === "blackout" && blackoutOptions(s, p).includes(i)){ dispatch({t:"blackout", tile:i}); return; }
    if (s.phase === "act" && s.pending && s.pending.k === "demolish" && demolishOptions(s, p).includes(i)){ dispatch({t:"demolish", tile:i}); return; }
    if (s.phase === "act" && s.pending && (s.pending.k === "freebuild" || s.pending.k === "forcebuy") && (s.pending.k === "freebuild" ? freeBuildOptions(s, p) : forceSaleOptions(s, p)).includes(i)){ dispatch({t:s.pending.k, tile:i}); return; }
    if (s.phase === "act" && s.pending && s.pending.k === "expo" && expoOptions(s, p).includes(i)){ dispatch({t:"expo", tile:i}); return; }
  }
  /* Tapping a tile only does something when a move asks you to pick one (flight, Expo, Chance card, selling). */
});
board.onIdle(() => { render(); scheduleBot(); });

async function dispatch(a, asHost){
  const s = app.s; if (!s || app.writing) return;
  const p = s.players[s.turn];
  if (!asHost && !canControl(p)) return;
  /* every roll carries who rolled it on what (the dice record, s.diceStats): a bot, an automatic move for an idle player, or this browser */
  if (a.t === "roll" && !a.by) a = Object.assign({}, a, {by: p && p.bot ? "Bot" : a.auto ? "Auto move" : BROWSER});
  const res = act(s, a); if (res.err){ toast(res.err); app.popDismissed = null; render(); return; }   // a refused move reopens the card
  if (app.mode === "online"){
    app.writing = true;
    try{
      const r = await saveMove(s.rev, res.s);
      if (r.ok){ if (!app.s || (app.s.rev || 0) < res.s.rev) setState(res.s); }
      else { if (!asHost) toast("Someone else moved first, so that move wasn't made. Try again."); if (r.cur) setState(clone(r.cur)); app.popDismissed = null; }
    }
    catch(e){ toast(writeError(e)); app.popDismissed = null; }
    finally{ app.writing = false; render(); scheduleBot(); }
  } else { setState(res.s); saveOffline(); }
}
/* Safe saving: a move is saved only if the room is still at the revision it was made from. If another device saved
   a move in between, this one is refused (nothing is overwritten or undone) and the screen catches up. Firebase does
   it in one transaction (commit in net.js); the claude.ai database takes the room's short lock, reads, checks, writes. */
async function saveMove(baseRev, next){
  const ref = app.db.doc("games/" + app.code);
  if (ref.commit) return ref.commit(baseRev, next);
  for (let k = 0; k < 8; k++){ const g = await ref.acquire({holder:app.me, ttlMs:3000}); if (g.acquired) break; await new Promise(r => setTimeout(r, 250)); }
  const snap = await ref.get(), cur = snap.exists ? snap.data() : null;
  if (cur && (cur.rev || 0) !== baseRev) return {ok:false, cur};
  await ref.set(next); return {ok:true};
}
/* Which browser this is, for the dice record. Brave says so itself; the rest come from the browser's name tag. */
let BROWSER = "Unknown";
(async () => {
  const ua = navigator.userAgent, phone = /Mobi|Android|iPhone|iPad/.test(ua) ? " (phone)" : "";
  try { if (navigator.brave && await navigator.brave.isBrave()){ BROWSER = "Brave" + phone; return; } } catch(e){}
  BROWSER = (/Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Other") + phone;
})();
function writeError(e){
  if (e && e.code === "invalid_argument"){ app.readOnly = true; return "You can watch this room but can't make moves. Ask the owner for edit access."; }
  if (e && e.code === "quota_exceeded") return "Room storage is full. Start a new room from the menu.";
  return "Couldn't save that move. Check your connection and try again.";
}
let botTimer = null, botKey = null;
const BOT_THINK_MS = 1700;   // how long a bot "thinks" over a decision, so its thought bubble shows
/* After doubles, once the tile has played out (walk, buying, cash, Chance card), a bot waits this long before rolling again */
const DOUBLES_PAUSE_MS = 1600;
function scheduleBot(){
  const s = app.s; if (!s || s.status !== "playing") return;
  const p = s.players[s.turn]; if (!p.bot) return;
  if (app.mode === "online" && !isDriver()) return;
  if (app.mode !== "online" && app.mode !== "offline") return;
  const key = s.rev + ":" + s.turn; if (botKey === key) return; botKey = key; clearTimeout(botTimer);
  const again = s.phase === "roll" && s.doubles > 0 && !p.jail; let paused = false;   // the extra roll after doubles
  botTimer = setTimeout(function tick(){
    if (!app.s || app.s.rev + ":" + app.s.turn !== key) return;
    if (board.busy() || app.writing || cardBusy()){ botTimer = setTimeout(tick, 150); return; }
    if (again && !paused){ paused = true; botTimer = setTimeout(tick, DOUBLES_PAUSE_MS); return; }
    botKey = null; dispatch(botAction(app.s), true);
  }, s.phase === "act" || s.phase === "fly" ? BOT_THINK_MS : 850);
}
/* ---------- Idle watchdog (online) ----------
   If the current player doesn't move for IDLE_MS (closed the tab, lost connection), the other players' games make a
   safe automatic move for them: roll, pass on buying, sell automatically if they owe money. After MISSED_TURNS_FOR_BOT
   missed turns a bot takes their seat. If the bots stop because the browser playing them is gone, another player's game
   takes over after BOT_STALL_MS. Each player waits a little longer than the one before, so only one of them steps in. */
const IDLE_MS = 45000, BOT_STALL_MS = 8000, STAGGER_MS = 3000, TURN_GRACE_MS = 8000, AUTO_FOLLOW_MS = 3000;   // AUTO_FOLLOW_MS: next choice in a turn already being auto-played
function autoMove(s){
  const k = s.phase === "act" && s.pending ? s.pending.k : null;
  if (k && CHANCE_PICKS[k]){ const o = chanceOptions(s, s.players[s.turn], k); return o.length ? {t:k, tile:o[Math.floor(Math.random()*o.length)]} : {t:"skip"}; }
  if (k && ["buy", "upgrade", "takeover"].includes(k)) return {t:"skip"};
  return botAction(s);
}
/* A Chance pick has its own longer countdown (PICK_MS), so the idle limit waits a little past it, and the turn line does not show a second countdown */
const chancePickMs = s => s.phase === "act" && s.pending && CHANCE_PICKS[s.pending.k] ? (PICK_MS_BY[s.pending.k] || PICK_MS) : 0;
function idleLimit(s){ const cur = s.players[s.turn]; return cur.bot ? BOT_STALL_MS : s.autoFor === cur.id ? AUTO_FOLLOW_MS : Math.max(IDLE_MS, chancePickMs(s) + 5000); }
/* How long the current player has had to make this move, in ms, or null while it can't be made yet.
   Every device times this itself, from the moment its own board is ready (dice, walk, cards, bands and sounds are done).
   It never compares s.moveAt with this device's clock: that time comes from another device, and clocks can differ by
   many seconds. performance.now() is a stopwatch, so changing the clock doesn't affect it either. */
const turnTimer = {key:null, at:null};
function turnElapsed(s){
  const key = app.code + ":" + s.rev; if (turnTimer.key !== key){ turnTimer.key = key; turnTimer.at = null; }   // every move starts over
  if (turnTimer.at == null && !board.busy() && !cardBusy() && !app.writing) turnTimer.at = performance.now();
  return turnTimer.at == null ? null : performance.now() - turnTimer.at;
}
function idleLeft(s){ const cur = s.players[s.turn], el = cur.bot ? null : turnElapsed(s); return el == null ? null : idleLimit(s) - el; }
setInterval(function watchdog(){
  const s = app.s; if (app.mode !== "online" || !s || s.status !== "playing" || app.writing || app.readOnly) return;
  if (board.busy() || cardBusy()) return;
  const cur = s.players[s.turn], humans = activeHumans(s), rank = humans.findIndex(p => p.id === app.me);
  if (rank < 0 || cur.id === app.me) return;                       // only players still in the game, never for my own turn
  /* Another device can be ready a little before the player's own (a card tapped away sooner, Sound off, a slow connection),
     so a person gets TURN_GRACE_MS more before anyone moves for them */
  const idle = turnElapsed(s), grace = cur.bot || s.autoFor === cur.id ? 0 : TURN_GRACE_MS, limit = idleLimit(s) + grace + rank*STAGGER_MS;
  if (idle == null || idle < limit) return;
  dispatch(cur.bot ? botAction(s) : Object.assign(autoMove(s), {auto:true}), true);   // stalled bot: play it; idle player: safe move
}, 1000);
function saveOffline(){ if (app.mode === "offline" && app.s) store("skyline.offline", app.s.status === "playing" ? JSON.stringify(Object.assign({}, app.s, {savedAt:Date.now()})) : null); }
addEventListener("pagehide", saveOffline);

/* ================= SCREENS ================= */
function openSheet(html, kind){ $("sheet").className = "sheet" + (kind ? " " + kind : ""); $("sheet").innerHTML = html; $("overlay").hidden = false; }
function closeSheet(){ $("overlay").hidden = true; }
/* The home screen, the character picker and the online lobby are full pages: the board behind them is hidden
   (.overlay.page in styles.css, body[data-page] moves Music and Sound to the corner). Moving to another page slides it in. */
const PAGE_VIEWS = ["home", "offline", "lobby"];
let shownPage = null;
function syncPage(){
  const ov = $("overlay"), page = !ov.hidden && PAGE_VIEWS.includes(ov.dataset.view) ? ov.dataset.view : null;
  ov.classList.toggle("page", !!page); document.body.dataset.page = page ? "1" : "";
  /* the toolbar lives in the board's layer, which sits under the page: lift it onto the page while one shows */
  const tb = document.querySelector(".toolbar"), home = $("stage"); if (page && tb.parentNode !== document.body) document.body.appendChild(tb); else if (!page && tb.parentNode !== home) home.insertBefore(tb, $("hub"));
  if (page && page !== shownPage){ const sh = $("sheet"); sh.classList.remove("enter"); void sh.offsetWidth; sh.classList.add("enter"); }
  shownPage = page;
}
new MutationObserver(syncPage).observe($("overlay"), {attributes:true, attributeFilter:["data-view", "hidden"]}); syncPage();/* How to play. The text follows the game's Quick settings (or the saved ones on the home screen). */
function rulesHtml(R){
  R = Object.assign({}, DEFAULT_SETTINGS, R);
  const wins = [R.tripleMonopoly && "three full color sets", R.beachMonopoly && "all four beaches", R.lineMonopoly && "every city on one side"].filter(Boolean);
  const li = [
    `Each tycoon starts with ${money(R.startCash)}. Roll two dice and move around the board.${R.lapBonus ? ` Pass Start to collect ${money(R.lapBonus)}.` : ""}`,
    R.directBuild ? "Buy a city's land and up to three houses in one go. Land on it again to build more, then its landmark, such as the Taj Mahal, or a Hotel." : "Buy a city's land, then build one level each time you land there, up to its landmark, such as the Taj Mahal, or a Hotel.",
    `On your first lap you can build up to ${LEVEL_NAMES[FIRST_LAP_MAX_LEVEL]}. Pass Start once to unlock ${LEVEL_NAMES[FIRST_LAP_MAX_LEVEL + 1]}, Hotels and landmarks.`,
    "Rent doubles when you own a whole color set. Hotels, landmarks and beaches can't be bought out. Hotels and landmarks survive the Earthquake card, but a Big earthquake can flatten anything and meteors can take a level off.",
    "Land on a rival's city to pay rent, then buy it from them for twice its value if you can afford it.",
    "Beaches pay more the more of them you own.",
    R.doublesAgain ? "Doubles: play the tile you land on (buy, build, pay or draw a Chance card), then roll again. Three doubles in a row strand you on Lost Island. Doubles also get you off Lost Island." : "Doubles get you off Lost Island. They don't give another roll.",
    `Landing on Lost Island strands you. Roll doubles or pay ${money(BAIL)} for a boat to leave. After three failed rolls you pay and go. An escape card frees you by itself, so you roll as normal on your next turn.`,
    !R.islandRent && "Players stuck on Lost Island can't collect rent.",
    celebrationOf(app.s) ? `This game celebrates ${celebrationOf(app.s).name}. ${regionCities(celebrationOf(app.s).region)} host it, so they cost more and earn more rent all game.` : CELEBRATION_CHANCE > 0 && "Some games celebrate one of India's festivals from start to finish. Its host cities cost more and earn more rent.",
    R.festivals && `Every game starts with festivals in ${R.festivals === 1 ? "one random city" : R.festivals + " random cities"}. They last the whole game and double the rent there.`,
    "Chance cards can be Boosts (shield, free build, tax exemption, escape card), Setbacks (storm warning, fines, gift a city) or World events (earthquake, big earthquake, meteor shower, blackout, epidemic, force sale, world tour, demolition).",
    "Grand Expo doubles rent in a city you choose. The Airport lets you fly anywhere next turn.",
    (wins.length ? `Win instantly with ${wins.length > 1 ? wins.slice(0, -1).join(", ") + " or " + wins[wins.length - 1] : wins[0]}. Or be` : "Win by being") + " the last tycoon with money.",
    R.playTime && `The game lasts ${R.playTime < 60 ? R.playTime + " minutes" : R.playTime/60 + (R.playTime === 60 ? " hour" : " hours")}. When time runs out, the round finishes and the richest tycoon wins.`
  ].filter(Boolean);
  return `<details class="rules"><summary>How to play</summary><ul>${li.map(t => `<li>${t}</li>`).join("")}</ul></details>`;
}
/* ---------- Screen 1: host or join ---------- */
function showHome(){
  const name = load("skyline.name") || "";
  const canOnline = !!(app.db && app.me) && !app.readOnly;
  const last = load("skyline.lastRoom"), off = load("skyline.offline");
  $("overlay").dataset.view = "home";
  openSheet(`<div class="hero" id="hero"></div>
  <h1>Skyline Tycoon</h1><p class="lede">Buy Indian cities and beaches, raise towers and bankrupt your friends. One to four tycoons.</p>
  <label class="field"><h3>Your name</h3><input type="text" id="nameIn" maxlength="16" placeholder="e.g. Anish" value="${esc(name)}"></label>
  <div class="modes">
    <section class="mode"><div class="mode-ico" aria-hidden="true">+</div><h2>Host a game</h2><p>Get a room code and invite up to three friends.</p><button class="btn" id="hostBtn"${canOnline ? "" : " disabled"}>Create room</button></section>
    <section class="mode"><div class="mode-ico" aria-hidden="true">#</div><h2>Join a game</h2><p>Type the room code from the host, or paste their invite.</p>
      <div class="joinrow"><input type="text" id="codeIn" placeholder="Room code" aria-label="Room code" maxlength="200" autocapitalize="characters" autocomplete="off"${canOnline ? "" : " disabled"}><button class="btn" id="joinBtn"${canOnline ? "" : " disabled"}>Join</button></div></section>
  </div>
  ${canOnline ? (last ? `<button class="btn ghost" id="rejoinBtn">Rejoin room ${esc(last)}</button>` : "") : `<p class="muted note" id="onlineWhy"></p>`}
  <div class="offrow"><span class="muted">Or play on this device, with bots or friends on one screen</span><div class="btns"><button class="btn ghost" id="offBtn">Play offline</button>${off ? `<button class="btn ghost" id="resumeBtn">Resume saved game</button>` : ""}</div></div>
  <p class="err" id="homeErr"></p>${rulesHtml(savedSettings())}`, "home");
  const hero = tycoonArt.liveCanvas(440, 120, (c, t) => [1, 5, 8, 11, 7].forEach((L, k) => drawTycoon(c, 52 + k*84, 112, 100, L, {facing:k < 2 ? "right" : k > 2 ? "left" : "right", t:t + k*.9})));
  hero.style.width = "100%"; hero.style.height = "auto"; $("hero").appendChild(hero);
  if ($("onlineWhy")) $("onlineWhy").textContent = ONLINE_WHY[app.online] || ONLINE_WHY.off;
  const linked = parseCode(location.hash); if (linked && canOnline){ $("codeIn").value = linked; }
  const nm = () => { const v = $("nameIn").value.trim().slice(0, 16); if (v) store("skyline.name", v); return v; };
  const need = () => { const v = nm(); if (!v){ $("homeErr").textContent = "Enter your name first."; $("nameIn").focus(); } return v; };
  if (canOnline){
    $("hostBtn").onclick = () => { const v = need(); if (v){ ensureAudio(); hostRoom(v); } };
    const join = () => { const v = need(); if (!v) return; const c = parseCode($("codeIn").value); if (!c){ $("homeErr").textContent = "Room codes have 5 letters or numbers."; return; } ensureAudio(); joinRoom(c, v); };
    $("joinBtn").onclick = join; $("codeIn").onkeydown = e => { if (e.key === "Enter") join(); };
    if ($("rejoinBtn")) $("rejoinBtn").onclick = () => { const v = need(); if (v){ ensureAudio(); joinRoom(last, v); } };
  }
  $("offBtn").onclick = () => { nm(); ensureAudio(); app.setup = null; showOfflineSetup(); };
  if ($("resumeBtn")) $("resumeBtn").onclick = () => { try{ const s = JSON.parse(off); if (s.players.some(p => p.look == null) || (s.layout && !LAYOUT_SLOTS.every(i => s.layout[i]))) throw 0; if (s.endsAt && s.savedAt) s.endsAt += Math.max(0, Date.now() - s.savedAt); ensureAudio(); stopOnline(); app.mode = "offline"; closeSheet(); app.lastRoll = s.rollId; app.lastCard = s.card ? s.card.seq : -1; app.lastOwnCount = Object.keys(s.own).length; app.lastStatus = s.status; setState(s, {reset:true}); }catch(e){ store("skyline.offline", null); $("homeErr").textContent = "That saved game is from an older version. Start a new one."; } };
}
/* Why online play is off for this person, shown under the Host and Join cards */
const ONLINE_WHY = {
  checking: "Connecting to online rooms...",
  local: "Online rooms aren't set up on this site yet. You can still play on this device.",
  fbfail: "Couldn't connect to online rooms. Check your connection and reload. You can still play on this device.",
  off: "Online rooms need you signed in to claude.ai and invited to this page by the host. You can still play on this device.",
  viewonly: "You can only view this page, so you can't host or join. Ask the host to give you permission to use it. You can still play on this device."
};
/* Reads a room code from a typed code or an invite link like ...#room=AB3CD */
function parseCode(v){
  v = String(v || ""); const m = v.match(/room=([A-Za-z0-9]{5})/) || v.match(/code\s+([A-Za-z0-9]{5})\b/i); if (m) return m[1].toUpperCase();
  const c = v.toUpperCase().replace(/[^A-Z0-9]/g, ""); return c.length === 5 ? c : null;
}
/* The invite message: the game's claude.ai link plus the room code (the page runs in a frame, so its own address is not shareable) */
/* On claude.ai the page runs in a frame, so invites point at the artifact link. On your own site they use this page's address with #room=CODE. */
function inviteText(code){
  const url = app.backend === "claude" ? SHARE_URL : location.href.split("#")[0] + "#room=" + code;
  return app.backend === "claude" ? `Join my Skyline Tycoon game: open ${url}, enter your name and type room code ${code}.` : `Join my Skyline Tycoon game: ${url} (room code ${code})`;
}

/* ---------- Screen 2: pick characters ----------
   One screen for both modes. Offline seats live in app.setup. Online seats are the room's players. */
const charName = L => (CHARACTERS[L] || CHARACTERS[0]).name;
function freeLook(players, prefer){
  const used = new Set(players.map(p => p.look));
  if (prefer != null && !used.has(prefer)) return prefer;
  const free = CHARACTERS.map((c, i) => i).filter(i => !used.has(i));
  return free.length ? free[Math.floor(Math.random()*free.length)] : 0;
}
/* Next character in a direction that nobody else has taken */
function stepLook(others, cur, dir){ const used = new Set(others); for (let k = 1; k <= CHARACTERS.length; k++){ const L = (cur + dir*k + CHARACTERS.length*k) % CHARACTERS.length; if (!used.has(L)) return L; } return cur; }
function botName(players, look){ const base = charName(look); return players.some(p => p.name === base) ? base + " Bot" : base; }

function showOfflineSetup(){
  if (!app.setup){
    const me = load("skyline.name") || "Player 1";
    app.setup = {active:0, seats:[{type:"human", name:me, look:0}, {type:"bot", name:charName(8), look:8}, {type:"off"}, {type:"off"}]};
  }
  if (!app.setup.rules) app.setup.rules = savedSettings();
  $("overlay").dataset.view = "offline";
  const st = app.setup, seats = st.seats.map((s, i) => s.type === "off" ? {empty:true} : {
    name:s.name, look:s.look, color:PCOLORS[i], tag:i === 0 ? "Player 1" : s.type === "bot" ? "Bot" : "Player " + (i + 1),
    canPick:true, active:st.active === i, nameEdit:s.type === "human", typeToggle:i > 0 ? s.type : null, removable:i > 0 });
  renderPicker({title:"Pick your tycoons", sub:"Tap a seat, then pick a character. Everyone needs a different one.", seats, canStart:true, back:"Back",
    settings:{get:() => app.setup.rules, set:patch => { Object.assign(app.setup.rules, patch); keepSettings(app.setup.rules); qsSummary(app.setup.rules); }},
    emptyActions:i => [["Add player", () => { const used = st.seats.filter(s => s.type !== "off"); st.seats[i] = {type:"human", name:"Player " + (i + 1), look:freeLook(used)}; st.active = i; showOfflineSetup(); }],
                       ["Add bot", () => { const used = st.seats.filter(s => s.type !== "off"); const L = freeLook(used); st.seats[i] = {type:"bot", name:botName(used, L), look:L}; showOfflineSetup(); }]]});
}
function offlinePick(i, look){
  const st = app.setup, s = st.seats[i]; if (!s || s.type === "off") return;
  if (st.seats.some((o, j) => j !== i && o.type !== "off" && o.look === look)) return;
  if (s.type === "bot" && s.name.replace(" Bot", "") === charName(s.look)) s.name = botName(st.seats.filter((o, j) => j !== i && o.type !== "off"), look);
  s.look = look; showOfflineSetup();
}
function startOffline(){
  const st = app.setup, ps = [];
  st.seats.forEach((s, i) => { if (s.type === "off") return; const nm = (s.type === "human" ? s.name.trim() : s.name) || `Player ${i + 1}`; ps.push(mkPlayer("p" + i, nm, ps.length, s.type === "bot", s.look)); });
  if (ps.length < 2){ const L = freeLook(ps); ps.push(mkPlayer("p-bot", botName(ps, L), ps.length, true, L)); }
  if (!ps.some(p => !p.bot)) ps[0].bot = false;
  closeQS(); stopOnline(); app.mode = "offline"; app.sel = -1; const s = newState(ps, {rules:st.rules});
  const first = fairRandom(ps.length); s.turn = first; s.first = first;   // a random player goes first (browser crypto randomness), offline too
  say(s, `A new game begins. ${ps[first].name} goes first. Good luck, tycoons.`);
  app.lastRoll = 0; app.lastCard = -1; app.lastOwnCount = 0; app.lastStatus = "playing"; closeSheet(); setState(s, {reset:true}); saveOffline();
}

function showLobby(){
  const s = app.s, host = isHost();
  if (app.pickSeat && !s.players.some(p => p.id === app.pickSeat && p.bot)) app.pickSeat = null;
  const activeId = app.pickSeat || app.me;
  $("overlay").dataset.view = "lobby"; if (!host) closeQS();
  const seats = [0, 1, 2, 3].map(i => { const p = s.players[i]; if (!p) return {empty:true};
    const mine = p.id === app.me, canPick = mine || (host && p.bot);
    return {id:p.id, name:p.name, look:p.look, color:p.color, tag:mine ? "You" : p.bot ? "Bot" : p.id === s.host ? "Host" : "Friend",
      host:p.id === s.host, canPick, active:p.id === activeId, removable:host && !mine }; });
  renderPicker({title:"Pick your tycoon", sub:host ? "Share the code. Start when everyone has picked." : "Pick a character. The host starts the game.",
    code:app.code, seats, canStart:host, back:"Leave",
    settings:host ? {get:() => rules(app.s), set:patch => { const R = Object.assign(rules(app.s), patch); keepSettings(R); qsSummary(R); lobbyEdit(st => { st.rules = Object.assign(rules(st), patch); }); }} : null,
    emptyActions:i => host ? [["Add bot", () => lobbyEdit(st => { if (st.players.length >= 4) return; const L = freeLook(st.players); st.players.push(mkPlayer("bot-" + Math.random().toString(36).slice(2, 8), botName(st.players, L), st.players.length, true, L)); })]] : []});
}
function lobbyPick(id, look){
  if (app.s.players.some(p => p.id !== id && p.look === look)) return;
  lobbyEdit(st => { const p = st.players.find(x => x.id === id); if (!p || st.players.some(x => x !== p && x.look === look)) return;
    if (p.bot && p.name.replace(" Bot", "") === charName(p.look)) p.name = botName(st.players.filter(x => x !== p), look);
    p.look = look; });
}

/* Draws the picker. m.seats has four entries: {empty} or {name, look, color, tag, canPick, active, ...}. */
function renderPicker(m){
  const online = app.mode === "online";
  const filled = m.seats.filter(x => !x.empty).length;
  openSheet(`<div class="pk-head">
    <div><h1>${m.title}</h1><p class="lede">${m.sub}</p>
      ${m.settings ? `<div class="qs-open"><button class="btn ghost sm" id="qsBtn">Quick settings</button><span class="muted" id="qsSum"></span></div>` : ""}</div>
    ${m.code ? `<div class="pk-code"><span class="muted">Room code</span><b>${esc(m.code)}</b><div class="btns"><button class="btn ghost sm" id="copyCode">Copy code</button><button class="btn ghost sm" id="copyLink">Copy invite</button></div></div>` : ""}
  </div>
  <div class="seats" id="seats"></div>
  <h3>Characters</h3><div class="chargrid" id="chargrid"></div>
  <p class="err" id="lobErr"></p>
  <div class="pk-foot"><button class="btn ghost" id="pkBack">${m.back}</button><span class="muted" id="pkNote"></span>
    ${m.canStart ? `<button class="btn go" id="startBtn">${filled < 2 ? "Start with a bot" : "Start game"}</button>` : `<span class="wait">Waiting for the host to start</span>`}</div>`, "wide");
  $("pkNote").textContent = `${filled} of 4 seats filled`;
  if (m.settings){ qsSummary(m.settings.get()); $("qsBtn").onclick = () => openQS(m.settings); if (qs) openQS(m.settings); }
  const box = $("seats"), takenBy = {};
  m.seats.forEach((x, i) => { if (!x.empty) takenBy[x.look] = x; });
  const pick = (i, look) => { const x = m.seats[i]; if (!x || x.empty || !x.canPick) return; if (online) lobbyPick(x.id, look); else offlinePick(i, look); };
  const activeIdx = m.seats.findIndex(x => x.active);
  m.seats.forEach((x, i) => {
    const d = document.createElement("div");
    if (x.empty){
      d.className = "seat-card empty"; d.innerHTML = `<div class="seat-top"><span class="seat-tag">Seat ${i + 1}</span></div><div class="seat-ghost" aria-hidden="true"></div><p class="muted">${online ? "Waiting for a friend" : "Empty seat"}</p><div class="btns col"></div>`;
      m.emptyActions(i).forEach(([label, fn]) => { const b = btn(label, fn, "ghost sm"); d.querySelector(".btns").appendChild(b); });
      box.appendChild(d); return;
    }
    d.className = "seat-card" + (x.active ? " active" : "") + (x.canPick ? " pickable" : ""); d.style.setProperty("--pc", x.color);
    d.innerHTML = `<div class="seat-top"><span class="seat-tag"></span>${x.host ? `<span class="crown" title="Host">Host</span>` : ""}${x.removable ? `<button class="seat-x" aria-label="Remove seat ${i + 1}">×</button>` : ""}</div>
      <div class="seat-stage"><button class="arrow" data-d="-1" aria-label="Previous character">‹</button><div class="seat-art"></div><button class="arrow" data-d="1" aria-label="Next character">›</button></div>
      <div class="seat-name"></div><div class="seat-char"><b></b> · <span></span></div><div class="seat-type"></div>`;
    d.querySelector(".seat-tag").textContent = x.tag;
    const C = CHARACTERS[x.look] || CHARACTERS[0]; d.querySelector(".seat-char b").textContent = C.name; d.querySelector(".seat-char span").textContent = C.role;
    d.querySelector(".seat-art").appendChild(tycoonPortrait(x.look, 130, 150, {ring:x.color, size:128, base:12}));
    if (x.nameEdit){ const inp = document.createElement("input"); inp.type = "text"; inp.maxLength = 16; inp.value = x.name; inp.setAttribute("aria-label", `Seat ${i + 1} name`);
      inp.oninput = () => { app.setup.seats[i].name = inp.value; if (i === 0 && inp.value.trim()) store("skyline.name", inp.value.trim()); }; inp.onclick = e => e.stopPropagation(); d.querySelector(".seat-name").appendChild(inp); }
    else d.querySelector(".seat-name").textContent = x.name;
    if (!x.canPick) d.querySelectorAll(".arrow").forEach(a => a.hidden = true);
    const others = m.seats.filter((o, j) => j !== i && !o.empty).map(o => o.look);
    d.querySelectorAll(".arrow").forEach(a => a.onclick = e => { e.stopPropagation(); sfx("hop"); pick(i, stepLook(others, x.look, +a.dataset.d)); });
    if (x.typeToggle){ const seg = document.createElement("div"); seg.className = "seg";
      ["human", "bot"].forEach(ty => { const b = document.createElement("button"); b.textContent = ty === "human" ? "Player" : "Bot"; b.setAttribute("aria-pressed", String(x.typeToggle === ty));
        b.onclick = e => { e.stopPropagation(); const s = app.setup.seats[i]; if (s.type === ty) return; s.type = ty; s.name = ty === "bot" ? botName(app.setup.seats.filter((o, j) => j !== i && o.type !== "off"), s.look) : "Player " + (i + 1); showOfflineSetup(); }; seg.appendChild(b); });
      d.querySelector(".seat-type").appendChild(seg); }
    if (x.removable){ d.querySelector(".seat-x").onclick = e => { e.stopPropagation();
      if (online) lobbyEdit(st => { st.players = st.players.filter(p => p.id !== x.id); });
      else { app.setup.seats[i] = {type:"off"}; if (app.setup.active === i) app.setup.active = 0; showOfflineSetup(); } }; }
    if (x.canPick && !x.active) d.onclick = () => { if (online){ app.pickSeat = x.id === app.me ? null : x.id; showLobby(); } else { app.setup.active = i; showOfflineSetup(); } };
    box.appendChild(d);
  });
  const grid = $("chargrid");
  CHARACTERS.forEach((C, L) => {
    const owner = takenBy[L], mine = owner && owner.active, b = document.createElement("button");
    b.className = "ctile" + (mine ? " mine" : owner ? " taken" : ""); if (owner) b.style.setProperty("--pc", owner.color);
    b.setAttribute("aria-label", `${C.name}, ${C.role}${owner ? ", taken by " + owner.name : ""}`); b.disabled = !!owner && !mine;
    b.appendChild(tycoonPortrait(L, 74, 84, {size:76, base:5}));
    b.insertAdjacentHTML("beforeend", `<span class="cn"></span>${owner ? `<span class="owner"></span>` : ""}`); b.querySelector(".cn").textContent = C.name;
    if (owner) b.querySelector(".owner").textContent = owner.name;
    b.onclick = () => { if (activeIdx < 0 || owner) return; sfx("buy"); pick(activeIdx, L); };
    grid.appendChild(b);
  });
  $("pkBack").onclick = () => { if (online){ if (!isHost()) lobbyEdit(st => { st.players = st.players.filter(x => x.id !== app.me); }).then(leaveGame); else leaveGame(); } else showHome(); };
  if (m.code){
    const copy = async (txt, ok) => { try{ await navigator.clipboard.writeText(txt); toast(ok); }catch(e){ toast(txt); } };
    $("copyCode").onclick = () => copy(m.code, "Code copied"); $("copyLink").onclick = () => copy(inviteText(m.code), "Invite copied");
  }
  if (m.canStart) $("startBtn").onclick = () => online ? lobbyEdit(st => { if (st.players.length < 2){ const L = freeLook(st.players); st.players.push(mkPlayer("bot-" + Math.random().toString(36).slice(2, 8), botName(st.players, L), st.players.length, true, L)); }
    /* Online, a random player goes first (not always the host) */
    const first = fairRandom(st.players.length);   // browser crypto randomness, like the dice
    st.status = "playing"; st.phase = "roll"; st.turn = first; st.first = first; startGame(st);
    say(st, `The game begins. ${st.players[first].name} goes first. Good luck, tycoons.`); }).then(closeQS) : startOffline();
}

/* ---------- Quick settings (host only) ----------
   A panel over the character picker. Offline, whoever sets up the game is the host. Online, only the room's host sees it.
   m.settings is {get, set}: get() returns the settings, set(patch) saves a change. The last used settings are remembered. */
const QS_TOGGLES = [
  ["lineMonopoly", "Line monopoly", "Win with every city on one side (just two sets)"],
  ["tripleMonopoly", "Triple monopoly", "Win with any three full color sets"],
  ["beachMonopoly", "Beach monopoly", "Win with all four beaches"],
  ["islandRent", "Can players stuck on Lost Island collect rent?", ""],
  ["botBuild", "Can bots build?", "No: bots only buy land"],
  ["directBuild", "Build many levels in one visit?", "No: one level each time you land"],
  ["doublesAgain", "Roll again after doubles?", "Yes: play the tile you land on, then roll again"]];
const QS_SLIDERS = [["startCash", "Start money", money], ["lapBonus", "Reward per lap", money], ["festivals", "Festivals count", n => String(n)]];
function playTimeLabel(m){ return !m ? "No limit" : m < 60 ? m + "m" : m/60 + "h"; }
let qs = null;   // the open panel's {get, set}
/* islandRentV2: settings saved before the island-rent default changed to No forget their old Yes once */
function savedSettings(){ try{ const x = JSON.parse(load("skyline.settings2") || "{}"); if (!x.islandRentV2) delete x.islandRent; delete x.islandRentV2; return Object.assign({}, DEFAULT_SETTINGS, x); }catch(e){ return Object.assign({}, DEFAULT_SETTINGS); } }
function keepSettings(R){ store("skyline.settings2", JSON.stringify(Object.assign({}, R, {islandRentV2:true}))); }
function qsSummary(R){ const el = $("qsSum"); if (!el) return; R = Object.assign({}, DEFAULT_SETTINGS, R);
  el.textContent = [playTimeLabel(R.playTime), "Start " + money(R.startCash), "Lap " + money(R.lapBonus), R.festivals + (R.festivals === 1 ? " festival" : " festivals")].join(" · "); }
function closeQS(){ qs = null; $("qs").hidden = true; }
function openQS(api){
  const first = !qs || $("qs").hidden; qs = api; buildQS(); syncQS(); $("qs").hidden = false;
  if (first) setTimeout(() => $("qsDone").focus(), 30);
}
function qsRadios(name, label, opts){
  return `<div class="qs-radios" role="radiogroup" aria-label="${label}">${opts.map(([v, t]) => `<label><input type="radio" name="qs-${name}" value="${v}"><span>${t}</span></label>`).join("")}</div>`;
}
function buildQS(){
  if ($("qsLeft").childElementCount) return;
  $("qsLeft").innerHTML = `<div class="qs-row"><span class="qs-l">Play time</span>${qsRadios("playTime", "Play time", PLAY_TIMES.map(m => [m, playTimeLabel(m)]))}</div>`
    + QS_SLIDERS.map(([k, label]) => { const r = SETTING_RANGES[k];
      return `<div class="qs-slide"><div class="qs-sh"><label for="qs-${k}">${label}</label><b id="qv-${k}"></b></div>
        <div class="qs-track"><span>${k === "festivals" ? r.min : money(r.min)}</span><input type="range" id="qs-${k}" min="${r.min}" max="${r.max}" step="${r.step}"><span>${k === "festivals" ? r.max : money(r.max)}</span></div></div>`; }).join("");
  $("qsRight").innerHTML = QS_TOGGLES.map(([k, label, hint]) => `<div class="qs-row"><span class="qs-l">${label}${hint ? `<small>${hint}</small>` : ""}</span>${qsRadios(k, label, [["1", "Yes"], ["0", "No"]])}</div>`).join("");
  document.querySelectorAll('#qs input[name="qs-playTime"]').forEach(i => i.onchange = () => qs && qs.set({playTime:+i.value}));
  QS_TOGGLES.forEach(([k]) => document.querySelectorAll(`#qs input[name="qs-${k}"]`).forEach(i => i.onchange = () => qs && qs.set({[k]:i.value === "1"})));
  QS_SLIDERS.forEach(([k, , fmt]) => { const inp = $("qs-" + k);
    inp.oninput = () => { $("qv-" + k).textContent = fmt(+inp.value); qsFill(inp); };
    inp.onchange = () => qs && qs.set({[k]:+inp.value}); });
  $("qsClose").onclick = $("qsDone").onclick = closeQS;
  $("qsReset").onclick = () => { if (qs){ qs.set(Object.assign({}, DEFAULT_SETTINGS)); syncQS(); } };
  $("qs").onclick = e => { if (e.target === $("qs")) closeQS(); };
  $("qs").onkeydown = e => { if (e.key === "Escape"){ e.stopPropagation(); closeQS(); } };
}
function qsFill(inp){ inp.style.setProperty("--fill", ((inp.value - inp.min) / (inp.max - inp.min) * 100) + "%"); }
/* Puts the current values into the panel. Skips a slider that is being dragged. */
function syncQS(){
  if (!qs) return; const R = Object.assign({}, DEFAULT_SETTINGS, qs.get());
  document.querySelectorAll('#qs input[name="qs-playTime"]').forEach(i => { i.checked = +i.value === R.playTime; });
  QS_TOGGLES.forEach(([k]) => document.querySelectorAll(`#qs input[name="qs-${k}"]`).forEach(i => { i.checked = (i.value === "1") === !!R[k]; }));
  QS_SLIDERS.forEach(([k, , fmt]) => { const inp = $("qs-" + k); if (document.activeElement === inp && inp.matches(":active")) return; inp.value = R[k]; $("qv-" + k).textContent = fmt(R[k]); qsFill(inp); });
}

/* ---------- Play clock ----------
   Shows the time left in the toolbar. When it runs out, the round in progress finishes and the richest tycoon wins. */
function tickClock(){
  const s = app.s, c = $("clockChip"), on = !!(app.mode && s && s.status === "playing" && s.endsAt); c.hidden = !on; if (!on) return;
  const left = s.endsAt - Date.now();
  if (left <= 0){ c.textContent = "Last round"; c.classList.add("late"); return; }
  const sec = Math.ceil(left/1000), h = Math.floor(sec/3600), m = Math.floor(sec/60) % 60, ss = String(sec % 60).padStart(2, "0");
  c.textContent = (h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`) + " left"; c.classList.toggle("late", left < 5*60000);
}
setInterval(tickClock, 1000);

function genCode(){ const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let c = ""; for (let i = 0; i < 5; i++) c += A[Math.floor(Math.random()*A.length)]; return c; }
function stopOnline(){ if (app.unsub){ app.unsub(); app.unsub = null; } fxRun++; closeReact(); if (fxUnsub){ fxUnsub(); fxUnsub = null; } clearTimeout(app.loadTimer); app.code = null; app.pickSeat = null; }
async function hostRoom(name){
  const code = genCode();
  const s = newState([mkPlayer(app.me, name, 0, false, 0)], {status:"lobby", phase:"lobby", host:app.me, code, created:Date.now(), ver:2, rules:savedSettings()});
  try{ await app.db.doc("games/" + code).set(s); }
  catch(e){ $("homeErr").textContent = e && e.code === "invalid_argument" ? "You can't create rooms on this page. Ask the owner for edit access." : "Couldn't create the room. Try again."; return; }
  subscribe(code);
}
async function joinRoom(code, name){
  const ref = app.db.doc("games/" + code); const err = m => { const e = $("homeErr"); if (e) e.textContent = m; };
  try{
    let got = null; for (let k = 0; k < 6 && !(got && got.acquired); k++){ got = await ref.acquire({holder:app.me, ttlMs:4000}); if (!got.acquired) await new Promise(r => setTimeout(r, 500)); }
    const snap = await ref.get(); if (!snap.exists){ err("No room with that code."); return; }
    const s = clone(snap.data());
    if (s.ver !== 2){ err("That room was made with an older version. Host a new one."); return; }
    if (s.players.some(p => p.id === app.me)){ subscribe(code); return; }
    if (s.status !== "lobby"){ err("That game has already started."); return; }
    if (s.players.length >= 4){ err("That room is full."); return; }
    s.players.push(mkPlayer(app.me, name, s.players.length, false, freeLook(s.players))); s.rev = (s.rev||0) + 1;
    await ref.set(s); subscribe(code);
  }catch(e){ err(e && e.code === "invalid_argument" ? "You can watch but can't join. Ask the room owner for edit access." : "Couldn't reach that room. Try again."); }
}
function subscribe(code){
  stopOnline(); app.mode = "online"; app.code = code; app.sel = -1; store("skyline.lastRoom", code);
  let first = true;
  app.loadTimer = setTimeout(() => toast("Still connecting to the room…"), 10000);
  watchFx(code);
  app.unsub = app.db.doc("games/" + code).onSnapshot(snap => {
    if (!snap.metadata.fromCache) clearTimeout(app.loadTimer);
    if (!snap.exists){ if (!snap.metadata.fromCache){ toast("That room was closed."); store("skyline.lastRoom", null); leaveGame(); } return; }
    const s = snap.data();
    if (app.writing && s.rev < (app.s ? app.s.rev : 0)) return;
    if (first){ first = false; app.lastRoll = s.rollId; app.lastCard = s.card ? s.card.seq : -1; app.lastOwnCount = Object.keys(s.own).length; app.lastStatus = s.status; setState(clone(s), {reset:true}); }
    else setState(clone(s));
    if (s.status === "lobby") showLobby(); else { closeQS(); if ($("overlay").dataset.view === "lobby" || $("overlay").dataset.view === "home") closeSheet(); }
  }, e => { clearTimeout(app.loadTimer); toast("Lost the connection to the room. Rejoin from the menu."); });
}
async function lobbyEdit(fn){
  const ref = app.db.doc("games/" + app.code);
  try{
    for (let k = 0; k < 6; k++){ const g = await ref.acquire({holder:app.me, ttlMs:4000}); if (g.acquired) break; await new Promise(r => setTimeout(r, 500)); }
    const snap = await ref.get(); if (!snap.exists) return; const s = clone(snap.data()); fn(s); s.players.forEach((p, i) => { p.color = PCOLORS[i]; if (p.look == null || p.look >= CHARACTERS.length || s.players.slice(0, i).some(q => q.look === p.look)) p.look = freeLook(s.players.slice(0, i)); }); s.rev = (s.rev||0) + 1; await ref.set(s);
  }catch(e){ const el = $("lobErr"); if (el) el.textContent = "Couldn't update the room. Try again."; }
}
function showOver(){
  if ($("overlay").dataset.view === "over" && !$("overlay").hidden) return;
  if ($("overlay").dataset.view === "over-seen") return;
  const s = app.s, w = byId(s, s.winner);
  $("overlay").dataset.view = "over";
  const ranked = s.players.slice().sort((a, b) => netWorth(s, b) - netWorth(s, a));
  openSheet(`<h3>Game over</h3><div class="win" id="winName"></div><p class="lede" id="winWhy"></p>
  <div class="lobbylist">${ranked.map(p => `<div class="li"><span style="width:12px;height:12px;border-radius:50%;background:${p.color}"></span><span class="n">${esc(p.name)}</span><span class="muted">${p.bankrupt ? "Bankrupt" : moneyFull(netWorth(s, p))}</span></div>`).join("")}</div>
  <div class="btns"><button class="btn" id="againBtn">Back to menu</button><button class="btn ghost" id="viewBtn">View board</button><button class="btn ghost" id="overDice">Dice stats</button></div>`);
  $("winName").textContent = w ? `${w.name} wins` : "Game over"; $("winWhy").textContent = s.winReason || "";
  $("overDice").onclick = () => showDiceStats(() => { $("overlay").dataset.view = ""; showOver(); }); $("againBtn").onclick = leaveGame; $("viewBtn").onclick = () => { closeSheet(); $("overlay").dataset.view = "over-seen"; };
}
/* ---------- Dice stats ----------
   Every roll of this game, per player (s.diceStats, recorded by the engine), next to what fair dice give:
   an average of 7.0 per roll and doubles 1 roll in 6 (16.7%). The verdict uses how far each number is from fair,
   measured in standard deviations (z), so a short streak isn't called unusual: under 2 is normal luck, 2 to 3 a bit
   lucky or unlucky, 3 or more very unusual. Under DICE_MIN_ROLLS rolls it's too early to tell. */
const DICE_MIN_ROLLS = 10;
function diceVerdict(r){
  if (!r || r.n < DICE_MIN_ROLLS) return {text:"Too few rolls to tell", tone:"muted"};
  const zAvg = (r.sum/r.n - 7)/Math.sqrt(35/6/r.n), zDbl = (r.dbl/r.n - 1/6)/Math.sqrt((1/6)*(5/6)/r.n), z = Math.max(Math.abs(zAvg), Math.abs(zDbl));
  const up = (Math.abs(zAvg) >= Math.abs(zDbl) ? zAvg : zDbl) > 0;
  if (z < 2) return {text:"Normal luck", tone:"ok"};
  if (z < 3) return {text:up ? "A bit lucky" : "A bit unlucky", tone:"warn"};
  return {text:up ? "Very unusual: far luckier than fair dice" : "Very unusual: far unluckier than fair dice", tone:"bad"};
}
function showDiceStats(back){
  const s = app.s; if (!s) return; const st = s.diceStats || {};
  $("overlay").dataset.view = "dice";
  const rows = s.players.map(p => {
    const r = st[p.id], v = diceVerdict(r);
    const faces = r ? r.faces.map((f, i) => { const pc = 100*f/(2*r.n); return `<span class="df" title="${i + 1}: ${pc.toFixed(1)}%"><i style="height:${Math.min(100, pc*3)}%"></i><b>${i + 1}</b></span>`; }).join("") : "";
    return `<div class="dice-row" style="--pc:${p.color}">
      <div class="dr-name"><span class="dot"></span><span class="nm"></span><span class="muted by"></span></div>
      <div class="dr-nums"><span><b>${r ? r.n : 0}</b> rolls</span><span><b>${r ? (r.sum/r.n).toFixed(2) : "-"}</b> average <em>fair 7.00</em></span><span><b>${r ? (100*r.dbl/r.n).toFixed(1) + "%" : "-"}</b> doubles <em>fair 16.7%</em></span></div>
      ${faces ? `<div class="dr-faces" aria-label="How often each face came up">${faces}</div>` : ""}
      <div class="dr-verdict ${v.tone}">${v.text}</div></div>`; }).join("");
  openSheet(`<h1 style="font-size:24px">Dice stats</h1>
    <p class="lede">Every roll this game, compared with fair dice. Rolls use the browser's secure randomness, the same in every browser.</p>
    <div class="dice-list">${rows}</div>
    <p class="muted note">Streaks are normal: over a few dozen rolls one player often looks luckier. Only "Very unusual" is worth a closer look.</p>
    <div class="btns"><button class="btn" id="diceBack">Back</button></div>`, "wide-ish");
  /* names and browsers are typed by players: set as text */
  document.querySelectorAll(".dice-row").forEach((row, i) => { const p = s.players[i], r = st[p.id];
    row.querySelector(".nm").textContent = p.name; row.querySelector(".by").textContent = r ? Object.entries(r.by).sort((a, b) => b[1] - a[1]).map(([k]) => k).join(", ") : ""; });
  $("diceBack").onclick = back || closeSheet;
}
/* Leave from the menu. In a running online game your seat goes to a bot first, so nobody gets stuck waiting for you. */
async function quitOnline(){
  const s = app.s;
  if (app.mode === "online" && s && s.status === "playing" && s.players.some(p => p.id === app.me && !p.left && !p.bankrupt)){
    const q = $("quitBtn"); if (!q.dataset.confirm){ q.dataset.confirm = "1"; q.textContent = "Tap again to leave"; return; }
    await dispatch({t:"leave", pid:app.me}, true);
  }
  leaveGame();
}
function leaveGame(){
  hideCard(); if (partyOpen) $("partyCard").click();
  saveOffline();
  closeQS(); stopOnline(); app.mode = null; app.sel = -1; $("bmodal").hidden = true;
  setState(demoState(), {reset:true}); showHome();
}
$("menuBtn").onclick = () => { if (app.mode === "online" && app.s && app.s.status === "lobby"){ showLobby(); return; }
  if (app.mode){ $("overlay").dataset.view = "menu"; openSheet(`<h1 style="font-size:24px">Menu</h1><p class="lede">${app.mode === "online" ? (app.s && app.s.status === "playing" && app.s.players.some(p => p.id === app.me && !p.left && !p.bankrupt) ? "If you leave, a bot takes over your seat and the game carries on for everyone else." : "You can rejoin with code " + esc(app.code) + ".") : "Your offline game is saved on this device."}</p>${rulesHtml(app.s && app.s.rules)}<div class="btns"><button class="btn" id="resBtn">Keep playing</button><button class="btn ghost" id="diceBtn">Dice stats</button><button class="btn ghost" id="quitBtn">Leave game</button></div>`); $("resBtn").onclick = closeSheet; $("diceBtn").onclick = () => showDiceStats(() => $("menuBtn").click()); $("quitBtn").onclick = quitOnline; }
  else showHome(); };
$("musicBtn").onclick = () => { setMusic(!audio.music); $("musicBtn").setAttribute("aria-pressed", String(audio.music)); peekVolume(); };
/* Music volume slider: shows when you hover the Music button (or for a few seconds after tapping it on a phone).
   0 is mute, 100 is full. Moving it above 0 starts the music if it was off. The level is remembered on this device. */
const volIn = $("musicVol"), volOut = $("musicVolOut");
function showVolume(v){ volIn.value = v; volOut.textContent = v === 0 ? "Mute" : v; volIn.style.setProperty("--fill", v + "%"); }
{ let saved = 70; try{ const x = parseInt(localStorage.getItem("skyline.musicVol"), 10); if (x >= 0 && x <= 100) saved = x; }catch(e){}
  setMusicVolume(saved/100); showVolume(saved); }
volIn.addEventListener("input", () => {
  const v = +volIn.value; setMusicVolume(v/100); showVolume(v); try{ localStorage.setItem("skyline.musicVol", String(v)); }catch(e){}
  if (v > 0 && !audio.music){ setMusic(true); $("musicBtn").setAttribute("aria-pressed", String(audio.music)); }
});
let volPeekT = null;
function peekVolume(){ if (!matchMedia("(hover: none)").matches) return; const w = $("volWrap"); w.classList.add("open"); clearTimeout(volPeekT); volPeekT = setTimeout(() => w.classList.remove("open"), 3500); }
volIn.addEventListener("pointerdown", () => clearTimeout(volPeekT));
volIn.addEventListener("change", () => { if (matchMedia("(hover: none)").matches){ clearTimeout(volPeekT); volPeekT = setTimeout(() => $("volWrap").classList.remove("open"), 2000); } });
$("sfxBtn").onclick = () => { audio.sfx = !audio.sfx; if (audio.sfx) ensureAudio(); $("sfxBtn").setAttribute("aria-pressed", String(audio.sfx)); };
$("overlay").addEventListener("click", e => { if (e.target === $("overlay") && app.mode && app.s && app.s.status !== "lobby") closeSheet(); });

(async function init(){
  const fbReady = typeof FIREBASE_CONFIG === "object" && FIREBASE_CONFIG && !!FIREBASE_CONFIG.apiKey;
  app.online = (window.claude && window.claude.use) || fbReady ? "checking" : "local";
  board.start(); setState(demoState(), {reset:true}); showHome();
  /* online rooms: claude.ai artifact runtime, or Firebase on your own site (js/net.js) */
  try{
    const be = await connectBackend(); app.backend = be.kind;
    if (be.kind !== "none"){
      app.db = be.db; app.user = be.user; app.me = await be.user.id();
      const w = await be.user.can("data.write"); if (w === false) app.readOnly = true;
    }
  }catch(e){ app.db = null; }
  app.online = app.backend === "none" && !(window.claude && window.claude.use) ? (fbReady ? "fbfail" : "local") : app.readOnly ? "viewonly" : app.db && app.me ? "ok" : "off";
  if (!app.mode && $("overlay").dataset.view === "home"){
    /* redraw the home screen now that we know, keeping anything already typed */
    const nm = $("nameIn") ? $("nameIn").value : "", cd = $("codeIn") ? $("codeIn").value : "";
    showHome(); if (nm) $("nameIn").value = nm; if (cd && !$("codeIn").disabled) $("codeIn").value = cd;
  }
})();
