// HIGHFALL browser UI: canvas battlefield + DOM side panel. All rules live
// in engine.js; this file only draws, stages screenshots (?shot=...), and
// turns clicks/keys into engine calls.
import { CLASSES, CLASS_BY_ID, ABILITIES, ABILITY_BY_ID, ITEMS, STATUSES, MISSIONS, MUTATORS, COMMANDERS, TERRAIN, DIFFICULTIES, TEMPO } from './data.js';
import * as E from './engine.js';
import { sfx, setMuted, isMuted } from './audio.js';

const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const side = document.getElementById('side'), below = document.getElementById('below');
const params = new URLSearchParams(location.search);
const SAVE_KEY = 'highfall-save-v1';
let save = loadSave();
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || freshSave(); } catch { return freshSave(); }
}
function freshSave() { return { unlocked: 1, stars: {}, xp: {}, gold: 0, difficulty: 'normal', wins: 0 }; }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} }

let screen = 'title';           // title | battle | codex
let battle = null, selected = null, hover = null, cursor = { x: 0, y: 0 };
let pendingAbility = null, undoSnap = null, banner = '', animT = 0;
let missionIdx = 0;

const TILE = () => Math.min(860 / battle.map.w, 560 / battle.map.h);
const OX = () => (860 - TILE() * battle.map.w) / 2, OY = () => 64;

// ---------- drawing ----------
function draw() {
  ctx.clearRect(0, 0, 860, 640);
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#22344a'); sky.addColorStop(0.55, '#2c4258'); sky.addColorStop(1, '#1a2534');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 860, 640);
  // distant ridge silhouettes
  ctx.fillStyle = 'rgba(16,24,36,0.55)';
  ctx.beginPath(); ctx.moveTo(0, 120);
  [90, 40, 110, 55, 130, 70, 100, 45, 120, 80].forEach((y, i) => ctx.lineTo(i * 96, y));
  ctx.lineTo(860, 140); ctx.lineTo(0, 140); ctx.fill();
  if (screen === 'codex') return drawCodexBackdrop();
  if (screen === 'title' || !battle) return drawTitle();
  drawBattle();
}
function drawTitle() {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0c75e'; ctx.font = 'bold 84px Georgia';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 14;
  ctx.fillText('HIGHFALL', 430, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8e2d4'; ctx.font = 'italic 21px Georgia';
  ctx.fillText('Every tile has a height. Strike downhill — or be struck.', 430, 232);
  // stepped ridge diorama with two armies
  const cols = ['#a8b06a', '#7fa653', '#b09a5e', '#9a8a72', '#cfd4d8'];
  for (let i = 0; i < 5; i++) {
    const x = 130 + i * 120, y = 470 - i * 52;
    ctx.fillStyle = cols[i];
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120, y - 26); ctx.lineTo(x + 120, 560); ctx.lineTo(x, 560); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.font = 'bold 20px Georgia';
    ctx.fillText('▲' + i, x + 60, y + 34);
  }
  drawToken(250, 432, CLASS_BY_ID.warden, 'player', 30);
  drawToken(380, 380, CLASS_BY_ID.archer, 'player', 30);
  drawToken(660, 292, CLASS_BY_ID.berserk, 'enemy', 34);
  drawToken(545, 340, CLASS_BY_ID.oracle, 'enemy', 30);
  ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 19px Georgia';
  ctx.fillText('downhill: +2 dmg · +8% crit · +tempo per height step', 430, 596);
  ctx.fillStyle = '#b9c4ce'; ctx.font = '16px Georgia';
  ctx.fillText('20 classes · 9-mission campaign · 108 battlefields · 12 commanders · 40 abilities + 12 items', 430, 622);
}
function drawToken(cx, cy, cls, sideName, r) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = sideName === 'player' ? '#274b73' : '#732727'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = cls.color; ctx.stroke();
  ctx.fillStyle = cls.color; ctx.font = `bold ${r}px Georgia`; ctx.textAlign = 'center';
  ctx.fillText(cls.glyph, cx, cy + r * 0.36);
}
function drawCodexBackdrop() {
  ctx.textAlign = 'center'; ctx.fillStyle = '#f0c75e'; ctx.font = 'bold 44px Georgia';
  ctx.fillText('THE TWENTY BANNERS', 430, 90);
  ctx.fillStyle = '#e8e2d4'; ctx.font = 'italic 18px Georgia';
  ctx.fillText('Every class bends the height rule its own way.', 430, 122);
  CLASSES.forEach((c, i) => {
    const x = 90 + (i % 5) * 170, y = 190 + Math.floor(i / 5) * 118;
    drawToken(x, y, c, i % 2 ? 'enemy' : 'player', 34);
    ctx.fillStyle = '#e8e2d4'; ctx.font = 'bold 15px Georgia';
    ctx.fillText(c.name, x, y + 58);
    ctx.fillStyle = '#a9b7c4'; ctx.font = '12.5px Georgia';
    ctx.fillText(c.role, x, y + 76);
  });
}
function drawBattle() {
  const b = battle, T = TILE(), ox = OX(), oy = OY();
  ctx.textAlign = 'left'; ctx.fillStyle = '#f0c75e'; ctx.font = 'bold 24px Georgia';
  ctx.fillText(`${b.mission.name} — round ${b.round}`, 18, 34);
  ctx.fillStyle = '#c9d4df'; ctx.font = '14.5px Georgia';
  ctx.fillText(`${b.objective || b.mission.objective}  ·  ${b.mutator.name}  ·  vs ${b.commander.name}`, 18, 55);
  const reach = selected && !selected.done && b.phase === 'player' ? E.reachable(b, selected) : null;
  for (const t of b.map.tiles) {
    const x = ox + t.x * T, y = oy + t.y * T, ter = TERRAIN[t.glyph];
    // height shading: higher = lighter + raised top edge (fake elevation)
    ctx.fillStyle = ter.color; ctx.fillRect(x, y, T, T);
    ctx.fillStyle = `rgba(255,244,200,${t.height * 0.07})`; ctx.fillRect(x, y, T, T);
    ctx.fillStyle = ter.dark; ctx.fillRect(x, y + T - 5 - t.height * 2, T, 5 + t.height * 2);
    ctx.strokeStyle = 'rgba(20,26,34,.45)'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, T - 1, T - 1);
    // terrain texture marks
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.font = `${Math.max(11, T * 0.3)}px Georgia`; ctx.textAlign = 'center';
    const mark = { f: '♣', F: '♣', h: '∩', H: '▲', M: '▲', w: '≈', r: '⌂', s: '∴', '#': '▓' }[t.glyph];
    if (mark) ctx.fillText(mark, x + T / 2, y + T * 0.42);
    // height pips — the governing rule, readable at a glance
    ctx.fillStyle = t.height >= 3 ? '#fff3c4' : 'rgba(255,255,255,.75)';
    ctx.font = `bold ${Math.max(10, T * 0.24)}px Georgia`; ctx.textAlign = 'left';
    ctx.fillText('▲'.repeat(t.height) || '·', x + 3, y + T - 7);
    if (t.trap) { ctx.fillStyle = '#ffd166'; ctx.fillText('✕', x + T - 16, y + 16); }
    if (reach && reach.has(E.key(t.x, t.y))) {
      ctx.fillStyle = 'rgba(110,200,255,.34)'; ctx.fillRect(x, y, T, T);
      ctx.strokeStyle = 'rgba(160,225,255,.8)'; ctx.strokeRect(x + 1.5, y + 1.5, T - 3, T - 3);
    }
  }
  // attackable foes ring
  if (selected && !selected.acted && b.phase === 'player') {
    for (const u of b.units.filter(u => u.hp > 0 && u.side === 'enemy' && E.inRange(b, selected, u))) {
      ctx.strokeStyle = '#ff5c5c'; ctx.lineWidth = 3;
      ctx.strokeRect(ox + u.x * T + 3, oy + u.y * T + 3, T - 6, T - 6);
    }
  }
  if (hover) { ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2.5; ctx.strokeRect(ox + hover.x * T + 2, oy + hover.y * T + 2, T - 4, T - 4); }
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(ox + cursor.x * T + 5, oy + cursor.y * T + 5, T - 10, T - 10);
  for (const u of b.units.filter(u => u.hp > 0)) {
    const cx = ox + u.x * T + T / 2, cy = oy + u.y * T + T / 2 - 4;
    const cls = CLASS_BY_ID[u.classId];
    if (selected && u.id === selected.id) {
      ctx.beginPath(); ctx.arc(cx, cy, T * 0.46, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 3.5; ctx.stroke();
    }
    ctx.globalAlpha = u.done && u.side === 'player' ? 0.55 : 1;
    drawToken(cx, cy, cls, u.side, T * 0.34);
    ctx.globalAlpha = 1;
    // HP bar + height badge
    const w = T * 0.8;
    ctx.fillStyle = '#10161f'; ctx.fillRect(cx - w / 2, cy + T * 0.38, w, 6);
    ctx.fillStyle = u.hp > u.maxHp * 0.4 ? '#7ed957' : '#ff5c5c';
    ctx.fillRect(cx - w / 2, cy + T * 0.38, w * Math.max(0, u.hp / u.maxHp), 6);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(9, T * 0.2)}px Georgia`; ctx.textAlign = 'center';
    ctx.fillText(`${u.hp}`, cx, cy + T * 0.38 - 3);
    const st = Object.keys(u.statuses);
    if (st.length) { ctx.fillStyle = '#ffd166'; ctx.font = `${Math.max(9, T * 0.2)}px Georgia`; ctx.fillText(st.map(s => s[0].toUpperCase()).join(''), cx + T * 0.34, cy - T * 0.3); }
  }
  if (banner) {
    ctx.fillStyle = 'rgba(10,14,20,.72)'; ctx.fillRect(0, 268, 860, 96);
    ctx.fillStyle = '#f0c75e'; ctx.font = 'bold 46px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(banner, 430, 330);
  }
  if (b.winner) {
    ctx.fillStyle = 'rgba(10,14,20,.55)'; ctx.fillRect(0, 0, 860, 640);
    ctx.fillStyle = b.winner === 'player' ? '#f0c75e' : '#ff8a8a';
    ctx.font = 'bold 58px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(b.winner === 'player' ? 'THE RIDGE IS YOURS' : 'THE RIDGE FALLS', 430, 290);
    ctx.fillStyle = '#e8e2d4'; ctx.font = '20px Georgia';
    ctx.fillText(`Rounds ${b.round} · tempo ${b.tempo.player}–${b.tempo.enemy} · kills ${b.kills.player}–${b.kills.enemy} · downhill hits ${b.downhillHits}`, 430, 332);
  }
}

// ---------- side panel ----------
function tempoBar(label, val, color) {
  return `<div class="small">${label} tempo — bank ${TEMPO.cap} to win, spend ${TEMPO.extraActionCost} for an extra action</div>
    <div class="tempo"><div style="width:${val}%;background:${color}"></div><span>${val} / ${TEMPO.cap}</span></div>`;
}
function renderSide() {
  if (screen === 'title') {
    side.innerHTML = `<h2>The ridge war</h2>
      <p>Raiders, cults and a Summit Tyrant hold the high passes. Your twenty banners climb to take them back.</p>
      <h3>The one rule</h3>
      <p>Every tile is <b>height 0–4</b> (▲ pips). Striking <b>downhill</b>: +2 damage, +8% crit and <b>+tempo</b> per step. Striking <b>uphill</b>: −2 damage, −10% hit per step. Climbing costs extra move.</p>
      <h3>Tempo does double duty</h3>
      <p>Downhill hits, flanks and kills earn tempo. Spend <b>${TEMPO.extraActionCost}</b> for an extra action — or bank <b>${TEMPO.cap}</b> and win by height dominance, rout or no rout. Every downhill blow spends the enemy's remaining time.</p>
      <h3>Campaign</h3>
      <p class="small">9 missions · 108 battlefields (9 maps × 12 mutators) · 12 enemy commanders · 20 classes · 40 abilities + 12 items · 8 statuses · 3 difficulties. Progress, XP and stars save locally. Gold: ${save.gold} · wins: ${save.wins}</p>
      <p><label>Difficulty <select id="diff">${DIFFICULTIES.map(d => `<option value="${d.id}" ${save.difficulty === d.id ? 'selected' : ''}>${d.name} — ${d.label}</option>`).join('')}</select></label></p>
      <div id="missions">${MISSIONS.map((m, i) => `<button data-mission="${i}" ${i >= save.unlocked ? 'disabled' : ''} class="${i === save.unlocked - 1 ? 'gold' : ''}">${i + 1}. ${m.name} ${'★'.repeat(save.stars[m.id] || 0)}${i >= save.unlocked ? ' 🔒' : ''}</button>`).join('')}</div>
      <p><button id="skirmish">⚔ Skirmish (random map × mutator × commander)</button>
      <button id="codex">📖 Codex: 20 classes</button>
      <button id="howto">? How to play</button>
      <button id="mute">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'}</button></p>
      <p class="small">Keyboard + mouse. <kbd>Enter</kbd> select · arrows cursor · <kbd>E</kbd> end turn · <kbd>U</kbd> undo move · <kbd>M</kbd> mute.</p>`;
    side.querySelector('#diff').onchange = e => { save.difficulty = e.target.value; persist(); };
    side.querySelectorAll('[data-mission]').forEach(btn => btn.onclick = () => startMission(+btn.dataset.mission));
    side.querySelector('#skirmish').onclick = startSkirmish;
    side.querySelector('#codex').onclick = () => { screen = 'codex'; renderAll(); };
    side.querySelector('#howto').onclick = showHowto;
    side.querySelector('#mute').onclick = () => { setMuted(!isMuted()); renderSide(); };
    below.innerHTML = '';
    return;
  }
  if (screen === 'codex') {
    side.innerHTML = `<h2>Codex</h2><p>20 classes, each bending the height rule. Full tables below the battlefield.</p>
      <button id="back" class="gold">← Back</button>`;
    side.querySelector('#back').onclick = () => { screen = 'title'; renderAll(); };
    below.innerHTML = `<div class="grid">${CLASSES.map(c => `<div class="card"><b style="color:${c.color}">${c.glyph} ${c.name}</b> — ${c.role}<br>
      HP ${c.hp} · ATK ${c.atk} · DEF ${c.def} · MOVE ${c.move} · RNG ${c.range[0]}–${c.range[1]}<br>${c.desc}<br>
      <span class="small">${c.abilities.map(a => `<b>${ABILITY_BY_ID[a].name}</b>: ${ABILITY_BY_ID[a].text}`).join('<br>')}</span></div>`).join('')}</div>
      <h3 style="color:#f0c75e;margin-top:14px">12 items</h3><div class="grid">${ITEMS.map(i => `<div class="card"><b>${i.name}</b><br>${i.text}</div>`).join('')}</div>
      <h3 style="color:#f0c75e;margin-top:14px">12 mutators → 108 battlefields</h3><div class="grid">${MUTATORS.map(m => `<div class="card"><b>${m.name}</b><br>${m.text}</div>`).join('')}</div>
      <h3 style="color:#f0c75e;margin-top:14px">12 enemy commanders</h3><div class="grid">${COMMANDERS.map(c => `<div class="card"><b>${c.name}</b> — ${c.trait}<br>${c.text}</div>`).join('')}</div>
      <h3 style="color:#f0c75e;margin-top:14px">8 statuses</h3><div class="grid">${STATUSES.map(s => `<div class="card"><b>${s.name}</b><br>${s.text}</div>`).join('')}</div>`;
    return;
  }
  // battle
  const b = battle;
  let html = `<h2>${b.mission.name}</h2><p class="small">${b.mission.intro}</p>
    <p class="small"><b>Mutator:</b> ${b.mutator.name} — ${b.mutator.text}<br><b>Commander:</b> ${b.commander.name} (${b.commander.trait}) — ${b.commander.text}</p>
    ${tempoBar('Your', b.tempo.player, '#e8b93e')}${tempoBar('Enemy', b.tempo.enemy, '#c0392b')}
    <p><b>${b.winner ? (b.winner === 'player' ? 'Victory!' : 'Defeat') : b.phase === 'player' ? 'Your phase — click a blue unit' : 'Enemy phase…'}</b> · round ${b.round} · par ${b.mission.par}</p>`;
  const hovUnit = hover ? E.unitAt(b, hover.x, hover.y) : null;
  if (selected && hovUnit && hovUnit.side === 'enemy' && E.inRange(b, selected, hovUnit) && !selected.acted) {
    const f = E.forecast(b, selected, hovUnit);
    html += `<div class="forecast"><b>Forecast:</b> ${CLASS_BY_ID[selected.classId].name} → ${CLASS_BY_ID[hovUnit.classId].name}<br>
      ${f.dmg} dmg · ${f.hit}% hit · ${f.crit}% crit · height ${f.dh > 0 ? '▼ downhill +' + f.dh : f.dh < 0 ? '▲ uphill ' + f.dh : 'level'}${f.flank ? ' · FLANK +3' : ''}${f.cover ? ` · cover ${f.cover}` : ''}${f.tempo ? ` · +${f.tempo} tempo` : ''}${f.lethal ? ' · <b>LETHAL</b>' : ''}</div>`;
  } else if (hovUnit) {
    const c = CLASS_BY_ID[hovUnit.classId], t = E.tileAt(b, hovUnit.x, hovUnit.y);
    html += `<div class="forecast"><b style="color:${c.color}">${c.glyph} ${c.name}</b> (${hovUnit.side}) Lv${hovUnit.level}<br>HP ${hovUnit.hp}/${hovUnit.maxHp} · ATK ${hovUnit.atk} · DEF ${hovUnit.def} · on ${t.name} ▲${E.effHeight(b, hovUnit)}${t.cover ? ` cover ${t.cover}` : ''}<br><span class="small">${c.desc}</span></div>`;
  } else if (hover) {
    const t = E.tileAt(b, hover.x, hover.y);
    html += `<div class="forecast"><b>${t.name}</b> ▲${t.height} · move cost ${t.cost >= 90 ? 'impassable' : t.cost} · cover ${t.cover}</div>`;
  }
  if (selected && selected.hp > 0) {
    const c = CLASS_BY_ID[selected.classId];
    html += `<h3 style="color:${c.color}">${c.glyph} ${c.name} Lv${selected.level} — HP ${selected.hp}/${selected.maxHp}</h3>
      <p class="small">${pendingAbility ? `Choose a target for <b>${ABILITY_BY_ID[pendingAbility].name}</b> (click a tile/unit, Esc cancels).` : 'Blue tiles: move. Red rings: attack. Then use an ability/item or end the turn.'}</p>
      <p>${c.abilities.map(a => { const ab = ABILITY_BY_ID[a]; const cd = selected.cooldowns[a] || 0;
        return `<button data-ab="${a}" ${ab.kind === 'passive' || cd > 0 || selected.done ? 'disabled' : ''} class="${pendingAbility === a ? 'sel' : ''}" title="${ab.text}">${ab.name}${ab.kind === 'passive' ? ' (passive)' : cd > 0 ? ` (${cd})` : ''}</button>`; }).join('')}
      ${selected.items.map(i => `<button data-item="${i}" ${selected.done ? 'disabled' : ''}>${ITEMS.find(x => x.id === i)?.name || i}</button>`).join('')}
      <button id="surge" ${!(selected.done && b.tempo.player >= TEMPO.extraActionCost) ? 'disabled' : ''}>⚡ Tempo surge (${TEMPO.extraActionCost})</button>
      <button id="wait" ${selected.done ? 'disabled' : ''}>Wait</button></p>`;
  }
  html += `<p><button id="endturn" class="gold" ${b.phase !== 'player' || b.winner ? 'disabled' : ''}>End turn (E)</button>
    <button id="undo" ${undoSnap ? '' : 'disabled'}>Undo move (U)</button>
    <button id="auto">🤖 Auto-play phase</button>
    <button id="quit">Abandon</button>
    <button id="mute">${isMuted() ? '🔇' : '🔊'}</button></p>
    <div id="log">${b.log.slice(-40).map(l => `<div>${l}</div>`).join('')}</div>`;
  side.innerHTML = html;
  below.innerHTML = '';
  const logEl = side.querySelector('#log'); if (logEl) logEl.scrollTop = logEl.scrollHeight;
  side.querySelector('#endturn').onclick = endPlayerPhase;
  side.querySelector('#undo').onclick = undoMove;
  side.querySelector('#quit').onclick = () => { screen = 'title'; battle = null; renderAll(); };
  side.querySelector('#mute').onclick = () => { setMuted(!isMuted()); renderSide(); };
  side.querySelector('#auto').onclick = () => { if (b.phase === 'player' && !b.winner) { E.aiPhase(b, 'player'); afterAction(); } };
  const surge = side.querySelector('#surge');
  if (surge) surge.onclick = () => { if (E.spendTempoExtraAction(b, selected)) { sfx.tempo(); renderAll(); } };
  const wait = side.querySelector('#wait');
  if (wait) wait.onclick = () => { selected.done = true; selected.acted = true; advanceSelection(); renderAll(); };
  side.querySelectorAll('[data-ab]').forEach(btn => btn.onclick = () => useAbilityUi(btn.dataset.ab));
  side.querySelectorAll('[data-item]').forEach(btn => btn.onclick = () => {
    if (E.useItem(b, selected, btn.dataset.item, selected)) { sfx.heal(); afterAction(); }
  });
}
function showHowto() {
  below.innerHTML = `<div class="card" style="margin-top:10px"><b>How to play HIGHFALL</b><br>
    1. Click a blue unit: blue tiles are its move (climbing costs extra; ▲ pips show height).<br>
    2. Hover a red-ringed foe for the exact forecast — damage, hit, crit, height step, tempo.<br>
    3. Click the foe to strike. Downhill hits earn <b>tempo</b>; spend ${TEMPO.extraActionCost} to act again, bank ${TEMPO.cap} to win outright.<br>
    4. Abilities reshape the fight: engineers raise tiles, glaciers build stairs, demolish drops a foe's perch.<br>
    5. <b>End turn</b> — the enemy AI (rushers, snipers, guardians, healers, flankers, artillery) answers.<br>
    Win by routing the enemy <i>or</i> banking 100 tempo. Stars vs par, XP levels your banners, gold and unlocks persist.</div>`;
}
function renderAll() { draw(); renderSide(); }

// ---------- battle flow ----------
function levelsFromSave() {
  const levels = {};
  for (const c of CLASSES) levels[c.id] = E.levelForXp(save.xp[c.id] || 0);
  return levels;
}
function startMission(i, opts = {}) {
  missionIdx = i;
  battle = E.startBattle({ mission: MISSIONS[i], difficulty: save.difficulty, seed: opts.seed || ('run' + Date.now()),
    levels: levelsFromSave(), mutator: opts.mutator, commander: opts.commander });
  screen = 'battle'; selected = battle.units.find(u => u.side === 'player');
  cursor = { x: selected.x, y: selected.y }; undoSnap = null; pendingAbility = null;
  banner = MISSIONS[i].name.toUpperCase();
  setTimeout(() => { banner = ''; draw(); }, opts.shot ? 999999 : 1400);
  sfx.turn(); renderAll();
}
function startSkirmish() {
  const i = Math.floor(Math.random() * MISSIONS.length);
  startMission(i, { mutator: MUTATORS[Math.floor(Math.random() * MUTATORS.length)],
    commander: COMMANDERS[Math.floor(Math.random() * COMMANDERS.length)] });
}
function snapshot() {
  return JSON.stringify({ units: battle.units.map(u => ({ ...u, statuses: { ...u.statuses }, cooldowns: { ...u.cooldowns }, items: [...u.items] })),
    tempo: { ...battle.tempo }, heights: battle.map.tiles.map(t => t.height), log: [...battle.log], round: battle.round });
}
function undoMove() {
  if (!undoSnap) return;
  const s = JSON.parse(undoSnap);
  battle.units = s.units; battle.tempo = s.tempo; battle.log = s.log; battle.round = s.round;
  battle.map.tiles.forEach((t, i) => t.height = s.heights[i]);
  selected = battle.units.find(u => u.side === 'player' && !u.done) || battle.units[0];
  undoSnap = null; renderAll();
}
function advanceSelection() {
  const next = battle.units.find(u => u.hp > 0 && u.side === 'player' && !u.done);
  if (next) { selected = next; cursor = { x: next.x, y: next.y }; }
}
function afterAction() {
  if (battle.winner) return finishBattle();
  advanceSelection(); renderAll();
}
function finishBattle() {
  const b = battle;
  if (b.winner === 'player') {
    sfx.victory();
    const r = E.campaignRewards(b.mission, { winner: 'player', rounds: b.round });
    save.stars[b.mission.id] = Math.max(save.stars[b.mission.id] || 0, r.stars);
    save.gold += r.gold; save.wins++;
    save.unlocked = Math.max(save.unlocked, Math.min(MISSIONS.length, missionIdx + 2));
    for (const u of b.units.filter(u => u.side === 'player')) save.xp[u.classId] = (save.xp[u.classId] || 0) + r.xp;
    b.log.push(`Victory: ${r.stars}★, +${r.xp} XP to each banner, +${r.gold} gold.`);
  } else { sfx.defeat(); b.log.push('Defeat. The heights keep their secrets — try another approach.'); }
  persist(); renderAll();
}
function endPlayerPhase() {
  const b = battle;
  if (!b || b.phase !== 'player' || b.winner) return;
  undoSnap = null; pendingAbility = null;
  E.endPhase(b); banner = 'ENEMY PHASE'; renderAll();
  setTimeout(() => {
    E.aiPhase(b, 'enemy');
    if (!b.winner) { E.endPhase(b); banner = `ROUND ${b.round}`; sfx.turn(); }
    else banner = '';
    setTimeout(() => { banner = ''; if (b.winner) finishBattle(); else { advanceSelection(); renderAll(); } }, 650);
    renderAll();
  }, 420);
}
function useAbilityUi(id) {
  const ab = ABILITY_BY_ID[id];
  if (ab.kind === 'self') {
    if (E.useAbility(battle, selected, id)) { sfx.tempo(); afterAction(); }
    return;
  }
  pendingAbility = pendingAbility === id ? null : id;
  renderAll();
}
function clickTile(x, y) {
  const b = battle;
  if (!b || screen !== 'battle' || b.phase !== 'player' || b.winner) return;
  cursor = { x, y };
  const unit = E.unitAt(b, x, y);
  if (pendingAbility && selected) {
    const target = unit || { x, y };
    if (E.useAbility(b, selected, pendingAbility, target)) { pendingAbility = null; sfx.hit(1); afterAction(); return; }
    pendingAbility = null; renderAll(); return;
  }
  if (unit && unit.side === 'player') { selected = unit; sfx.select(); renderAll(); return; }
  if (!selected || selected.done) return;
  if (unit && unit.side === 'enemy' && !selected.acted && E.inRange(b, selected, unit)) {
    const before = b.tempo.player;
    const r = E.strike(b, selected, unit);
    selected.acted = true; selected.done = true; undoSnap = null;
    if (r.hit) (r.crit ? sfx.crit() : sfx.hit(r.dh)); else sfx.miss();
    if (b.tempo.player > before) setTimeout(() => sfx.tempo(), 160);
    afterAction(); return;
  }
  const reach = E.reachable(b, selected);
  if (reach.has(E.key(x, y)) && (x !== selected.x || y !== selected.y)) {
    undoSnap = snapshot();
    if (E.moveUnit(b, selected, x, y)) { sfx.move(); renderAll(); }
    else undoSnap = null;
  }
}
cv.addEventListener('click', e => {
  if (!battle || screen !== 'battle') return;
  const r = cv.getBoundingClientRect(), T = TILE();
  const x = Math.floor(((e.clientX - r.left) * 860 / r.width - OX()) / T);
  const y = Math.floor(((e.clientY - r.top) * 640 / r.height - OY()) / T);
  if (x >= 0 && y >= 0 && x < battle.map.w && y < battle.map.h) clickTile(x, y);
});
cv.addEventListener('mousemove', e => {
  if (!battle || screen !== 'battle') return;
  const r = cv.getBoundingClientRect(), T = TILE();
  const x = Math.floor(((e.clientX - r.left) * 860 / r.width - OX()) / T);
  const y = Math.floor(((e.clientY - r.top) * 640 / r.height - OY()) / T);
  const nh = (x >= 0 && y >= 0 && x < battle.map.w && y < battle.map.h) ? { x, y } : null;
  if (JSON.stringify(nh) !== JSON.stringify(hover)) { hover = nh; renderAll(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'm' || e.key === 'M') { setMuted(!isMuted()); renderSide(); return; }
  if (screen !== 'battle' || !battle) return;
  const k = e.key.toLowerCase();
  if (k === 'arrowleft') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'arrowright') cursor.x = Math.min(battle.map.w - 1, cursor.x + 1);
  else if (k === 'arrowup') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'arrowdown') cursor.y = Math.min(battle.map.h - 1, cursor.y + 1);
  else if (k === 'enter') { clickTile(cursor.x, cursor.y); return; }
  else if (k === 'e') { endPlayerPhase(); return; }
  else if (k === 'u') { undoMove(); return; }
  else if (k === 'escape') { pendingAbility = null; renderAll(); return; }
  else if (k === 'tab') { e.preventDefault(); const ready = battle.units.filter(u => u.hp > 0 && u.side === 'player' && !u.done);
    if (ready.length) { selected = ready[(ready.indexOf(selected) + 1) % ready.length]; cursor = { x: selected.x, y: selected.y }; } }
  else return;
  hover = { ...cursor }; renderAll();
});

// ---------- screenshot staging (?shot=title|battle|codex|victory) ----------
function stageShot(name) {
  if (name === 'title') { screen = 'title'; battle = null; renderAll(); return; }
  if (name === 'codex') { screen = 'codex'; renderAll(); return; }
  if (name === 'battle') {
    startMission(5, { seed: 'highfall-shot', mutator: MUTATORS[9], commander: COMMANDERS[11], shot: true });
    banner = '';
    // play two full rounds with the bot, then select a unit mid-decision
    for (let i = 0; i < 2 && !battle.winner; i++) {
      E.aiPhase(battle, 'player'); E.endPhase(battle);
      E.aiPhase(battle, 'enemy'); E.endPhase(battle);
    }
    // stage a real downhill decision: find a unit that can move above a foe
    let bestStage = null;
    for (const u of battle.units.filter(u => u.hp > 0 && u.side === 'player' && !u.done)) {
      for (const t of E.reachable(battle, u).values()) {
        const sx = u.x, sy = u.y; u.x = t.x; u.y = t.y;
        for (const foe of battle.units.filter(o => o.hp > 0 && o.side === 'enemy' && E.inRange(battle, u, o))) {
          const f = E.forecast(battle, u, foe);
          const score = f.dh * 10 + f.dmg + f.tempo;
          if (f.dh >= 1 && (!bestStage || score > bestStage.score)) bestStage = { score, u, x: t.x, y: t.y, foe };
        }
        u.x = sx; u.y = sy;
      }
    }
    let foe = null;
    if (bestStage) {
      selected = bestStage.u;
      E.moveUnit(battle, selected, bestStage.x, bestStage.y);
      foe = bestStage.foe;
    } else {
      selected = battle.units.filter(u => u.hp > 0 && u.side === 'player')[0];
      foe = battle.units.filter(u => u.hp > 0 && u.side === 'enemy')
        .sort((a, z) => E.dist(selected, a) - E.dist(selected, z))[0];
    }
    hover = foe ? { x: foe.x, y: foe.y } : null;
    cursor = { x: selected.x, y: selected.y };
    battle.log.push('Forecast above: the downhill step is worth damage, crit and tempo at once.');
    renderAll(); return;
  }
  if (name === 'victory') {
    startMission(8, { seed: 'probe', mutator: MUTATORS[0], commander: COMMANDERS[11], shot: true });
    banner = '';
    let guard = 0;
    while (!battle.winner && guard++ < 60) {
      E.aiPhase(battle, 'player'); if (battle.winner) break;
      E.endPhase(battle); E.aiPhase(battle, 'enemy'); if (battle.winner) break;
      E.endPhase(battle);
    }
    if (battle.winner === 'player') {
      const r = E.campaignRewards(battle.mission, { winner: 'player', rounds: battle.round });
      battle.log.push(`Victory: ${r.stars}★ vs par ${battle.mission.par}, +${r.xp} XP, +${r.gold} gold. Campaign complete — skirmish rolls 108 battlefields.`);
    }
    selected = battle.units.find(u => u.hp > 0 && u.side === 'player') || null;
    renderAll(); return;
  }
  renderAll();
}
const shot = params.get('shot');
if (shot) stageShot(shot); else renderAll();
setInterval(() => { animT++; if (screen === 'title') draw(); }, 900);
