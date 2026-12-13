// HIGHFALL headless tests: counted content, the height rule both ways,
// tempo double-duty, and bot playability (the scale ships with evidence).
import assert from 'node:assert';
import { CLASSES, ABILITIES, ITEMS, STATUSES, MISSIONS, MUTATORS, COMMANDERS, TERRAIN, DIFFICULTIES, CLASS_BY_ID, TEMPO } from '../game/src/data.js';
import * as E from '../game/src/engine.js';

let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; console.log('ok -', msg); };

// --- counted content (real tables, asserted) ---
ok(CLASSES.length === 20, `20 unit classes (got ${CLASSES.length})`);
ok(ABILITIES.length === 40, `40 abilities (got ${ABILITIES.length})`);
ok(ITEMS.length === 12, `12 items (got ${ITEMS.length})`);
ok(ABILITIES.length + ITEMS.length === 52, '52 abilities+items');
ok(MISSIONS.length === 9, '9-mission campaign');
ok(MUTATORS.length === 12 && MISSIONS.length * MUTATORS.length === 108, '108 battlefields (9 maps x 12 mutators)');
ok(COMMANDERS.length === 12, '12 enemy commanders');
ok(STATUSES.length === 8, '8 status effects');
ok(Object.keys(TERRAIN).length === 11, '11 terrain types, heights 0-4');
ok(DIFFICULTIES.length === 3, '3 difficulty modes');
ok(new Set(CLASSES.map(c => c.ai)).size === 6, '6 enemy AI behaviours');
for (const c of CLASSES) for (const a of c.abilities)
  ok(ABILITIES.some(x => x.id === a), `${c.name} ability ${a} exists`);
for (const m of MISSIONS) {
  ok(m.map.every(r => r.length === m.map[0].length), `${m.name} map is rectangular`);
  ok(m.roster.length >= 4 && m.foes.length >= 4, `${m.name} fields ${m.roster.length} vs ${m.foes.length}`);
  for (const [cid, x, y] of m.foes) ok(CLASS_BY_ID[cid] && x < m.map[0].length && y < m.map.length, `${m.name} foe ${cid} on-map`);
}

// --- the height rule, both ways ---
{
  const b = E.startBattle({ mission: MISSIONS[0], seed: 'rule' });
  const atk = b.units.find(u => u.side === 'player');
  const def = b.units.find(u => u.side === 'enemy');
  atk.x = 4; atk.y = 1; def.x = 4; def.y = 2; // hill (h2) vs hill (h2) baseline
  E.tileAt(b, 4, 1).height = 3; E.tileAt(b, 4, 2).height = 1;
  const down = E.forecast(b, atk, def);
  E.tileAt(b, 4, 1).height = 1; E.tileAt(b, 4, 2).height = 3;
  const up = E.forecast(b, atk, def);
  ok(down.dh === 2 && up.dh === -2, 'height difference is signed');
  ok(down.dmg - up.dmg === 8, `downhill +2/step vs uphill -2/step (swing ${down.dmg - up.dmg} over 2 steps)`);
  ok(down.crit > up.crit && down.hit > up.hit, 'downhill crits more, uphill misses more');
  ok(down.tempo > 0 && up.tempo === 0, 'only downhill/flank hits earn tempo');
}

// --- tempo double duty: action economy AND victory clock ---
{
  const b = E.startBattle({ mission: MISSIONS[0], seed: 'tempo' });
  const u = b.units.find(x => x.side === 'player');
  u.done = true; b.tempo.player = TEMPO.extraActionCost;
  ok(E.spendTempoExtraAction(b, u) && !u.done && b.tempo.player === 0, 'spend 30 tempo = extra action');
  const foe = b.units.find(x => x.side === 'enemy');
  foe.hp = 1; b.tempo.player = 95;
  const atk = b.units.find(x => x.side === 'player' && x.classId === 'archer');
  atk.x = foe.x; atk.y = Math.max(0, foe.y - 2);
  E.tileAt(b, atk.x, atk.y).height = 4; E.tileAt(b, foe.x, foe.y).height = 0;
  let guard = 0;
  while (!b.winner && guard++ < 20) E.strike(b, atk, foe);
  ok(b.winner === 'player' && b.tempo.player >= TEMPO.cap, 'banking 100 tempo wins by height dominance');
}

// --- abilities reshape height (engineer/glacier/demolish) ---
{
  const b = E.startBattle({ mission: MISSIONS[6], seed: 'build' });
  const eng = b.units.find(u => u.side === 'player' && u.classId === 'engineer');
  const before = E.tileAt(b, eng.x, eng.y).height;
  ok(E.useAbility(b, eng, 'rampart', { x: eng.x, y: eng.y }) && E.tileAt(b, eng.x, eng.y).height === before + 1,
    'rampart raises a tile +1 height');
}

// --- bot playability: healthy win share on Normal, campaign completable ---
{
  let wins = 0, total = 0, rounds = 0, downhill = 0;
  for (const m of MISSIONS) for (const seed of ['a', 'b', 'c', 'd', 'e']) {
    const r = E.botBattle({ mission: m, seed });
    total++; rounds += r.rounds; downhill += r.downhillHits;
    if (r.winner === 'player') wins++;
    assert(r.winner, `${m.name} seed ${seed} terminates with a winner`);
  }
  console.log(`bot Normal: ${wins}/${total} wins, avg ${(rounds / total).toFixed(1)} rounds, ${downhill} downhill hits`);
  ok(wins / total >= 0.6, `bot wins a healthy share on Normal (${wins}/${total})`);
  ok(downhill > total * 3, 'bot fights are decided on the heights, not flat trades');

  // full campaign with XP levelling, as a player would run it
  const levels = {}, xp = {}; let campaignWins = 0;
  for (const m of MISSIONS) {
    const r = E.botBattle({ mission: m, seed: 'campaign', levels });
    const rw = E.campaignRewards(m, r);
    if (r.winner === 'player') campaignWins++;
    for (const cid of m.roster) { xp[cid] = (xp[cid] || 0) + rw.xp; levels[cid] = E.levelForXp(xp[cid]); }
    console.log(`campaign ${m.id} ${m.name}: ${r.winner} in ${r.rounds} rounds (${rw.stars} stars)`);
  }
  ok(campaignWins >= 8, `bot completes the campaign (${campaignWins}/9 missions)`);

  // every mutator and commander produces a terminating, playable battle
  for (const mut of MUTATORS) {
    const r = E.botBattle({ mission: MISSIONS[3], seed: 'mut', mutator: mut });
    assert(r.winner, `mutator ${mut.name} terminates`);
  }
  ok(true, 'all 12 mutators bot-play to a result');
  for (const cmd of COMMANDERS) {
    const r = E.botBattle({ mission: MISSIONS[4], seed: 'cmd', commander: cmd });
    assert(r.winner, `commander ${cmd.name} terminates`);
  }
  ok(true, 'all 12 commanders bot-play to a result');
  for (const d of DIFFICULTIES) {
    const r = E.botBattle({ mission: MISSIONS[2], seed: 'diff', difficulty: d.id });
    assert(r.winner, `difficulty ${d.name} terminates`);
  }
  ok(true, 'all 3 difficulties bot-play to a result');
}

console.log(`\nALL TESTS PASSED (${checks} checks)`);
