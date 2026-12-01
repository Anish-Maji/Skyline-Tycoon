"use strict";
/* ================= AUDIO: original procedural lounge loop + effects ================= */
const audio = {ctx:null, music:false, sfx:true, timer:null, step:0, next:0, vol:.7};   // vol: music volume 0 (mute) to 1 (full), set by the slider by the Music button
function ensureAudio(){
  try{
    if (!audio.ctx){ const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      audio.ctx = new AC(); audio.master = audio.ctx.createGain(); audio.master.gain.value = .55; audio.master.connect(audio.ctx.destination);
      audio.bus = audio.ctx.createGain(); audio.bus.gain.value = .0001; audio.bus.connect(audio.master);
      audio.fx = audio.ctx.createGain(); audio.fx.gain.value = .8; audio.fx.connect(audio.master);
      const len = audio.ctx.sampleRate * .2, buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random()*2 - 1; audio.noise = buf; }
    if (audio.ctx.state === "suspended") audio.ctx.resume();
    return true;
  }catch(e){ return false; }
}
const mtof = m => 440 * Math.pow(2, (m - 69)/12);
function tone(freq, t, dur, type, gain, dest, cutoff){
  const c = audio.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(.04, dur/4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  let node = o; if (cutoff){ const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cutoff; o.connect(f); node = f; }
  node.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05);
}
function hiss(t, dur, gain, dest, hp){
  const c = audio.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = audio.noise; f.type = "highpass"; f.frequency.value = hp || 6000; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest); src.start(t); src.stop(t + dur + .02);
}
const PROG = [[48,55,59,64],[45,52,55,60],[50,53,57,60],[43,50,53,59]];
const ARP = [0,2,1,3,2,1,3,2];
function scheduleMusic(){
  const c = audio.ctx, eighth = 60/92/2;
  while (audio.next < c.currentTime + .25){
    const t = audio.next, st = audio.step, bar = Math.floor(st/8) % PROG.length, ch = PROG[bar];
    if (st % 8 === 0) ch.forEach(m => tone(mtof(m), t, eighth*8, "triangle", .028, audio.bus, 900));
    if (st % 4 === 0) tone(mtof(ch[0]-12), t, eighth*3, "sine", .09, audio.bus);
    const m = ch[ARP[st % 8]] + 12 + (st % 16 > 11 ? 12 : 0);
    if (!(st % 8 === 7 && bar === 3)) tone(mtof(m), t + (st % 2 ? eighth*.12 : 0), eighth*1.6, "sine", .04, audio.bus, 2600);
    if (st % 2 === 1) hiss(t, .05, .018, audio.bus, 7000);
    audio.step++; audio.next += eighth;
  }
}
/* The music file from MUSIC in config.js, looping. It plays through the same volume control as the code music,
   so it fades in and out the same way. If the file can't load, the code music plays instead. */
function musicTrack(){
  if (!MUSIC || !MUSIC.src || audio.trackFailed) return null;
  if (!audio.track){ const el = new Audio(MUSIC.src); el.loop = true; el.preload = "auto"; el.volume = MUSIC.volume ?? .45;
    el.addEventListener("error", () => { audio.trackFailed = true; console.warn("Music file missing, using the music made in code:", MUSIC.src); if (audio.music){ audio.track = null; setMusic(true); } });
    try{ audio.ctx.createMediaElementSource(el).connect(audio.bus); }catch(e){}
    audio.track = el; }
  return audio.track;
}
/* Music volume from the slider, 0 to 1. 0 is silent. Takes effect right away while music plays. */
function setMusicVolume(v){
  audio.vol = Math.max(0, Math.min(1, v));
  if (audio.music && audio.ctx){ audio.bus.gain.cancelScheduledValues(audio.ctx.currentTime); audio.bus.gain.setTargetAtTime(Math.max(.0001, audio.vol), audio.ctx.currentTime, .08); }
}
function setMusic(on){
  audio.music = on; if (on && !ensureAudio()){ audio.music = false; return; }
  const track = musicTrack();
  if (on && track){ clearInterval(audio.timer); track.play().catch(() => {});
    audio.bus.gain.cancelScheduledValues(audio.ctx.currentTime); audio.bus.gain.setTargetAtTime(Math.max(.0001, audio.vol), audio.ctx.currentTime, .4); return; }
  if (!on && track){ audio.bus.gain.setTargetAtTime(.0001, audio.ctx.currentTime, .2); setTimeout(() => { if (!audio.music) track.pause(); }, 800); return; }
  if (on){ audio.next = audio.ctx.currentTime + .05; clearInterval(audio.timer); audio.timer = setInterval(scheduleMusic, 60);
    audio.bus.gain.cancelScheduledValues(audio.ctx.currentTime); audio.bus.gain.setTargetAtTime(Math.max(.0001, audio.vol), audio.ctx.currentTime, .4); }
  else if (audio.ctx){ audio.bus.gain.setTargetAtTime(.0001, audio.ctx.currentTime, .2); setTimeout(() => { if (!audio.music) clearInterval(audio.timer); }, 800); }
}
/* Sound files from LANDING_SOUNDS (or LANDING_SOUNDS_BY_TYPE). Each file is loaded once and restarted if it plays again. */
const clips = {};
/* A sound with wait keeps landingBusy() true until it ends (at most LANDING_WAIT_MAX_MS), so the next move waits for it.
   wait:true holds everyone. wait:"next" (landingOwner set) only holds once the turn has moved on from the player who landed,
   so they can still buy, build or roll their doubles again while it plays. */
const LANDING_WAIT_MAX_MS = 15000;
let landingUntil = 0, landingOwner = null;
const landingBusy = () => {
  if (Date.now() >= landingUntil) return false; if (landingOwner == null) return true;
  const s = typeof app !== "undefined" && app.s, cur = s && s.players && s.players[s.turn]; return !cur || cur.id !== landingOwner;
};
function landingDone(){ if (!landingUntil) return; landingUntil = 0; landingOwner = null; if (typeof render === "function") render(); if (typeof scheduleBot === "function") scheduleBot(); }
function landingSound(tile){ return LANDING_SOUNDS[tile] || (typeof TILES !== "undefined" && TILES[tile] && LANDING_SOUNDS_BY_TYPE[TILES[tile].type]) || null; }
/* pid: who landed (for wait:"next") */
function playLanding(tile, pid){
  const L = landingSound(tile); if (!L || !audio.sfx) return;
  try{
    let a = clips[L.src]; if (!a){ a = clips[L.src] = new Audio(L.src); a.preload = "auto";
      a.onerror = () => { console.warn("Sound not found:", L.src); if (L.wait) landingDone(); };
      if (L.wait){ a.addEventListener("ended", landingDone); a.addEventListener("loadedmetadata", () => { if (Date.now() < landingUntil) landingUntil = Date.now() + Math.min(LANDING_WAIT_MAX_MS, (a.duration - a.currentTime)*1000 + 150); }); } }
    a.volume = L.volume ?? 1; a.currentTime = 0;
    if (L.wait){ landingOwner = L.wait === "next" ? (pid ?? null) : null; landingUntil = Date.now() + Math.min(LANDING_WAIT_MAX_MS, ((a.duration || 6)*1000) + 150); }
    const p = a.play(); if (p && p.catch) p.catch(() => { if (L.wait) landingDone(); });   // could not play (no tap yet): don't hold the game
  }catch(e){ landingDone(); }
}
/* Sound effects from files (SOUND_FILES in config.js), loaded once up front. If a file is missing, the code sound plays instead. */
const fileFx = {};
Object.entries(SOUND_FILES).forEach(([kind, F]) => { const a = new Audio(F.src); a.preload = "auto"; a.onerror = () => { console.warn("Sound not found:", F.src); a.failed = true; }; fileFx[kind] = a; });
function playFileFx(kind){
  const a = fileFx[kind]; if (!a || a.failed) return false;
  try{ a.volume = SOUND_FILES[kind].volume ?? 1; a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); return true; }catch(e){ return false; }
}
function sfx(kind){
  if (!audio.sfx) return; if (playFileFx(kind)) return;
  if (!audio.ctx) return; const t = audio.ctx.currentTime, d = audio.fx;
  if (kind === "dice"){ for (let i = 0; i < 5; i++) hiss(t + i*.055, .04, .25, d, 2500); tone(180, t + .3, .08, "square", .05, d, 900); }
  else if (kind === "hop") tone(520 + Math.random()*80, t, .07, "sine", .06, d);
  else if (kind === "buy"){ [72,76,79,84].forEach((m, i) => tone(mtof(m), t + i*.07, .25, "triangle", .09, d)); }
  else if (kind === "card"){ tone(mtof(79), t, .2, "sine", .08, d); tone(mtof(86), t + .1, .35, "sine", .07, d); }
  else if (kind === "crash"){ [64,60,55].forEach((m, i) => tone(mtof(m), t + i*.14, .3, "sawtooth", .05, d, 1400)); }
  else if (kind === "festival"){ [67,72,76,79,84].forEach((m, i) => tone(mtof(m), t + i*.08, .3, "triangle", .08, d)); for (let i = 0; i < 6; i++) hiss(t + .2 + i*.09, .06, .12, d, 4000); }
  else if (kind === "fullset"){ [64,67,71,76].forEach((m, i) => tone(mtof(m), t + i*.06, .22, "square", .045, d, 2600)); tone(mtof(83), t + .3, .6, "triangle", .1, d); for (let i = 0; i < 5; i++) hiss(t + .3 + i*.07, .05, .1, d, 5000); }
  else if (kind === "double"){ tone(mtof(76), t, .12, "square", .05, d, 2400); tone(mtof(83), t + .1, .3, "triangle", .09, d); for (let i = 0; i < 4; i++) hiss(t + .85 + i*.05, .06, .08, d, 3000); }
  else if (kind === "throw"){ hiss(t, .25, .05, d, 1800); tone(mtof(72), t, .2, "sine", .03, d); }
  else if (kind === "splat"){ hiss(t, .18, .22, d, 900); tone(110, t, .12, "sine", .12, d); tone(70, t + .03, .16, "triangle", .08, d); }
  else if (kind === "build"){ [0, .2, .42, .62].forEach((dt, i) => { tone(140 + i*30, t + dt, .07, "triangle", .1, d); hiss(t + dt, .04, .06, d, 2200); }); tone(mtof(79), t + .95, .25, "triangle", .07, d); }
  else if (kind === "unbuild"){ [0, .14, .3].forEach((dt, i) => { tone(320 - i*60, t + dt, .06, "triangle", .08, d); hiss(t + dt, .05, .07, d, 3200); }); hiss(t + .35, .4, .09, d, 1100); }   // pieces lifting off, then a puff of dust
  else if (kind === "meteors"){ tone(55, t, 1.400, "sawtooth", .09, d, 260); tone(mtof(64), t + .1, .9, "triangle", .06, d); tone(mtof(70), t + .35, 1, "triangle", .06, d); }   // the sky goes dark
  else if (kind === "meteor"){ for (let i = 0; i < 5; i++){ hiss(t + i*.12, .16, .03 + i*.016, d, 3400 - i*480); tone(900 - i*130, t + i*.12, .16, "sine", .022 + i*.005, d); } }   // a falling whoosh
  else if (kind === "boom"){ tone(95, t, .35, "sine", .22, d); tone(48, t + .02, .6, "triangle", .2, d); hiss(t, .4, .2, d, 500); hiss(t + .12, .3, .1, d, 2200); }   // it lands
  else if (kind === "react"){ tone(mtof(76), t, .09, "sine", .08, d); tone(mtof(83), t + .07, .14, "sine", .07, d); }   // a reaction bubble pops up
  /* two quick woofs; also stands in for the dog sound files (dog1 to dog3) if they are missing */
  else if (kind === "bark" || /^dog\d/.test(kind)){ [0, .16].forEach(dt => { tone(520, t + dt, .07, "sawtooth", .06, d, 1600); tone(300, t + dt + .02, .09, "square", .05, d, 1100); hiss(t + dt, .05, .08, d, 2400); }); }   // two quick woofs
  else if (kind === "win"){ [60,64,67,72,76,79,84].forEach((m, i) => tone(mtof(m), t + i*.09, .5, "triangle", .1, d)); }
}
