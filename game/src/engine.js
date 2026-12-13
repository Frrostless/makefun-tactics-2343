// HIGHFALL deterministic engine — no DOM, no Math.random. The same module
// drives the browser UI and the node bot-playthrough tests.
//
// Governing rule: HEIGHT. Every tile is height 0-4. Striking downhill
// (attacker higher) adds +2 damage, +8% crit and TEMPO per step; striking
// uphill subtracts 2 damage and 10% hit per step. TEMPO is the double-duty
// resource: earned by downhill/flank hits and kills, spent on extra
// actions, and banking 100 wins the battle by height dominance — so the
// ridge fight is also the victory clock.
import { TERRAIN, CLASSES, CLASS_BY_ID, ABILITIES, ITEMS, STATUSES, MISSIONS, MUTATORS, COMMANDERS, TEMPO, DIFFICULTIES } from './data.js';

export function makeRng(seed) {
  let s = 2166136261;
  for (const ch of String(seed)) { s ^= ch.codePointAt(0); s = Math.imul(s, 16777619); }
  return () => { s = Math.imul(s ^ (s >>> 15), 2246822507); s ^= s >>> 13; return ((s >>> 0) % 100000) / 100000; };
}
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
export function makeUnit(classId, side, x, y, level = 1) {
  const c = CLASS_BY_ID[classId];
  const hp = c.hp + (level - 1) * 4;
  return { id: nextId++, classId, side, x, y, level, hp, maxHp: hp,
    atk: c.atk + Math.floor((level - 1) * 1.2), def: c.def + Math.floor((level - 1) / 2),
    moved: 0, acted: false, done: false, statuses: {}, cooldowns: {}, items: ['tonic'] };
}

export function parseMap(rows) {
  const tiles = [];
  rows.forEach((row, y) => [...row].forEach((g, x) => {
    const t = TERRAIN[g === 'P' ? '.' : g] || TERRAIN['.'];
    tiles.push({ x, y, glyph: g === 'P' ? '.' : g, height: t.height, cover: t.cover, cost: t.cost, name: t.name, trap: null });
  }));
  return { w: rows[0].length, h: rows.length, tiles };
}
export const tileAt = (b, x, y) => b.map.tiles[y * b.map.w + x];
export const unitAt = (b, x, y) => b.units.find(u => u.hp > 0 && u.x === x && u.y === y);
export function effHeight(b, u) {
  let h = tileAt(b, u.x, u.y).height;
  if (u.classId === 'golem') h += (u.side === 'enemy' && b.commander?.mods.golemHeight) ? b.commander.mods.golemHeight : 1;
  if (u.statuses.hexed) h -= 2;
  if (u.statuses.hexup) h += 1;
  return h;
}

// Start a battle from a mission (or a skirmish roll of map+mutator+commander).
export function startBattle({ mission, difficulty = 'normal', seed = 'highfall', levels = {}, mutator = null, commander = null }) {
  const diff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const map = parseMap(mission.map);
  const units = [];
  const spawns = [];
  mission.map.forEach((row, y) => [...row].forEach((g, x) => { if (g === 'P') spawns.push([x, y]); }));
  // Extra roster units deploy on free tiles near the P column.
  const free = [];
  const avgSpawnY = spawns.reduce((s, [, y]) => s + y, 0) / Math.max(1, spawns.length);
  for (let y = 0; y < map.h; y++) for (let x = 0; x < 3; x++)
    if (!spawns.some(([sx, sy]) => sx === x && sy === y) && map.tiles[y * map.w + x].cost < 90
      && !mission.foes.some(([, fx, fy]) => fx === x && fy === y)) free.push([x, y]);
  free.sort((a, z) => (a[0] - z[0]) || (Math.abs(a[1] - avgSpawnY) - Math.abs(z[1] - avgSpawnY)));
  mission.roster.forEach((cid, i) => {
    const [x, y] = spawns[i] || free.shift() || [0, i % map.h];
    units.push(makeUnit(cid, 'player', x, y, levels[cid] || 1));
  });
  for (const [cid, x, y] of mission.foes) {
    const u = makeUnit(cid, 'enemy', x, y, 1);
    u.items = []; // the player's edge: carried supplies
    u.maxHp = u.hp = Math.round(u.hp * diff.enemyHp);
    u.atk += diff.enemyAtk;
    units.push(u);
  }
  const cmd = commander || COMMANDERS[MISSIONS.indexOf(mission) % COMMANDERS.length];
  const b = { mission, difficulty, map, units, round: 1, phase: 'player', rng: makeRng(seed + mission.id),
    tempo: { player: 0, enemy: cmd?.mods.startTempo || 0 }, log: [], winner: null, mutator: mutator || MUTATORS[0],
    commander: cmd, kills: { player: 0, enemy: 0 }, downhillHits: 0 };
  b.log.push(`${mission.name}: ${mission.objective} Commander: ${cmd.name} (${cmd.trait}).`);
  return b;
}

// Reachable tiles with Dijkstra; uphill steps cost +1 per height gained
// (skirmishers and rope ignore it), cliffs are impassable, foes block.
export function reachable(b, u) {
  const c = CLASS_BY_ID[u.classId];
  let budget = c.move + (u.statuses.chilled ? -2 : 0) + (u.statuses.tailwind ? 3 : 0);
  if (u.statuses.pinned) budget = 0;
  if (b.round === 1 && u.side === 'enemy' && b.commander?.mods.firstMove) budget += b.commander.mods.firstMove;
  const best = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, steps: 0 }]]);
  const queue = [{ x: u.x, y: u.y, cost: 0, steps: 0 }];
  while (queue.length) {
    queue.sort((a, z) => a.cost - z.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= b.map.w || y >= b.map.h) continue;
      const t = tileAt(b, x, y);
      if (t.cost >= 90) continue;
      const occ = unitAt(b, x, y);
      if (occ && occ.side !== u.side) continue;
      let step = t.cost;
      if (b.mutator.id === 'flood' && t.height === 0) step = 3;
      if (u.side === 'enemy' && b.commander?.mods.ignoreScree && t.glyph === 's') step = 1;
      const climb = Math.max(0, t.height - tileAt(b, cur.x, cur.y).height);
      if (u.classId !== 'skirmish' && !u.statuses.rope && !(u.statuses.tailwind && climb === 0)) step += climb;
      if (u.statuses.tailwind && t.height < tileAt(b, cur.x, cur.y).height) step = Math.max(0, step - 1);
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!best.has(k) || best.get(k).cost > cost) {
        const node = { x, y, cost, steps: cur.steps + 1 };
        best.set(k, node); queue.push(node);
      }
    }
  }
  for (const [k, v] of best) { const occ = unitAt(b, v.x, v.y); if (occ && occ.id !== u.id) best.delete(k); }
  return best;
}

export function rangeOf(b, u) {
  const c = CLASS_BY_ID[u.classId];
  let [lo, hi] = c.range;
  if (u.classId === 'archer') hi += Math.floor(effHeight(b, u) / 2);
  if (u.side === 'enemy' && u.classId === 'archer' && b.commander?.mods.archerRange && effHeight(b, u) >= 2) hi += 1;
  if (u.items.includes('lens')) hi += 1;
  if (b.mutator.id === 'fog') hi = Math.min(hi, 3);
  return [lo, hi];
}
export const inRange = (b, u, t) => { const [lo, hi] = rangeOf(b, u); const d = dist(u, t); return d >= lo && d <= hi; };

function flanked(b, atk, def) {
  // An ally of the attacker on the exact opposite side of the defender.
  const ox = def.x + (def.x - atk.x), oy = def.y + (def.y - atk.y);
  const o = unitAt(b, ox, oy);
  return !!(o && o.side === atk.side && o.id !== atk.id);
}

// Combat forecast — the exact numbers the UI shows before you commit.
export function forecast(b, atk, def, opts = {}) {
  const dh = effHeight(b, atk) - effHeight(b, def); // + = striking downhill
  const eclipse = b.mutator.id === 'eclipse' ? 2 : 1;
  let atkStat = atk.atk + (atk.statuses.inspired ? 2 : 0) - (atk.statuses.dirged ? 2 : 0);
  if (atk.classId === 'berserk') atkStat += Math.floor((atk.maxHp - atk.hp) / 8);
  if (atk.classId === 'beastmaster') atkStat += Math.min(3, b.units.filter(o => o.hp > 0 && o.side === atk.side && o.id !== atk.id && dist(o, atk) === 1).length);
  if (atk.side === 'enemy' && b.commander?.mods.tyrant && atk.classId === 'berserk' && effHeight(b, atk) >= 3) atkStat += 2;
  let defStat = def.def + (def.statuses.guarded ? 4 : 0);
  if (def.side === 'enemy' && def.classId === 'warden' && b.commander?.mods.wardenDef && effHeight(b, def) <= 1) defStat += 3;
  // Warden aura: adjacent ally warden grants -2 damage taken.
  const aura = b.units.some(o => o.hp > 0 && o.side === def.side && o.classId === 'warden' && o.id !== def.id && dist(o, def) === 1);
  let cover = opts.ignoreCover ? 0 : tileAt(b, def.x, def.y).cover;
  if (def.statuses.melted) cover = 0;
  let heightDmg = dh * 2 * eclipse;
  if (def.classId === 'sentinel' && heightDmg > 0) heightDmg = Math.floor(heightDmg / 2); // Brace
  const flank = flanked(b, atk, def) || opts.alwaysFlank;
  let flankDmg = flank ? 3 + (atk.side === 'enemy' ? (b.commander?.mods.flankBonus || 0) : 0) : 0;
  let charge = (atk.classId === 'lancer' && (opts.movedSteps ?? atk.moved) >= 3) ? 4 : 0;
  let dive = (atk.classId === 'stormrider' && dh >= 2) ? 6 : 0;
  let dmg = Math.max(1, atkStat - defStat - cover + heightDmg + flankDmg + charge + dive - (aura ? 2 : 0));
  if (opts.mult) dmg = Math.max(1, Math.round(dmg * opts.mult));
  let hit = 88 + Math.min(0, dh) * 10 * eclipse + (atk.items.includes('spyglass') ? 15 : 0);
  if (b.mutator.id === 'rain' && dist(atk, def) > 1) hit -= 10;
  if (def.statuses.smoked) hit -= 40;
  if (b.mutator.id === 'fog' && effHeight(b, def) === 0) hit -= 10;
  if (opts.neverMiss || (atk.classId === 'ranger' && dh > 0 && opts.deadeye)) hit = 100;
  hit = Math.max(25, Math.min(100, hit));
  let crit = 5 + Math.max(0, dh) * 8 * eclipse + (b.mutator.id === 'bloodmoon' ? 15 : 0);
  if (opts.deadeye && dh > 0) crit = 100;
  const tempo = dh > 0 ? TEMPO.downhillHit + (dh - 1) * TEMPO.perHeightStep : (flank ? TEMPO.flankHit : 0);
  return { dmg, hit, crit: Math.min(100, crit), dh, flank, cover, tempo, lethal: dmg >= def.hp };
}

function gainTempo(b, side, amount) {
  if (amount <= 0 || b.winner) return;
  let a = amount * (b.mutator.id === 'eclipse' ? 1.5 : 1);
  if (side === 'player' && b.commander?.mods.tempoTax && b.units.some(u => u.hp > 0 && u.side === 'enemy' && u.classId === 'bard')) a *= (1 - b.commander.mods.tempoTax);
  b.tempo[side] = Math.min(TEMPO.cap, b.tempo[side] + Math.round(a));
  if (b.tempo[side] >= TEMPO.cap) { b.winner = side; b.log.push(`${side === 'player' ? 'You bank' : 'Enemy banks'} 100 tempo — height dominance wins the battle.`); }
}

export function applyDamage(b, src, def, dmg, opts = {}) {
  if (def.items.includes('aegis') && !def.aegisUsed) { dmg = Math.ceil(dmg / 2); def.aegisUsed = true; }
  def.hp -= dmg;
  def.tookThisRound = (def.tookThisRound || 0) + dmg;
  if (def.hp <= 0) {
    def.hp = 0; b.kills[src ? src.side : 'player']++;
    if (src) gainTempo(b, src.side, TEMPO.kill + (b.mutator.id === 'bloodmoon' ? 6 : 0));
    b.log.push(`${CLASS_BY_ID[def.classId].name} (${def.side}) falls.`);
    checkRout(b);
  }
  return dmg;
}
function checkRout(b) {
  if (b.winner) return;
  if (!b.units.some(u => u.hp > 0 && u.side === 'enemy')) { b.winner = 'player'; b.log.push('Enemy routed. The ridge is yours.'); }
  else if (!b.units.some(u => u.hp > 0 && u.side === 'player')) { b.winner = 'enemy'; b.log.push('Your force is routed.'); }
}

// One attack resolution (also used for counters/overwatch).
export function strike(b, atk, def, opts = {}) {
  const f = forecast(b, atk, def, opts);
  const roll = b.rng() * 100;
  if (roll > f.hit) { b.log.push(`${CLASS_BY_ID[atk.classId].name} misses ${CLASS_BY_ID[def.classId].name} (hit ${f.hit}%).`); return { hit: false, ...f }; }
  const crit = b.rng() * 100 < f.crit;
  const dmg = applyDamage(b, atk, def, crit ? Math.round(f.dmg * 1.6) : f.dmg);
  if (f.dh > 0) { b.downhillHits++; gainTempo(b, atk.side, f.tempo + (b.mutator.id === 'emberwind' ? 2 : 0)); }
  else if (f.flank) gainTempo(b, atk.side, f.tempo);
  b.log.push(`${CLASS_BY_ID[atk.classId].name} hits ${CLASS_BY_ID[def.classId].name} for ${dmg}${crit ? ' CRIT' : ''}${f.dh > 0 ? ` (downhill +${f.dh})` : f.dh < 0 ? ` (uphill ${f.dh})` : ''}${f.flank ? ' FLANK' : ''}.`);
  // On-hit statuses from class/item/commander.
  if (def.hp > 0) {
    if ((atk.classId === 'pyro' || atk.items.includes('ember') || (atk.side === 'enemy' && b.commander?.mods.ignite)) && b.mutator.id !== 'rain') def.statuses.burning = 2;
    if (atk.classId === 'frost' || atk.items.includes('frostch')) def.statuses.chilled = b.mutator.id === 'frostbite' ? 2 : 1;
    if (opts.pin) def.statuses.pinned = 1;
    if (opts.melt) def.statuses.melted = 1;
  }
  // Riposte: duelist counterattacks a foe who struck from below.
  if (def.hp > 0 && def.classId === 'duelist' && f.dh < 0 && inRange(b, def, atk) && !opts.counter) {
    b.log.push('Riposte!');
    strike(b, def, atk, { counter: true });
  }
  return { hit: true, crit, dmg, ...f };
}

export function moveUnit(b, u, x, y) {
  const reach = reachable(b, u);
  const node = reach.get(key(x, y));
  if (!node) return false;
  u.x = x; u.y = y; u.moved = node.steps;
  const t = tileAt(b, x, y);
  if (t.trap && t.trap !== u.side) { t.trap = null; b.log.push(`${CLASS_BY_ID[u.classId].name} springs a snare!`); applyDamage(b, null, u, 6); u.statuses.pinned = 1; }
  if (b.mutator.id === 'goldrush' && t.glyph === 'r' && !t.looted) { t.looted = true; gainTempo(b, u.side, 10); }
  if (b.mutator.id === 'flood' && t.height === 0) u.statuses.chilled = 1;
  if (b.mutator.id === 'frostbite' && t.height >= 4) u.statuses.chilled = 1;
  // Overwatch: watching foes shoot the mover once.
  for (const w of b.units.filter(o => o.hp > 0 && o.side !== u.side && o.statuses.watching && inRange(b, o, u))) {
    delete w.statuses.watching;
    b.log.push(`${CLASS_BY_ID[w.classId].name} overwatch shot!`);
    strike(b, w, u, { counter: true });
    if (u.hp <= 0) break;
  }
  return true;
}

// Use an ability. Returns true if it resolved. Generic kinds cover the
// table; signature effects are special-cased by id.
export function useAbility(b, u, abilityId, target) {
  const ab = ABILITIES.find(a => a.id === abilityId);
  if (!ab || ab.kind === 'passive' || (u.cooldowns[abilityId] || 0) > 0) return false;
  const cd = (u.side === 'enemy' && abilityId === 'rampart' && b.commander?.mods.rampartFree) ? 0 : ab.cd;
  const done = () => { u.cooldowns[abilityId] = cd; u.acted = true; u.done = true; return true; };
  switch (abilityId) {
    case 'shieldwall': u.statuses.guarded = 1; return done();
    case 'smokebomb': u.statuses.smoked = 1; return done();
    case 'foresight': u.statuses.watching = 1; return done();
    case 'tailwind': u.statuses.tailwind = 1; u.acted = false; u.done = false; u.cooldowns[abilityId] = cd; return true;
    case 'borrowtime':
      if (b.tempo[u.side] < TEMPO.borrowCost) return false;
      b.tempo[u.side] -= TEMPO.borrowCost; u.done = false; u.acted = false; u.cooldowns[abilityId] = cd;
      b.log.push(`${CLASS_BY_ID[u.classId].name} borrows time (-${TEMPO.borrowCost} tempo).`); return true;
    case 'quake': b.units.filter(o => o.hp > 0 && o.side !== u.side && dist(o, u) === 1).forEach(o => { applyDamage(b, u, o, 5); if (o.hp > 0) o.statuses.pinned = 1; }); return done();
    case 'anthem': b.units.filter(o => o.hp > 0 && o.side === u.side && dist(o, u) <= 2).forEach(o => o.statuses.inspired = 1); return done();
    case 'dirge': b.units.filter(o => o.hp > 0 && o.side !== u.side && dist(o, u) <= 2).forEach(o => o.statuses.dirged = 1); return done();
    case 'rally': if (target) { target.done = false; target.acted = false; } return done();
    case 'mend': if (target) { const heal = 12 + Math.max(0, effHeight(b, u) - effHeight(b, target)) * 2; target.hp = Math.min(target.maxHp, target.hp + heal); b.log.push(`Mend heals ${heal}.`); } return done();
    case 'cleanse': if (target) { target.statuses = {}; target.hp = Math.min(target.maxHp, target.hp + 5); } return done();
    case 'transfuse': if (target) { const give = Math.min(8, u.hp - 1); u.hp -= give; target.hp = Math.min(target.maxHp, target.hp + give); } return done();
    case 'rewind': if (target) target.hp = Math.min(target.maxHp, target.hp + Math.min(10, target.tookThisRound || 0)); return done();
    case 'rampart': case 'glacier': {
      const t = target && target.x !== undefined ? tileAt(b, target.x, target.y) : tileAt(b, u.x, u.y);
      if (t.height < 4 && t.cost < 90) { t.height++; b.log.push(`${ab.name}: tile raised to height ${t.height}.`); }
      return done(); }
    case 'demolish': {
      const t = tileAt(b, target.x, target.y);
      if (t.height > 0) t.height--;
      const occ = unitAt(b, target.x, target.y); if (occ) applyDamage(b, u, occ, 4);
      return done(); }
    case 'trap': tileAt(b, target.x, target.y).trap = u.side; return done();
    case 'leap': if (target && dist(u, target) <= 3 && !unitAt(b, target.x, target.y)) { u.x = target.x; u.y = target.y; u.moved = 3; u.cooldowns[abilityId] = cd; return true; } return false;
    case 'volley': case 'fireball': {
      const cx = target.x, cy = target.y;
      for (const o of b.units.filter(o => o.hp > 0 && o.side !== u.side && Math.abs(o.x - cx) <= 1 && Math.abs(o.y - cy) <= 1))
        strike(b, u, o, { mult: abilityId === 'volley' ? 0.6 : (o.x === cx && o.y === cy ? 1 : 0.5) });
      return done(); }
    case 'skewer': {
      strike(b, u, target);
      const bx = target.x + Math.sign(target.x - u.x), by = target.y + Math.sign(target.y - u.y);
      const behind = unitAt(b, bx, by);
      if (behind && behind.side !== u.side) applyDamage(b, u, behind, 5);
      return done(); }
    case 'pinshot': strike(b, u, target, { pin: true }); return done();
    case 'impale': strike(b, u, target, { pin: true }); return done();
    case 'acidflask': strike(b, u, target, { melt: true }); return done();
    case 'deadeye': strike(b, u, target, { deadeye: true, neverMiss: true }); return done();
    case 'lightning': strike(b, u, target, { ignoreCover: true }); return done();
    case 'sicem': strike(b, u, target, { alwaysFlank: true }); return done();
    case 'lunge': strike(b, u, target); if (target.hp <= 0) { u.x = target.x; u.y = target.y; } return done();
    case 'hex': strike(b, u, target); if (target.hp > 0) { target.statuses.hexed = 1; u.statuses.hexup = 1; } return done();
    case 'siphon': { const d = applyDamage(b, u, target, 6); u.hp = Math.min(u.maxHp, u.hp + d); return done(); }
    default: if (target && target.side !== u.side) { strike(b, u, target); return done(); } return false;
  }
}

export function useItem(b, u, itemId, target) {
  const i = u.items.indexOf(itemId);
  if (i < 0) return false;
  if (['boots','lens','aegis','ember','frostch','banner','rations','spyglass'].includes(itemId)) return false; // passive charms
  u.items.splice(i, 1);
  if (itemId === 'tonic') u.hp = Math.min(u.maxHp, u.hp + 14);
  if (itemId === 'elixir') { u.statuses = {}; u.hp = Math.min(u.maxHp, u.hp + 8); }
  if (itemId === 'rope') u.statuses.rope = 1;
  if (itemId === 'bomb' && target) for (const o of b.units.filter(o => o.hp > 0 && o.side !== u.side && Math.abs(o.x - target.x) <= 1 && Math.abs(o.y - target.y) <= 1)) applyDamage(b, u, o, 6);
  u.acted = true; u.done = true;
  return true;
}

// Spend tempo for an extra action (the action-economy half of TEMPO).
export function spendTempoExtraAction(b, u) {
  if (b.tempo[u.side] < TEMPO.extraActionCost || !u.done) return false;
  b.tempo[u.side] -= TEMPO.extraActionCost;
  u.done = false; u.acted = false; u.moved = 0;
  b.log.push(`${CLASS_BY_ID[u.classId].name} surges on tempo (-${TEMPO.extraActionCost}) and acts again.`);
  return true;
}

function tickStatuses(b, side) {
  for (const u of b.units.filter(u => u.hp > 0 && u.side === side)) {
    if (u.statuses.burning) { applyDamage(b, null, u, 3 + (b.mutator.id === 'emberwind' ? 2 : 0)); u.statuses.burning--; if (!u.statuses.burning) delete u.statuses.burning; }
    for (const s of ['chilled','pinned','inspired','dirged','guarded','smoked','hexed','hexup','melted','tailwind','rope']) {
      if (u.statuses[s]) { u.statuses[s]--; if (!u.statuses[s]) delete u.statuses[s]; }
    }
    for (const k of Object.keys(u.cooldowns)) if (u.cooldowns[k] > 0) u.cooldowns[k]--;
    u.moved = 0; u.acted = false; u.done = false; u.tookThisRound = 0;
  }
}
export function endPhase(b) {
  if (b.winner) return;
  if (b.phase === 'player') { b.phase = 'enemy'; tickStatuses(b, 'enemy'); }
  else {
    b.phase = 'player'; b.round++;
    if (b.mutator.id === 'quake' && b.round % 3 === 0) {
      const t = b.map.tiles[Math.floor(b.rng() * b.map.tiles.length)];
      if (t.height > 0 && t.cost < 90) { t.height--; b.log.push(`Aftershock: a tile drops to height ${t.height}.`); }
    }
    tickStatuses(b, 'player');
    if (b.round > 30) { // victory clock backstop: tempo decides
      b.winner = b.tempo.player >= b.tempo.enemy ? 'player' : 'enemy';
      b.log.push('Round 30: tempo decides the ridge.');
    }
  }
}

// ---- AI / bot: one greedy brain, six behaviour archetypes. Used for the
// enemy phase AND as the player bot in playability tests (same rules).
export function aiTakeTurn(b, u) {
  if (u.hp <= 0 || b.winner) return;
  const c = CLASS_BY_ID[u.classId];
  const foes = b.units.filter(o => o.hp > 0 && o.side !== u.side);
  const allies = b.units.filter(o => o.hp > 0 && o.side === u.side);
  if (!foes.length) return;
  if (u.hp < u.maxHp * 0.35 && u.items.includes('tonic')) { useItem(b, u, 'tonic'); return; }
  // Healers mend the most wounded ally in reach first.
  if (c.ai === 'healer' && (u.classId === 'medic' || u.classId === 'chronist')) {
    const hurt = allies.filter(o => o.hp < o.maxHp - 6).sort((a, z) => a.hp / a.maxHp - z.hp / z.maxHp)[0];
    if (hurt && dist(u, hurt) <= 3) {
      const reach = reachable(b, u);
      let bestTile = null;
      for (const t of reach.values()) if (Math.abs(t.x - hurt.x) + Math.abs(t.y - hurt.y) <= 2 && (!bestTile || tileAt(b, t.x, t.y).height > tileAt(b, bestTile.x, bestTile.y).height)) bestTile = t;
      if (bestTile) moveUnit(b, u, bestTile.x, bestTile.y);
      if (u.classId === 'medic') { useAbility(b, u, 'mend', hurt); return; }
    }
  }
  if (u.classId === 'bard') {
    const near = allies.filter(o => dist(o, u) <= 2).length;
    if (near >= 2 && !(u.cooldowns.anthem > 0)) { useAbility(b, u, 'anthem'); return; }
  }
  if (u.classId === 'engineer' && !(u.cooldowns.rampart > 0) && tileAt(b, u.x, u.y).height < 2 && b.rng() < 0.5) {
    useAbility(b, u, 'rampart', { x: u.x, y: u.y }); return;
  }
  // Score every (destination, target) pair by expected value: damage,
  // kills, downhill tempo, height held, and exposure to counter-fire.
  const reach = reachable(b, u);
  let best = null;
  const home = { x: u.x, y: u.y };
  for (const t of reach.values()) {
    const saved = { x: u.x, y: u.y, moved: u.moved };
    u.x = t.x; u.y = t.y; u.moved = t.steps;
    const h = tileAt(b, t.x, t.y).height;
    for (const foe of foes) {
      if (!inRange(b, u, foe)) continue;
      const f = forecast(b, u, foe, { movedSteps: t.steps });
      let score = f.dmg * f.hit / 100 + f.tempo * 0.55 + h * 1.1;
      if (f.lethal && f.hit >= 70) score += 14;
      if (c.ai === 'sniper') score += h * 1.6 - Math.max(0, 3 - dist(u, foe)) * 2;
      if (c.ai === 'flanker') score += (f.flank ? 6 : 0) + h * 0.8;
      if (c.ai === 'guardian') score += tileAt(b, t.x, t.y).cover * 1.5;
      if (c.ai === 'artillery') score += (foe.hp < foe.maxHp * 0.5 ? 3 : 0);
      if (c.ai === 'rusher') score += 2;
      // Exposure: expected incoming damage next phase.
      let exposure = 0;
      for (const foe2 of foes) if (foe2.hp > 0 && dist(foe2, u) <= CLASS_BY_ID[foe2.classId].move + CLASS_BY_ID[foe2.classId].range[1]) exposure += Math.max(0, foe2.atk - u.def) * 0.16;
      score -= exposure * (u.hp < u.maxHp * 0.35 ? 1.6 : 0.7);
      if (!best || score > best.score) best = { score, x: t.x, y: t.y, target: foe };
    }
    u.x = saved.x; u.y = saved.y; u.moved = saved.moved;
  }
  if (best) {
    moveUnit(b, u, best.x, best.y);
    if (u.hp > 0 && best.target.hp > 0 && inRange(b, u, best.target)) {
      // Signature ability when it clearly beats a plain strike.
      const sig = { pyro:'fireball', oracle:'lightning', ranger:'deadeye', hexer:'hex', beastmaster:'sicem', alchemist:'acidflask', lancer:'skewer', duelist:'lunge', sentinel:'impale' }[u.classId];
      if (sig && !(u.cooldowns[sig] > 0) && b.rng() < 0.75) useAbility(b, u, sig, best.target);
      else { strike(b, u, best.target); u.acted = true; u.done = true; }
    } else { u.done = true; }
    return;
  }
  // No shot: advance toward the nearest foe, preferring high ground;
  // snipers/artillery stop at range, guardians screen their allies.
  let bestTile = home, bestScore = -1e9;
  for (const t of reach.values()) {
    const h = tileAt(b, t.x, t.y).height;
    const nearest = Math.min(...foes.map(f => Math.abs(f.x - t.x) + Math.abs(f.y - t.y)));
    let score = h * 2.2 - nearest * (c.ai === 'sniper' || c.ai === 'artillery' ? 1.1 : 1.9);
    if ((c.ai === 'sniper' || c.ai === 'artillery') && nearest < c.range[0]) score -= 8;
    if (c.ai === 'guardian') score += tileAt(b, t.x, t.y).cover * 1.4 - Math.min(...allies.map(a => Math.abs(a.x - t.x) + Math.abs(a.y - t.y))) * 0.4;
    if (c.ai === 'healer') score -= Math.min(...allies.map(a => Math.abs(a.x - t.x) + Math.abs(a.y - t.y))) * 0.8;
    if (score > bestScore) { bestScore = score; bestTile = t; }
  }
  moveUnit(b, u, bestTile.x, bestTile.y);
  if (u.classId === 'oracle' && !(u.cooldowns.foresight > 0)) useAbility(b, u, 'foresight');
  else if (u.classId === 'warden' && !(u.cooldowns.shieldwall > 0)) useAbility(b, u, 'shieldwall');
  else u.done = true;
}

export function aiPhase(b, side) {
  const order = b.units.filter(u => u.hp > 0 && u.side === side)
    .sort((a, z) => CLASS_BY_ID[z.classId].speed - CLASS_BY_ID[a.classId].speed);
  for (const u of order) {
    if (b.winner) break;
    aiTakeTurn(b, u);
    // Tempo surge: a side rich in tempo buys a second action for its best unit.
    if (!b.winner && u.hp > 0 && b.tempo[side] >= 55 && spendTempoExtraAction(b, u)) aiTakeTurn(b, u);
  }
}

// Bot-play a whole battle (both sides use aiPhase). Returns outcome stats.
export function botBattle(opts) {
  const b = startBattle(opts);
  let guard = 0;
  while (!b.winner && guard++ < 80) {
    aiPhase(b, 'player'); if (b.winner) break;
    endPhase(b);
    aiPhase(b, 'enemy'); if (b.winner) break;
    endPhase(b);
  }
  return { winner: b.winner, rounds: b.round, tempo: { ...b.tempo }, kills: { ...b.kills },
    survivors: b.units.filter(u => u.hp > 0 && u.side === 'player').length,
    roster: b.units.filter(u => u.side === 'player').length, downhillHits: b.downhillHits, log: b.log };
}

// Campaign progression: XP -> levels, class unlocks per mission roster,
// stars vs par. Pure helpers the UI persists to localStorage.
export function campaignRewards(mission, result) {
  const stars = result.winner !== 'player' ? 0 : (result.rounds <= mission.par ? 3 : result.rounds <= mission.par + 3 ? 2 : 1);
  return { stars, xp: result.winner === 'player' ? 50 + stars * 10 : 15, gold: result.winner === 'player' ? 40 + stars * 15 : 0 };
}
export const levelForXp = xp => 1 + Math.floor(xp / 150);
export const COUNTS = {
  classes: CLASSES.length, abilities: ABILITIES.length, items: ITEMS.length,
  statuses: STATUSES.length, missions: MISSIONS.length, mutators: MUTATORS.length,
  battlefields: MISSIONS.length * MUTATORS.length, commanders: COMMANDERS.length,
  terrains: Object.keys(TERRAIN).length, difficulties: DIFFICULTIES.length,
  aiBehaviours: new Set(CLASSES.map(c => c.ai)).size,
};
