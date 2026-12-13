# makefun-tactics-2343

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Frrostless/makefun-tactics-2343/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Frrostless/makefun-tactics-2343/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# HIGHFALL — every tile has a height

A complete turn-based tactics game for desktop Chrome. **Every tile is
height 0–4. Striking downhill adds +2 damage, +8% crit and +tempo per
height step; striking uphill subtracts 2 damage and 10% hit per step.**
Climbing costs extra move, so every battle is the fight for the ridge line.

**Tempo does double duty.** Downhill hits, flanks and kills earn it. Spend
30 tempo for an extra action — or bank 100 and win by height dominance,
rout or no rout. Every downhill blow is both damage now and the enemy's
remaining time running out.

## What's on the ridge

- **20 unit classes** — Warden, Lancer, Archer, Skirmisher, Pyromancer,
  Frostcaller, Field Medic, War Bard, Engineer, Ranger, Berserker, Oracle,
  Stone Golem, Duelist, Stormrider, Alchemist, Sentinel, Hexer,
  Beastmaster, Chronist — each bending the height rule its own way
  (engineers raise tiles, golems count as +1 height, stormriders divebomb).
- **9-mission campaign** (First Ridge → HIGHFALL) with stars vs par, XP
  levelling, gold and unlocks saved in localStorage; **108 battlefields**
  in skirmish (9 maps × 12 mutators: driving rain, valley fog, aftershock,
  flash flood, ember wind, frostbite, gold rush, blood moon, thin air,
  landslide, eclipse…).
- **12 enemy commanders** with real engine traits (archers +1 range on
  highwood, tempo tax, a Tyrant who strikes downhill for double tempo).
- **40 abilities + 12 items**, 8 status effects, 11 terrain types,
  3 difficulties, 6 enemy AI behaviours (rusher, sniper, guardian, healer,
  flanker, artillery).
- Exact **combat forecast** before you commit, move/attack highlights,
  undo, tempo surge, auto-play phase, keyboard + mouse, synthesized
  WebAudio (downhill hits literally sound higher). No assets, no network.

## Playability evidence (not just scale)

`node test/engine.test.mjs` — 138 checks: every counted table asserted,
the height rule verified both ways, tempo's double duty (spend = extra
action, bank 100 = win), and bot playthroughs with the same AI brain on
both sides: **bot wins 30/45 Normal battles** across all 9 missions × 5
seeds (avg 6.2 rounds, 587 downhill hits), **completes the campaign 8/9**
with XP levelling, and every mutator, commander and difficulty bot-plays
to a result.

## How to play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). Click a blue unit, move on blue tiles, hover a
red-ringed foe for the forecast, click to strike. Abilities and items are
in the side panel; **End turn** (or <kbd>E</kbd>) hands over to the enemy.
Arrows + <kbd>Enter</kbd> play by keyboard, <kbd>U</kbd> undoes a move,
<kbd>M</kbd> mutes.

## Build / hand-in

- `main.ts` (Node 22, standard library only) copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with
  the vendored `vendor/makefun-game.ts`. Local check:
  `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
- Source by job: `game/src/data.js` (classes/abilities/items/maps/
  mutators/commanders), `game/src/engine.js` (deterministic rules + AI +
  bot), `game/src/ui.js` (canvas, input, screenshot staging),
  `game/src/audio.js`.
- Screenshots in `screenshots/` are real renders staged through the
  game's own rules (`?shot=title|battle|codex|victory&seed=highfall`).

MIT licensed. All names, text and art are original.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zdvp762r&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
