"use strict";
/* ================= RULES ENGINE ================= */
const clone = o => JSON.parse(JSON.stringify(o));
/* A fair random whole number from 0 to n-1 (n up to 256), from the browser's cryptographic randomness (the same source
   used for passwords and keys). A random byte is 0 to 255; bytes from the highest multiple of n up are thrown away and
   redrawn, so every result is exactly as likely. Falls back to Math.random only where crypto is missing.
   Used for the dice (rnd6) and for picking who goes first. */
const RAND_BYTE = new Uint8Array(1);
function fairRandom(n){
  const c = typeof crypto !== "undefined" && crypto.getRandomValues ? crypto : null;
  if (!c) return Math.floor(Math.random()*n);
  const limit = 256 - (256 % n);
  do { c.getRandomValues(RAND_BYTE); } while (RAND_BYTE[0] >= limit);
  return RAND_BYTE[0] % n;
}
/* One die, 1 to 6 */
function rnd6(){ return 1 + fairRandom(6); }
/* The dice record: every roll of the game, per player (s.diceStats[playerId]): how many rolls, the total of all rolls,
   how many doubles, how often each face came up, and which browser (or "Bot", "Auto move") made the rolls.
   The Dice stats view in main.js compares each player with fair dice. */
function recordRoll(s, p, d1, d2, by){
  const all = s.diceStats = s.diceStats || {};
  const r = all[p.id] = all[p.id] || {n:0, sum:0, dbl:0, faces:[0, 0, 0, 0, 0, 0], by:{}};
  r.n++; r.sum += d1 + d2; if (d1 === d2) r.dbl++; r.faces[d1 - 1]++; r.faces[d2 - 1]++;
  const b = String(by || "Unknown").slice(0, 30); r.by[b] = (r.by[b] || 0) + 1;
}
/* This game's Quick settings, with defaults filled in */
function rules(s){ return Object.assign({}, DEFAULT_SETTINGS, s && s.rules); }
function money(n){ n = Math.round(n); const neg = n < 0; n = Math.abs(n);
  const s = n >= 1000 ? (n/1000).toFixed(n % 1000 === 0 ? 0 : n % 100 === 0 ? 1 : 2) + "M" : n + "K"; return (neg ? "-" : "") + "₹" + s; }
/* A player's money written out in full, in groups of three with spaces: 1500 becomes ₹1 500 000. Prices keep the short money() form.
   The gaps are non-breaking spaces, so the amount never wraps onto two lines. */
function moneyFull(n){ n = Math.round(n*1000); return (n < 0 ? "-" : "") + "₹" + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"); }
/* ---------- Per-game board layout ----------
   s.layout maps tile index to {name, code, price, g} for cities and {name, code, region} for beaches. applyLayout writes
   it into TILES, so the rest of the code keeps reading TILES[i]. Games saved without a valid layout use the board in config.js. */
/* Inland trios, coastal stacks (a beach plus the cities next to it) and the inland pair. Any region with enough cities can
   go in a slot: one with beaches in a coastal slot, one without in an inland slot. */
const TRIO_SLOTS = [[1,2,3], [9,10,12], [17,19,20]];
const COAST_SLOTS = [{beach:4, cities:[5,6,7]}, {beach:13, cities:[14,15]}, {beach:21, cities:[22,23]}, {beach:29, cities:[30,31]}];
const INLAND_PAIR_SLOTS = [[25,26]];
const LAYOUT_SLOTS = [...TRIO_SLOTS.flat(), ...COAST_SLOTS.flatMap(c => [c.beach, ...c.cities]), ...INLAND_PAIR_SLOTS.flat()];
const BASE_LAYOUT = Object.fromEntries(LAYOUT_SLOTS.map(i => { const t = TILES[i]; return [i, t.type === "city" ? {name:t.name, code:t.code, price:t.price, g:t.g} : {name:t.name, code:t.code, region:t.region}]; }));
const shuffled = a => { a = a.slice(); for (let k = a.length - 1; k > 0; k--){ const j = Math.floor(Math.random()*(k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
/* Picks n of a region's cities at random. The first one, its star, is in STAR_CHANCE of the time. lead: the code of a city that is always in. */
function pickCities(r, n, lead){
  const must = r.cities.find(c => c[1] === lead); if (must) return [must, ...shuffled(r.cities.filter(c => c !== must)).slice(0, n - 1)];
  const [star, ...rest] = r.cities;
  return rest.length < n || Math.random() < STAR_CHANCE ? [star, ...shuffled(rest).slice(0, n - 1)] : shuffled(rest).slice(0, n);
}
/* Deals PRICE_LIST out to the cities on this board: {code: price}. Each city's score mixes its place from smallest to
   biggest with luck (PRICE_SURPRISE). The lowest score gets the lowest price on the list, and so on up.
   hosts are the codes of the cities hosting a celebration. Every city is dealt its price as in a normal game first, so the
   other cities cost what they always would. Then each host gets one of the highest prices on the list, times
   CELEBRATION_PRICE, instead. */
function dealPrices(cities, hosts = []){
  const bySize = shuffled(cities).sort((a, b) => a[2] - b[2]), last = cities.length - 1, list = PRICE_LIST.slice().sort((a, b) => a - b);
  const order = bySize.map((c, k) => ({code:c[1], score:(1 - PRICE_SURPRISE)*k/last + PRICE_SURPRISE*Math.random()})).sort((a, b) => a.score - b.score);
  const cheap = new Set(shuffled(cities).slice(0, Math.floor(Math.random()*(BARGAINS.max + 1))).map(c => c[1]));   // this game's bargains
  const out = {};
  const top = shuffled(list.slice(-Math.max(1, hosts.length)));   // the festival prices: as many of the highest as there are hosts
  order.forEach((o, k) => {
    const host = hosts.indexOf(o.code); let p = (host >= 0 ? top[host]*CELEBRATION_PRICE : list[k])*(1 + (Math.random()*2 - 1)*PRICE_JITTER);
    if (host < 0 && cheap.has(o.code)) p *= BARGAINS.from + Math.random()*(BARGAINS.to - BARGAINS.from);
    out[o.code] = Math.max(40, Math.round(p/10)*10);
  });
  return out;
}
/* Which festival a new game celebrates: the id of one in CELEBRATIONS, or null for the plain board */
function pickCelebration(){ return SHUFFLE_CITIES && Math.random() < CELEBRATION_CHANCE ? shuffled(Object.keys(CELEBRATIONS))[0] || null : null; }
/* The festival game s celebrates, or null. Its host region must be on the board. */
function celebrationOf(s){ const c = s && s.celebration && CELEBRATIONS[s.celebration]; return c && TILES.some(t => t.g === c.region) ? c : null; }
/* True when city i hosts this game's celebration */
function isHostCity(s, i){ const c = celebrationOf(s); return !!c && TILES[i].g === c.region; }
/* A new board: picks a region for every slot (no region twice), then its cities and beach, then the prices.
   party: the CELEBRATIONS entry this game celebrates. Its region gets a random slot that fits. */
function makeLayout(party){
  const slots = [...COAST_SLOTS, ...TRIO_SLOTS.map(cities => ({cities})), ...INLAND_PAIR_SLOTS.map(cities => ({cities}))];
  const free = shuffled(REGIONS), L = {}, all = [], fits = (r, slot) => !!(r.beaches && r.beaches.length) === (slot.beach != null) && r.cities.length >= slot.cities.length;
  const host = party && region(party.region), home = host && shuffled(slots.filter(slot => fits(host, slot)))[0];
  if (party && !home){ console.warn(party.name + " has no host region that fits the board."); return null; }
  /* the biggest slots choose first, so a region with only two cities can't be left for a three-city slot */
  for (const slot of slots.sort((a, b) => b.cities.length - a.cities.length)){
    const k = free.findIndex(r => slot === home ? r === host : r !== host && fits(r, slot));
    if (k < 0){ console.warn("REGIONS don't fill the board. Using the default board."); return null; }
    const r = free.splice(k, 1)[0], cities = shuffled(pickCities(r, slot.cities.length, r === host ? party.lead : null));
    cities.forEach((c, j) => { L[slot.cities[j]] = {name:c[0], code:c[1], g:r.id}; }); all.push(...cities);
    if (slot.beach != null){ const b = shuffled(r.beaches)[0]; L[slot.beach] = {name:b[0], code:b[1], region:r.id}; }
  }
  if (PRICE_LIST.length !== all.length){ console.warn("PRICE_LIST needs " + all.length + " prices, one per city. Using the default board."); return null; }
  const dealt = dealPrices(all, host ? Object.values(L).filter(t => t.g === host.id).map(t => t.code) : []);
  Object.values(L).forEach(t => { if (t.g) t.price = dealt[t.code]; });
  return L;
}
/* The regions on this game's board, in tile order */
function boardRegions(){ return [...new Set(TILES.filter(t => t.g).map(t => t.g))]; }
/* Gives the regions on the board eight different colors (GROUPS). It depends only on the board, so every device agrees. */
function setGroupColors(){
  const left = new Set(Object.keys(SET_COLORS)), waiting = [], give = (id, c) => { left.delete(c); Object.assign(GROUPS[id], SET_COLORS[c]); };
  boardRegions().forEach(id => { const want = region(id).color; if (left.has(want)) give(id, want); else waiting.push(id); });
  waiting.forEach(id => { const c = [...left][0]; if (c) give(id, c); });
}
function applyLayout(layout){
  const ok = layout && !Array.isArray(layout) && LAYOUT_SLOTS.every(i => layout[i] && (!layout[i].g || GROUPS[layout[i].g]));
  const L = ok ? layout : BASE_LAYOUT; LAYOUT_SLOTS.forEach(i => Object.assign(TILES[i], L[i]));
  setGroupColors();
}
/* The name of level l in tile i's city: like LEVEL_NAMES, but the top level is the city's landmark if it has one (LANDMARKS) */
function levelName(l, i){ const mark = l === 5 && TILES[i] && LANDMARKS[TILES[i].code]; return mark ? mark.name : LEVEL_NAMES[l]; }
/* The top level for a sentence: "a Hotel" or "the Taj Mahal" */
function topName(i){ return TILES[i] && LANDMARKS[TILES[i].code] ? "the " + levelName(5, i) : "a Hotel"; }
function upgCost(t, lvl){ return lvl === 1 ? t.price : Math.round(t.price * (lvl === 5 ? 1 : 0.5)); }
function costRange(t, from, to){ let c = 0; for (let l = from+1; l <= to; l++) c += upgCost(t, l); return c; }
function tileValue(i, st){ const t = TILES[i]; if (t.type === "beach") return t.price; return costRange(t, 0, st.l); }
function owned(s, pid){ return Object.keys(s.own).map(Number).filter(i => s.own[i] && s.own[i].o === pid); }
function groupComplete(s, pid, g){ return TILES.every((t, i) => t.g !== g || (s.own[i] && s.own[i].o === pid)); }
function byId(s, id){ return s.players.find(p => p.id === id); }
function cityRent(s, i, level, ownerId){ const t = TILES[i]; let r = t.price * MULT[level-1];
  if (TILES.every((u, j) => u.g !== t.g || j === i || (s.own[j] && s.own[j].o === ownerId))) r *= 2;
  if (s.expo === i) r *= 2;
  if (s.festivals && s.festivals.includes(i)) r *= FESTIVALS.rentMult;
  if (s.epidemics && s.epidemics[t.g] >= (s.round || 1)) r *= .5;   // Epidemic card
  if (s.blackouts && s.blackouts[i] >= (s.round || 1)) r = 0;       // Blackout card
  return Math.round(r); }
function rentOf(s, i){
  const st = s.own[i]; if (!st) return 0; const t = TILES[i];
  if (t.type === "beach") return beachRent(owned(s, st.o).filter(j => TILES[j].type === "beach").length);
  return cityRent(s, i, st.l, st.o);
}
/* Beach rent depends on how many beaches the owner has: 1 = ₹25K, 2 = ₹50K, 3 = ₹100K, 4 = ₹200K */
function beachRent(n){ return 25 * Math.pow(2, Math.max(1, n) - 1); }
function netWorth(s, p){ return p.cash + owned(s, p.id).reduce((a, i) => a + tileValue(i, s.own[i]), 0); }
function say(s, m){ s.log.push(m); if (s.log.length > 40) s.log.splice(0, s.log.length - 40); }
/* Highest level a player may build right now. On their first lap (before passing Start) it is FIRST_LAP_MAX_LEVEL. */
/* With "build several levels in one visit" off, a city grows one level per visit */
function stepCap(s, cur){ return rules(s).directBuild ? 5 : cur + 1; }
function buildCap(p){ return p.laps == null || p.laps >= 1 ? 5 : FIRST_LAP_MAX_LEVEL; }   // saves from before laps existed count as past lap 1
function passStart(s, p){ const b = rules(s).lapBonus; p.cash += b; p.laps = (p.laps || 0) + 1; say(s, b ? `${p.name} passed Start and collected ${money(b)}.` : `${p.name} passed Start.`);
  if (p.laps === 1 && FIRST_LAP_MAX_LEVEL < 5) say(s, `${p.name} finished the first lap. ${LEVEL_NAMES[FIRST_LAP_MAX_LEVEL + 1]}, Hotels and landmarks are unlocked.`); }
function upgradeOptions(s, p, i){
  const t = TILES[i], st = s.own[i], opts = []; if (!st || t.type !== "city") return opts; const cap = Math.min(buildCap(p), stepCap(s, st.l));
  if (st.l < 4){ for (let l = st.l+1; l <= Math.min(4, cap); l++){ const c = costRange(t, st.l, l); if (c <= p.cash) opts.push({to:l, cost:c}); } }
  else if (st.l === 4 && cap >= 5){ const c = upgCost(t, 5); if (c <= p.cash) opts.push({to:5, cost:c}); }
  return opts;
}
/* Records a payment for the money animation: from a player to another player, or to the bank (to = null) */
/* from = null means the bank pays (a bonus). Several payments can happen in one move, so the last few are kept in s.txs. */
function txn(s, fromId, toId, amt){ if (!(amt > 0)) return; s.txSeq = (s.txSeq || 0) + 1; s.tx = {from:fromId, to:toId, amt, seq:s.txSeq};
  s.txs = (s.txs || []).concat([s.tx]).slice(-8); }
function setMove(s, p, kind, from, to){ s.moveSeq = (s.moveSeq||0) + 1; s.lastMove = {pid:p.id, kind, from, to, seq:s.moveSeq}; }
function walk(s, p, n){ const from = p.pos, to = (from + n) % N; if (to < from) passStart(s, p); p.pos = to; setMove(s, p, "walk", from, to); }
/* A Chance card that moves you a few tiles (Shortcut +4, Wrong exit -3). The board walks you to the Chance tile first,
   shows the card, then walks you on tile by tile (lastMove kind "cardwalk", steps). Going forward past Start still pays. */
function cardWalk(s, p, steps){ const from = p.pos, to = (from + steps + N) % N; if (steps > 0 && to < from) passStart(s, p); p.pos = to; setMove(s, p, "cardwalk", from, to); s.lastMove.steps = steps; }
function jumpTo(s, p, to, viaStart){ const from = p.pos; if (viaStart && to < from) passStart(s, p); p.pos = to; setMove(s, p, "jump", from, to); }
/* kind "chase": the board shows the player chased round to Lost Island by a dog (only for show: no rent, no Start money) */
function sendJail(s, p, kind){ const from = p.pos; p.pos = 8; p.jail = 1; p.flight = false; s.extra = false; setMove(s, p, kind || "jump", from, 8); }
function bankrupt(s, p){
  p.bankrupt = true; p.cash = 0; p.flight = false; p.jail = 0;
  owned(s, p.id).forEach(i => { delete s.own[i]; });
  if (s.expo != null && !s.own[s.expo]) s.expo = null;
  say(s, `${p.name} went bankrupt. Their properties return to the market.`);
}
/* What the bank pays for a property */
function saleValue(s, i){ return Math.floor(tileValue(i, s.own[i]) * SELL_RATE); }
function sellTile(s, p, i){ const got = saleValue(s, i); delete s.own[i]; if (s.expo === i) s.expo = null; p.cash += got; say(s, `${p.name} sold ${TILES[i].name} for ${money(got)} to raise cash.`); }
/* Sells the cheapest properties first until p has "need" in cash or nothing is left */
function liquidate(s, p, need){
  const list = owned(s, p.id).sort((a, b) => tileValue(a, s.own[a]) - tileValue(b, s.own[b]));
  while (p.cash < need && list.length) sellTile(s, p, list.shift());
}
function pay(s, from, to, amt){
  if (amt <= 0) return;
  if (from.cash < amt) liquidate(s, from, amt);
  const actual = Math.min(amt, from.cash); from.cash -= actual; if (to) to.cash += actual;
  if (actual < amt) bankrupt(s, from);
  return actual;
}
/* ---------- Debts ----------
   charge() is how the current player pays rent, tax, fines and the boat off Lost Island. If a human player can't cover it
   but owns property, the game pauses with pending {k:"debt"} so they can pick cities to sell, sell automatically or go
   bankrupt. "after" says what happens once it's paid: finish the turn, or walk on (after the boat). Bots sell automatically. */
/* Payments to the bank that get the cash stack animation, like a purchase */
const BANK_ANIM = {tax:true, fine:true};
/* "Not enough money" moments that don't pause the game for a choice (a bot that can't buy, anyone short on a payment who
   sells automatically or goes broke). main.js shows them to every player as the blue band, with the player's name.
   k is "buy", "takeover" or "pay" (why says what for). The ones that wait for a person (pending buy, takeover or debt)
   are shown from s.pending instead. */
function poorAlert(s, p, k, tile, why){ s.alertSeq = (s.alertSeq || 0) + 1; s.alert = {seq:s.alertSeq, pid:p.id, k, tile, why}; }
function charge(s, p, to, amt, why, msg, after){
  if (amt <= 0) return true;
  if (p.cash < amt && !p.bot && s.players[s.turn] === p && owned(s, p.id).length){
    s.phase = "act"; s.pending = {k:"debt", amt, to:to ? to.id : null, why, msg, after:after || {k:"finish"}};
    say(s, `${p.name} needs ${money(amt)} but only has ${money(p.cash)}.`); return false;
  }
  if (p.cash < amt) poorAlert(s, p, "pay", null, why);   // short: sells automatically (or goes broke) below
  say(s, msg); const got = pay(s, p, to, amt); if (to || BANK_ANIM[why]) txn(s, p.id, to ? to.id : null, got); return true;
}
/* Pays the debt once there is enough cash, then carries on with the turn. Returns false if still short. */
function settleDebt(s, p){
  const d = s.pending; if (p.cash < d.amt) return false;
  say(s, d.msg); pay(s, p, d.to ? byId(s, d.to) : null, d.amt); if (d.to || BANK_ANIM[d.why]) txn(s, p.id, d.to || null, d.amt); s.pending = null;
  if (d.after.k === "walk"){ s.phase = "roll"; walk(s, p, d.after.n); resolve(s, p); } else finish(s);
  return true;
}
/* Gives up: the creditor gets whatever cash is left and the properties go back to the market */
function giveUp(s, p){
  const d = s.pending, to = d && d.to ? byId(s, d.to) : null; s.pending = null;
  if (to){ to.cash += p.cash; txn(s, p.id, to.id, p.cash); } bankrupt(s, p); finish(s);
}
function win(s, p, reason){ s.status = "over"; s.phase = "over"; s.winner = p ? p.id : null; s.winReason = reason; s.pending = null; if (p) say(s, `${p.name} wins. ${reason}.`); }
function checkWin(s){
  if (s.status !== "playing") return;
  const alive = s.players.filter(p => !p.bankrupt);
  if (alive.length <= 1){ win(s, alive[0], "Last tycoon standing"); return; }
  const R = rules(s);
  for (const p of alive){
    if (R.tripleMonopoly && boardRegions().filter(g => groupComplete(s, p.id, g)).length >= 3) return win(s, p, "Triple Monopoly, three full color sets");
    if (R.beachMonopoly && owned(s, p.id).filter(i => TILES[i].type === "beach").length === 4) return win(s, p, "Beach Monopoly, all four beaches");
    if (R.lineMonopoly) for (const side of SIDES) if (side.every(i => s.own[i] && s.own[i].o === p.id)) return win(s, p, "Line Monopoly, every city on one side of the board");
  }
}
/* Escape card: used by itself when a stranded player's turn starts, so they roll as normal. s.freed lets the prompt say so. */
function useEscapeCard(s, p){
  if (!p.jail || !p.passes) return;
  p.passes--; p.jail = 0; s.freed = p.id; say(s, `${p.name}'s escape card got them off Lost Island.`);
}
function nextTurn(s){
  s.doubles = 0; s.extra = false; s.freed = null; const n = s.players.length; let i = s.turn;
  for (let k = 0; k < n; k++){ i = (i + 1) % n; if (!s.players[i].bankrupt) break; }
  const f = s.first || 0, rel = j => (j - f + n) % n;   // seats counted from whoever went first, so a round ends when play gets back to them
  if (rel(i) <= rel(s.turn)){ s.round = (s.round||1) + 1; endEvents(s); if (timeUp(s)) return endOnTime(s); }
  s.turn = i; const p = s.players[i]; s.phase = p.flight ? "fly" : "roll"; s.pending = null;
  useEscapeCard(s, p);
}
/* Play time: once it runs out, the round in progress finishes and the richest tycoon (cash plus property) wins */
function timeUp(s){ return !!s.endsAt && Date.now() >= s.endsAt; }
function endOnTime(s){
  const best = s.players.filter(p => !p.bankrupt).sort((a, b) => netWorth(s, b) - netWorth(s, a))[0];
  say(s, "Time's up."); win(s, best, `Time's up. Richest tycoon with ${money(netWorth(s, best))}`);
}
/* Applies the Quick settings when a game starts: starting cash, festivals and the play clock */
/* Hands a player's seat to a bot (they left or kept missing turns). Their cities and money stay in the game. */
const MISSED_TURNS_FOR_BOT = 2;
function handOver(s, p, msg){ p.bot = true; p.left = true; p.missed = 0; say(s, msg); }
function startGame(s){
  const R = rules(s); s.rules = R; applyLayout(s.layout); s.moveAt = Date.now();
  s.players.forEach(p => { p.cash = R.startCash; });
  const party = celebrationOf(s); if (party) say(s, `${party.name}! ${regionCities(party.region)} host the celebrations. They cost more and earn more rent.`);
  pickFestivals(s); s.endsAt = R.playTime ? Date.now() + R.playTime*60000 : null;
}
/* Picks the festival cities once, when the game starts. They stay for the whole game. */
function pickFestivals(s){
  const F = FESTIVALS, count = rules(s).festivals; s.festivals = []; if (!count) return;
  const pool = TILES.map((t, i) => i).filter(i => TILES[i].type === "city" && !isHostCity(s, i));   // cities hosting a celebration are dear enough already
  for (let k = pool.length - 1; k > 0; k--){ const j = Math.floor(Math.random()*(k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
  s.festivals = pool.slice(0, count).sort((a, b) => a - b);
  const names = s.festivals.map(i => TILES[i].name), list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
  say(s, `Festival! Crowds pour into ${list}. Rent there is ${F.rentMult === 2 ? "doubled" : F.rentMult + "x"}.`);
}
/* Blackouts and epidemics end once their last round has passed */
function endEvents(s){
  const r = s.round || 1;
  Object.keys(s.blackouts || {}).forEach(i => { if (s.blackouts[i] < r){ delete s.blackouts[i]; say(s, `The lights are back on in ${TILES[i].name}.`); } });
  Object.keys(s.epidemics || {}).forEach(g => { if (s.epidemics[g] < r){ delete s.epidemics[g]; say(s, `The epidemic in ${regionCities(g)} is over.`); } });
}
function finish(s){
  s.pending = null; checkWin(s); if (s.status === "over") return;
  const p = s.players[s.turn];
  if (!p.bankrupt && s.extra && p.jail === 0){ s.extra = false; s.phase = p.flight ? "fly" : "roll"; return; }
  nextTurn(s);
}
function offerUpgradeOrFinish(s, p, i){
  if (TILES[i].type === "city" && upgradeOptions(s, p, i).length){ s.phase = "act"; s.pending = {k:"upgrade", tile:i}; return; }
  if (TILES[i].type === "city") noBuildNotice(s, p, i);
  finish(s);
}
/* Landing on your own city with nothing to build: say why, so it doesn't look like the build card went missing.
   s.notice is shown as a toast to that player (main.js) once the walk is over. */
function noBuildNotice(s, p, i){
  const t = TILES[i], st = s.own[i]; if (!st) return; let you, log;
  if (st.l >= 5){ you = `${t.name} already has ${topName(i)}.`; log = `${p.name}'s ${t.name} already has ${topName(i)}.`; }
  else if (buildCap(p) <= st.l){ const next = levelName(st.l + 1, i); you = `${next} in ${t.name} unlocks after your first lap.`; log = `${p.name} can't build ${next} in ${t.name} before finishing the first lap.`; }
  else { you = `Not enough money to build in ${t.name}.`; log = `${p.name} can't afford to build in ${t.name}.`; }
  say(s, log); s.noticeSeq = (s.noticeSeq || 0) + 1; s.notice = {pid:p.id, msg:you, seq:s.noticeSeq};
}
/* ---------- Chance cards ---------- */
const pickOne = a => a[Math.floor(Math.random()*a.length)];
/* The cities of a color set, for messages: "Mumbai and Pune" */
function regionCities(g){ const n = TILES.filter(t => t.g === g).map(t => t.name); return n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n[n.length - 1] : n[0] || "a region"; }
/* A Shield blocks one setback aimed at player p. Returns true when it did. */
function shielded(s, p, what){ if (!p || !p.shield) return false; p.shield--; say(s, `${p.name}'s Shield blocked the ${what}.`); return true; }
/* Cities p can grow by one level for free (first lap rule applies) */
function freeBuildOptions(s, p){ const cap = buildCap(p); return owned(s, p.id).filter(i => TILES[i].type === "city" && s.own[i].l < 5 && s.own[i].l + 1 <= cap); }
/* Rival cities p can force-buy at their normal value. Hotels and beaches are safe. */
/* A player with a Shield is off limits: rivals can't pick their cities for Force sale, Demolition, Earthquake or Blackout.
   safe(s, o) is true for such a player. (Their Shield stays for the next rent or setback.) */
const safe = (s, o) => !!(o && o.shield > 0);
function forceSaleOptions(s, p){ return Object.keys(s.own).map(Number).filter(i => { const st = s.own[i], o = byId(s, st.o); return st.o !== p.id && o && !o.bankrupt && !safe(s, o) && (TILES[i].type === "city" && st.l < 5) && tileValue(i, st) <= p.cash; }); }
/* Rival cities with at least House 1 that the Demolition card can knock down one level. Hotels count too. */
function demolishOptions(s, p){ return Object.keys(s.own).map(Number).filter(i => { const st = s.own[i], o = byId(s, st.o); return TILES[i].type === "city" && st.o !== p.id && o && !o.bankrupt && !safe(s, o) && st.l >= 2; }); }
/* Chance cards that make you pick a city. They can't be skipped: if time runs out, a random city is picked. */
/* Cities p can give away with the Gift a city card (any of their cities, Hotels too), and the rivals who can receive one */
/* "Riya's cities are safe behind a Shield." when shielded rivals own cities (for the log and the pick hint), else "" */
function shieldNote(s, p){ const who = s.players.filter(o => o.id !== p.id && !o.bankrupt && safe(s, o) && owned(s, o.id).some(i => TILES[i].type === "city")).map(o => o.name);
  return who.length ? `${who.length > 1 ? who.slice(0, -1).join(", ") + " and " + who[who.length - 1] : who[0]}'s cities are safe behind a Shield.` : ""; }
function giftOptions(s, p){ return owned(s, p.id).filter(i => TILES[i].type === "city"); }
function giftTargets(s, p){ return s.players.filter(o => o.id !== p.id && !o.bankrupt); }
/* Rival cities the Earthquake card can wipe out: any rival city that isn't a Hotel (beaches are safe) */
function quakeOptions(s, p){ return Object.keys(s.own).map(Number).filter(i => { const st = s.own[i], o = byId(s, st.o); return TILES[i].type === "city" && st.o !== p.id && o && !o.bankrupt && !safe(s, o) && st.l < 5; }); }
/* The Grand Expo is a carnival of its own, so it can only go to a city of yours that doesn't already host a festival */
function expoOptions(s, p){ return owned(s, p.id).filter(i => TILES[i].type === "city" && !(s.festivals || []).includes(i) && !isHostCity(s, i)); }
/* Rival cities the Blackout card can cut the power in: any level, Hotels and landmarks too, but not one that is already dark (beaches are safe) */
function blackoutOptions(s, p){ return Object.keys(s.own).map(Number).filter(i => { const st = s.own[i], o = byId(s, st.o); return TILES[i].type === "city" && st.o !== p.id && o && !o.bankrupt && !safe(s, o) && !(s.blackouts && s.blackouts[i]); }); }
const CHANCE_PICKS = {freebuild:freeBuildOptions, forcebuy:forceSaleOptions, demolish:demolishOptions, gift:giftOptions, quake:quakeOptions, blackout:blackoutOptions};
function chanceOptions(s, p, k){ return CHANCE_PICKS[k] ? CHANCE_PICKS[k](s, p) : []; }
/* Picks a Chance card, by weight (CARDS in config.js: weight 1 by default; give a card a weight to make it rarer or more common) */
/* The share of the board's cities (0 to 1) that have a Hotel or landmark */
function topLevelShare(s){ const cities = TILES.map((t, i) => i).filter(i => TILES[i].type === "city"); return cities.length ? cities.filter(i => s.own[i] && s.own[i].l === 5).length/cities.length : 0; }
/* How likely card c is in game s: its weight, and more for the Meteor shower on a crowded board (METEORS) */
function cardWeight(c, s){ const w = c.weight ?? 1; return c.id === "meteor" && s && topLevelShare(s) >= METEORS.crowded ? w*METEORS.crowdedWeight : w; }
function pickCard(s){
  const total = CARDS.reduce((a, c) => a + cardWeight(c, s), 0); let x = Math.random()*total;
  for (const c of CARDS){ x -= cardWeight(c, s); if (x < 0) return c; }
  return CARDS[CARDS.length - 1];
}
/* Big earthquake and Meteor shower: any owned property of a player still in the game, a Hotel or a beach included, even the drawer's own */
function megaQuakeTargets(s){ return Object.keys(s.own).map(Number).filter(i => { const st = s.own[i], o = st && byId(s, st.o); return o && !o.bankrupt; }); }
/* Draws one of these properties at random, by DISASTER_TICKETS: the drawer's (p's) own are less likely */
function drawDisaster(s, p, hits){
  const tickets = hits.flatMap(i => Array(s.own[i].o === p.id ? DISASTER_TICKETS.own : DISASTER_TICKETS.rival).fill(i));
  return tickets[fairRandom(tickets.length)];
}
function drawCard(s, p){
  const c = pickCard(s), until = (s.round || 1) + EVENT_ROUNDS;
  s.cardSeq = (s.cardSeq||0) + 1; s.card = {id:c.id, kind:c.kind, title:c.title, text:c.text, pid:p.id, seq:s.cardSeq};
  say(s, `${p.name} drew Chance: ${c.title}. ${c.text}`);
  switch (c.id){
    case "shield": p.shield = (p.shield || 0) + 1; return finish(s);
    case "freebuild":
      if (freeBuildOptions(s, p).length){ s.phase = "act"; s.pending = {k:"freebuild"}; return; }
      say(s, `${p.name} has no city to build on yet.`); return finish(s);
    case "taxfree": p.taxFree = true; return finish(s);
    case "pass": p.passes = (p.passes || 0) + 1; return finish(s);
    case "forward": cardWalk(s, p, 4); return resolve(s, p);
    case "bonus": p.cash += 150; txn(s, null, p.id, 150); return finish(s);
    case "bday": s.players.forEach(o => { if (o !== p && !o.bankrupt) txn(s, o.id, p.id, pay(s, o, p, 30)); }); return finish(s);
    case "jail": if (!shielded(s, p, "trip to Lost Island")) sendJail(s, p, "chase"); return finish(s);
    case "megaquake": {   // nobody chooses: a random property is wiped out, buildings and all; a Shield can't stop nature
      const hits = megaQuakeTargets(s), mine = i => s.own[i].o === p.id;
      if (!hits.length){ say(s, "The ground shakes, but nobody owns anything yet."); return finish(s); }
      /* with no rival property, the drawer's own would be hit every time, so nothing falls */
      if (hits.every(mine)){ say(s, "The ground shakes, but nothing falls."); return finish(s); }
      const i = drawDisaster(s, p, hits), owner = byId(s, s.own[i].o), what = levelName(s.own[i].l, i) || "property";
      delete s.own[i]; if (s.expo === i) s.expo = null;
      s.quakeSeq = (s.quakeSeq || 0) + 1; s.bigQuake = {tile:i, seq:s.quakeSeq};   // the board shakes and the building falls once the card closes
      say(s, `A big earthquake flattened ${owner.name}'s ${TILES[i].type === "beach" ? "resort on" : what + " in"} ${TILES[i].name}. It is up for sale again.`);
      return finish(s);
    }
    case "meteor": {   // METEORS.count different properties drop one level; like the Big earthquake, a Shield can't stop it
      let hits = megaQuakeTargets(s);
      if (!hits.length || hits.every(i => s.own[i].o === p.id)){ say(s, "The meteors burned up in the sky. Nothing was hit."); return finish(s); }
      const tiles = [], news = [];
      while (hits.length && tiles.length < METEORS.count){
        const i = drawDisaster(s, p, hits), st = s.own[i]; hits = hits.filter(h => h !== i);
        const gone = TILES[i].type === "beach" || st.l <= 1; tiles.push({i, gone});
        news.push(`${byId(s, st.o).name}'s ${TILES[i].name} (${gone ? "wiped out" : "now " + levelName(st.l - 1, i)})`);
      }
      tiles.forEach(({i, gone}) => { if (!gone){ s.own[i].l--; return; } delete s.own[i]; if (s.expo === i) s.expo = null; });
      s.meteorSeq = (s.meteorSeq || 0) + 1; s.meteors = {tiles, seq:s.meteorSeq};   // the board plays the shower once the card closes
      say(s, `Meteors hit ${news.join(", ")}.`);
      return finish(s);
    }
    case "quake":   // the drawer picks a rival city to wipe out (see the "quake" action)
      if (quakeOptions(s, p).length){ s.phase = "act"; s.pending = {k:"quake"}; return; }
      say(s, shieldNote(s, p) || "The ground shook, but no rival city could fall."); return finish(s);
    case "blackout":   // the drawer picks a rival city to leave without power (see the "blackout" action)
      if (blackoutOptions(s, p).length){ s.phase = "act"; s.pending = {k:"blackout"}; return; }
      say(s, shieldNote(s, p) || "The power grid held. No rival city could go dark."); return finish(s);
    case "fine": if (!shielded(s, p, "fine") && !charge(s, p, null, 100, "fine", `${p.name} paid a ${money(100)} fine.`)) return; return finish(s);
    case "back": { if (shielded(s, p, "wrong exit")) return finish(s); cardWalk(s, p, -3); return resolve(s, p); }
    case "epidemic": {
      const gs = [...new Set(Object.keys(s.own).map(Number).filter(i => TILES[i].type === "city").map(i => TILES[i].g))];
      const g = pickOne(gs.length ? gs : boardRegions()); s.epidemics = s.epidemics || {}; s.epidemics[g] = until;
      say(s, `Epidemic in ${regionCities(g)}. Rent there is halved for ${EVENT_ROUNDS} rounds.`); return finish(s);
    }
    case "forcesale":
      if (forceSaleOptions(s, p).length){ s.phase = "act"; s.pending = {k:"forcebuy"}; return; }
      say(s, shieldNote(s, p) || `${p.name} has no rival city to force-buy right now.`); return finish(s);
    case "jet": jumpTo(s, p, 24, true); return resolve(s, p);
    case "gift":
      if (!giftOptions(s, p).length || !giftTargets(s, p).length){ say(s, `${p.name} has no city to give away.`); return finish(s); }
      if (shielded(s, p, "city gift")) return finish(s);
      s.phase = "act"; s.pending = {k:"gift"}; return;
    case "demolish":
      if (demolishOptions(s, p).length){ s.phase = "act"; s.pending = {k:"demolish"}; return; }
      say(s, shieldNote(s, p) || `${p.name} has no rival building to knock down.`); return finish(s);
  }
  return finish(s);
}
function resolve(s, p){
  const i = p.pos, t = TILES[i]; s.pending = null;
  if (t.type === "city" || t.type === "beach"){
    const st = s.own[i];
    if (!st){
      /* People always see the buy popup, even when they can not afford it (then everything in it is locked). Bots just move on. */
      if (p.cash >= t.price || !p.bot){ s.phase = "act"; s.pending = {k:"buy", tile:i}; return; }
      poorAlert(s, p, "buy", i); say(s, `${p.name} can't afford ${t.name} yet.`); return finish(s);
    }
    if (st.o === p.id) return offerUpgradeOrFinish(s, p, i);
    const owner = byId(s, st.o), stuck = owner.jail > 0 && !rules(s).islandRent, r = stuck ? 0 : rentOf(s, i);
    if (stuck) say(s, `${owner.name} is stuck on Lost Island and can't collect rent in ${t.name}.`);
    else if (r === 0) say(s, `${t.name} has no power. ${p.name} pays no rent.`);
    else if (p.shield){ p.shield--; say(s, `${p.name}'s Shield covered the ${money(r)} rent in ${t.name}.`); }
    else if (!charge(s, p, owner, r, "rent", `${p.name} paid ${money(r)} rent to ${owner.name} in ${t.name}.`)) return;
    if (p.bankrupt) return finish(s);
    /* Cities below a Hotel can be bought out. Beaches can not: the visitor just pays rent and moves on. */
    if (s.own[i] && t.type === "city" && s.own[i].l < 5){
      const c = 2 * tileValue(i, s.own[i]);
      if (p.cash >= c || !p.bot){ s.phase = "act"; s.pending = {k:"takeover", tile:i, cost:c}; return; }
      poorAlert(s, p, "takeover", i);   // a bot that can't afford the buyout
    }
    return finish(s);
  }
  switch (t.type){
    case "fortune": return drawCard(s, p);
    case "tax": if (p.taxFree){ p.taxFree = false; say(s, `${p.name}'s tax exemption covered ${t.name}.`); return finish(s); }
    { const amt = Math.round(owned(s, p.id).reduce((a, j) => a + tileValue(j, s.own[j]), 0) * TAX_RATE);
      if (!amt){ say(s, `${p.name} owns no property, so there is no tax to pay.`); return finish(s); }
      if (!charge(s, p, null, amt, "tax", `${p.name} paid ${money(amt)} in ${t.name}.`)) return; return finish(s); }
    case "expo":
      if (expoOptions(s, p).length){ s.phase = "act"; s.pending = {k:"expo"}; return; }
      say(s, owned(s, p.id).some(j => TILES[j].type === "city") ? `${p.name}'s cities already host festivals, so the Grand Expo moves on.` : `${p.name} visited the Grand Expo with nothing to show.`); return finish(s);
    case "jet": p.flight = true; say(s, `${p.name} checked in at the Airport. Next turn they can fly anywhere.`); return finish(s);
    /* Landing on Lost Island strands you: roll doubles, pay the boat or use an escape card to leave (third try: pay and go) */
    case "jail": p.jail = 1; p.flight = false; s.extra = false; say(s, `${p.name} washed up on Lost Island.`); return finish(s);
    default: return finish(s);
  }
}
function act(s0, a){
  if (!s0 || s0.status !== "playing") return {err:"The game isn't running."};
  applyLayout(s0.layout);
  const s = clone(s0); s.card = null;
  const p = s.players[s.turn];
  const E = m => ({err:m});
  /* Online, if a player doesn't move for a while, another player's game moves for them (a.auto).
     Two missed turns in a row and a bot takes over their seat. Any move of their own resets the count. */
  if (a.t !== "leave") s.autoFor = a.auto ? p.id : null;   // the rest of a missed turn plays out quickly
  if (a.t !== "leave"){
    if (a.auto && !p.bot){ if (s.phase === "roll" || s.phase === "fly"){ p.missed = (p.missed || 0) + 1; if (p.missed >= MISSED_TURNS_FOR_BOT) handOver(s, p, `${p.name} missed ${MISSED_TURNS_FOR_BOT} turns. A bot took over.`); } }
    else if (!a.auto && !p.bot) p.missed = 0;
  }
  switch (a.t){
    case "roll": {
      if (s.phase !== "roll") return E("It's not time to roll.");
      useEscapeCard(s, p); s.freed = null;   // a game saved before escape cards were automatic may still hold one here
      const d1 = rnd6(), d2 = rnd6(), dbl = d1 === d2;
      s.dice = [d1, d2]; s.rollId = (s.rollId||0) + 1; s.roller = p.id; recordRoll(s, p, d1, d2, a.by);
      if (p.jail > 0){
        if (dbl){ p.jail = 0; say(s, `${p.name} rolled doubles and sailed off Lost Island.`); walk(s, p, d1+d2); }
        else if (p.jail >= 3){ p.jail = 0; if (!charge(s, p, null, BAIL, "boat", `${p.name} paid ${money(BAIL)} for a boat after three tries.`, {k:"walk", n:d1+d2})) break; if (p.bankrupt){ finish(s); break; } walk(s, p, d1+d2); }
        else { p.jail++; say(s, `${p.name} rolled ${d1}+${d2} and stays on Lost Island.`); finish(s); break; }
      } else {
        /* Any doubles: play the tile, then roll again. Three doubles in a row strand you on Lost Island.
           (Doubles that get you off Lost Island, above, don't give another roll.) */
        const again = dbl && rules(s).doublesAgain;
        if (again){ s.doubles = (s.doubles||0) + 1;
          if (s.doubles >= 3){ say(s, `${p.name} rolled doubles three times in a row and washed up on Lost Island.`); sendJail(s, p); finish(s); break; }
          s.extra = true; }
        say(s, `${p.name} rolled ${d1}+${d2}${again ? ", doubles" : ""}.`);
        walk(s, p, d1+d2);
      }
      resolve(s, p); break;
    }
    case "bail":
      if (s.phase !== "roll" || !p.jail) return E("You're not on Lost Island.");
      if (p.cash < BAIL) return E("Not enough cash for bail.");
      p.cash -= BAIL; p.jail = 0; say(s, `${p.name} paid ${money(BAIL)} for a boat off Lost Island.`); break;
    case "fly": {
      if (s.phase !== "fly") return E("You can't fly now.");
      const to = a.tile; if (!(to >= 0 && to < N) || to === 24 || to === 8) return E("Pick a different tile.");   // no flights to the Airport itself or to Lost Island
      p.flight = false; say(s, `${p.name} flew to ${TILES[to].name}.`); jumpTo(s, p, to, true); resolve(s, p); break;
    }
    case "noFly":
      if (s.phase !== "fly") return E("You can't do that now.");
      p.flight = false; s.phase = "roll"; break;
    case "buy": {
      if (s.phase !== "act" || !s.pending || s.pending.k !== "buy") return E("Nothing to buy.");
      const i = s.pending.tile, t = TILES[i];
      const to = t.type === "city" ? Math.max(1, Math.min(4, stepCap(s, 0), a.to || 1)) : 1;
      if (to > buildCap(p)) return E(`On your first lap you can build up to ${LEVEL_NAMES[buildCap(p)]}.`);
      const cost = t.type === "city" ? costRange(t, 0, to) : t.price;
      if (p.cash < cost) return E("Not enough cash.");
      p.cash -= cost; s.own[i] = {o:p.id, l:to}; txn(s, p.id, null, cost);
      say(s, `${p.name} bought ${t.name}${to > 1 ? " with " + (to === 5 ? topName(i) : levelName(to, i)) : ""} for ${money(cost)}.`);
      finish(s); break;
    }
    case "upgrade": {
      if (s.phase !== "act" || !s.pending || s.pending.k !== "upgrade") return E("Nothing to build.");
      const i = s.pending.tile, opt = upgradeOptions(s, p, i).find(o => o.to === a.to);
      if (!opt) return E("You can't build that.");
      p.cash -= opt.cost; s.own[i].l = opt.to; txn(s, p.id, null, opt.cost); say(s, `${p.name} built ${opt.to === 5 ? topName(i) : "up to " + LEVEL_NAMES[opt.to]} in ${TILES[i].name} for ${money(opt.cost)}.`);
      finish(s); break;
    }
    case "takeover": {
      if (s.phase !== "act" || !s.pending || s.pending.k !== "takeover") return E("Nothing to take over.");
      const i = s.pending.tile, st = s.own[i]; const c = 2 * tileValue(i, st); const owner = byId(s, st.o);
      if (p.cash < c) return E("Not enough cash.");
      p.cash -= c; owner.cash += c; st.o = p.id; txn(s, p.id, owner.id, c); say(s, `${p.name} bought out ${owner.name}'s ${TILES[i].name} for ${money(c)}.`);
      checkWin(s); if (s.status === "over") break;
      offerUpgradeOrFinish(s, p, i); break;
    }
    case "expo": {
      if (s.phase !== "act" || !s.pending || s.pending.k !== "expo") return E("No expo to host.");
      if (!expoOptions(s, p).includes(a.tile)) return E((s.festivals || []).includes(a.tile) || isHostCity(s, a.tile) ? "That city already hosts a festival." : "Pick one of your own cities.");
      s.expo = a.tile; say(s, `${p.name} brought the Grand Expo to ${TILES[a.tile].name}. Rent there is doubled.`); finish(s); break;
    }
    case "freebuild": {
      if (s.phase !== "act" || !s.pending || s.pending.k !== "freebuild") return E("Nothing to build.");
      if (!freeBuildOptions(s, p).includes(a.tile)) return E("Pick one of your cities that can grow.");
      const st = s.own[a.tile]; st.l++;
      say(s, `${p.name} built ${st.l === 5 ? topName(a.tile) : "up to " + LEVEL_NAMES[st.l]} in ${TILES[a.tile].name} for free.`); finish(s); break;
    }
    case "quake": {   // Earthquake: the city is destroyed and goes back to the market, buildings and all
      if (s.phase !== "act" || !s.pending || s.pending.k !== "quake") return E("Nothing to shake.");
      if (s.own[a.tile] && safe(s, byId(s, s.own[a.tile].o)) && s.own[a.tile].o !== p.id) return E("That city is safe behind a Shield."); if (!quakeOptions(s, p).includes(a.tile)) return E("Pick a rival city that isn't a Hotel or landmark.");
      const st = s.own[a.tile], owner = byId(s, st.o);
      if (!shielded(s, owner, `earthquake in ${TILES[a.tile].name}`)){ delete s.own[a.tile]; if (s.expo === a.tile) s.expo = null;
        say(s, `An earthquake wiped out ${owner.name}'s ${TILES[a.tile].name}. The land is up for sale again.`); }
      finish(s); break;
    }
    case "demolish": {
      if (s.phase !== "act" || !s.pending || s.pending.k !== "demolish") return E("Nothing to knock down.");
      if (s.own[a.tile] && safe(s, byId(s, s.own[a.tile].o)) && s.own[a.tile].o !== p.id) return E("That city is safe behind a Shield."); if (!demolishOptions(s, p).includes(a.tile)) return E("Pick a rival city with a building.");
      const st = s.own[a.tile], owner = byId(s, st.o), was = levelName(st.l, a.tile);
      if (!shielded(s, owner, `demolition in ${TILES[a.tile].name}`)){ st.l--; say(s, `${p.name} knocked down ${owner.name}'s ${was} in ${TILES[a.tile].name}. It is now ${LEVEL_NAMES[st.l]}.`); }
      finish(s); break;
    }
    case "blackout": {   // Blackout: the city collects no rent until its last round has passed (cityRent, endEvents)
      if (s.phase !== "act" || !s.pending || s.pending.k !== "blackout") return E("No power to cut.");
      if (s.own[a.tile] && s.own[a.tile].o !== p.id && safe(s, byId(s, s.own[a.tile].o))) return E("That city is safe behind a Shield.");
      if (!blackoutOptions(s, p).includes(a.tile)) return E("Pick a rival city that still has power.");
      const owner = byId(s, s.own[a.tile].o); s.blackouts = s.blackouts || {}; s.blackouts[a.tile] = (s.round || 1) + EVENT_ROUNDS;
      say(s, `${p.name} cut the power in ${owner.name}'s ${TILES[a.tile].name}. No rent there for ${EVENT_ROUNDS} rounds.`); finish(s); break;
    }
    case "gift": {   // a.tile: one of your cities, a.to: who gets it (if missing, a random rival)
      if (s.phase !== "act" || !s.pending || s.pending.k !== "gift") return E("Nothing to give away.");
      if (!giftOptions(s, p).includes(a.tile)) return E("Pick one of your cities.");
      const rivals = giftTargets(s, p), to = rivals.find(o => o.id === a.to) || (a.to ? null : pickOne(rivals));
      if (!to) return E("Pick another player.");
      s.own[a.tile].o = to.id; say(s, `${p.name} gave ${TILES[a.tile].name} (${levelName(s.own[a.tile].l, a.tile)}) to ${to.name}.`); finish(s); break;
    }
    case "forcebuy": {
      if (s.phase !== "act" || !s.pending || s.pending.k !== "forcebuy") return E("Nothing to buy.");
      if (s.own[a.tile] && safe(s, byId(s, s.own[a.tile].o)) && s.own[a.tile].o !== p.id) return E("That city is safe behind a Shield."); if (!forceSaleOptions(s, p).includes(a.tile)) return E("You can't buy that city.");
      const st = s.own[a.tile], owner = byId(s, st.o), c = tileValue(a.tile, st);
      p.cash -= c; owner.cash += c; st.o = p.id; txn(s, p.id, owner.id, c); say(s, `${p.name} forced ${owner.name} to sell ${TILES[a.tile].name} for ${money(c)}.`);
      checkWin(s); if (s.status === "over") break; finish(s); break;
    }
    case "sell": {
      if (!s.pending || s.pending.k !== "debt") return E("Nothing to pay.");
      const tiles = [...new Set(a.tiles || [])].filter(i => s.own[i] && s.own[i].o === p.id); if (!tiles.length) return E("Pick at least one city to sell.");
      tiles.forEach(i => sellTile(s, p, i));
      if (!settleDebt(s, p)){ if (!owned(s, p.id).length) giveUp(s, p); else say(s, `${p.name} still needs ${money(s.pending.amt - p.cash)} more.`); }
      break;
    }
    case "autosell":
      if (!s.pending || s.pending.k !== "debt") return E("Nothing to pay.");
      liquidate(s, p, s.pending.amt); if (!settleDebt(s, p)) giveUp(s, p); break;
    case "bankrupt":
      if (!s.pending || s.pending.k !== "debt") return E("Nothing to pay.");
      say(s, `${p.name} declared bankruptcy.`); giveUp(s, p); break;
    case "skip":
      if (s.phase !== "act" || (s.pending && s.pending.k === "debt")) return E("Nothing to skip.");
      if (s.pending && CHANCE_PICKS[s.pending.k] && chanceOptions(s, p, s.pending.k).length) return E("Chance cards can't be skipped. Pick a city.");
      finish(s); break;
    case "leave": {   // a player leaves an online game: a bot plays their seat from now on
      const tgt = byId(s, a.pid); if (!tgt || tgt.bankrupt || tgt.left) return E("That player has already left.");
      handOver(s, tgt, `${tgt.name} left. A bot took over.`); break;
    }
    case "remove": {
      const tgt = byId(s, a.pid); if (!tgt || tgt.bankrupt) return E("That player is already out.");
      const wasTurn = s.players[s.turn] === tgt; say(s, `${tgt.name} was removed from the game.`); bankrupt(s, tgt);
      checkWin(s); if (s.status === "over") break; if (wasTurn) nextTurn(s); break;
    }
    default: return E("Unknown move.");
  }
  s.rev = (s.rev||0) + 1; s.moveAt = Date.now();   // moveAt: when the last move happened, by the mover's own clock (never compare it with another device's clock)
  return {s};
}
function botAction(s){
  const p = s.players[s.turn];
  if (s.phase === "roll"){ if (p.jail && !p.passes && p.cash > 500) return {t:"bail"}; return {t:"roll"}; }
  if (s.phase === "fly"){
    let best = null, score = -1;
    TILES.forEach((t, i) => { if (i === 24 || i === 8) return; if ((t.type === "city" || t.type === "beach") && !s.own[i] && t.price <= p.cash - 150 && t.price > score){ score = t.price; best = i; } });
    if (best == null && rules(s).botBuild){ const mine = owned(s, p.id).filter(i => upgradeOptions(s, p, i).length); if (mine.length) best = mine[0]; }
    return best == null ? {t:"noFly"} : {t:"fly", tile:best};
  }
  if (s.phase === "act" && s.pending){
    const k = s.pending.k, i = s.pending.tile, t = TILES[i];
    if (k === "buy"){
      if (t.price > p.cash - 120) return {t:"skip"};
      if (t.type !== "city") return {t:"buy"};
      let to = 1; if (rules(s).botBuild) for (let l = 2; l <= Math.min(4, buildCap(p), stepCap(s, 0)); l++) if (costRange(t, 0, l) <= p.cash - 300) to = l;
      return {t:"buy", to};
    }
    if (!rules(s).botBuild && k === "upgrade") return {t:"skip"};
    if (k === "upgrade"){ const o = upgradeOptions(s, p, i).filter(o => o.cost <= p.cash - 250); return o.length ? {t:"upgrade", to:o[o.length-1].to} : {t:"skip"}; }
    if (k === "takeover"){ const g = t.g; const help = g && TILES.some((u, j) => u.g === g && j !== i && s.own[j] && s.own[j].o === p.id); return (s.pending.cost <= p.cash - 300 && (help || Math.random() < .45)) ? {t:"takeover"} : {t:"skip"}; }
    if (k === "debt") return {t:"autosell"};
    if (k === "freebuild"){ const o = freeBuildOptions(s, p).sort((a, b) => TILES[b].price - TILES[a].price); return o.length ? {t:"freebuild", tile:o[0]} : {t:"skip"}; }
    if (k === "gift"){ const o = giftOptions(s, p).sort((a, b) => tileValue(a, s.own[a]) - tileValue(b, s.own[b])), r = giftTargets(s, p).sort((a, b) => a.cash - b.cash);
      return o.length && r.length ? {t:"gift", tile:o[0], to:r[0].id} : {t:"skip"}; }
    if (k === "quake"){ const o = quakeOptions(s, p).sort((a, b) => tileValue(b, s.own[b]) - tileValue(a, s.own[a])); return o.length ? {t:"quake", tile:o[0]} : {t:"skip"}; }
    if (k === "blackout"){ const o = blackoutOptions(s, p).sort((a, b) => rentOf(s, b) - rentOf(s, a)); return o.length ? {t:"blackout", tile:o[0]} : {t:"skip"}; }
    if (k === "demolish"){ const o = demolishOptions(s, p).sort((a, b) => rentOf(s, b) - rentOf(s, a)); return o.length ? {t:"demolish", tile:o[0]} : {t:"skip"}; }
    if (k === "forcebuy"){ const all = forceSaleOptions(s, p); if (!all.length) return {t:"skip"};
      const o = all.filter(j => tileValue(j, s.own[j]) <= p.cash - 300).sort((a, b) => rentOf(s, b) - rentOf(s, a));
      return {t:"forcebuy", tile:o.length ? o[0] : all.sort((a, b) => tileValue(a, s.own[a]) - tileValue(b, s.own[b]))[0]}; }
    if (k === "forcebuy"){ const o = forceSaleOptions(s, p).filter(j => tileValue(j, s.own[j]) <= p.cash - 300).sort((a, b) => rentOf(s, b) - rentOf(s, a)); return o.length ? {t:"forcebuy", tile:o[0]} : {t:"skip"}; }
    if (k === "expo"){ const mine = expoOptions(s, p).sort((a, b) => rentOf(s, b) - rentOf(s, a)); return mine.length ? {t:"expo", tile:mine[0]} : {t:"skip"}; }
  }
  return {t:"skip"};
}
function mkPlayer(id, name, seat, bot, look){ return {id, name, color:PCOLORS[seat], look:look ?? seat, cash:START_CASH, pos:0, laps:0, jail:0, flight:false, passes:0, bankrupt:false, bot:!!bot}; }
function newState(players, extra){
  const celebration = pickCelebration(), festive = celebration && makeLayout(CELEBRATIONS[celebration]);
  const s = Object.assign({celebration:festive ? celebration : null, layout:festive || (SHUFFLE_CITIES ? makeLayout() : null), status:"playing", players, own:{}, expo:null, turn:0, phase:"roll", pending:null, dice:[3,4], rollId:0, doubles:0, extra:false, log:[], rev:1, moveSeq:0, cardSeq:0, round:1, card:null, festivals:[], blackouts:{}, epidemics:{}}, extra||{});
  s.rules = Object.assign({}, DEFAULT_SETTINGS, s.rules); applyLayout(s.layout);
  if (s.status === "playing") startGame(s);   // online rooms start from the lobby with startGame()
  return s;
}
function demoState(){
  const s = newState([mkPlayer("d1","Asha",0,true,0), mkPlayer("d2","Kabir",1,true,8), mkPlayer("d3","Mei",2,true,5), mkPlayer("d4","Zara",3,true,11)]);
  s.status = "demo";
  s.own = {1:{o:"d1",l:3}, 2:{o:"d1",l:2}, 6:{o:"d2",l:1}, 10:{o:"d3",l:4}, 13:{o:"d2",l:1}, 17:{o:"d2",l:5}, 22:{o:"d3",l:2}, 25:{o:"d4",l:3}, 30:{o:"d1",l:1}, 31:{o:"d4",l:2}};
  s.expo = 17; s.players[0].pos = 4; s.players[1].pos = 19; s.players[2].pos = 26; s.players[3].pos = 11; s.turn = 1;
  return s;
}
