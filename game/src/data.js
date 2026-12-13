// HIGHFALL data tables. Governing rule: every tile has a HEIGHT (0-4).
// Strike downhill: +2 damage and +8% crit per step above your target.
// Strike uphill: -2 damage and -10% hit per step below it. High ground is
// also harder to climb (uphill moves cost extra), so the whole game is the
// fight for the ridge line. All names/art/text are original.

// Terrain: glyph in map strings -> height, move cost, cover (defence), name.
// Height also comes from '^' ridge overlays in maps (see engine parseMap).
export const TERRAIN = {
  '.': { name: 'Meadow',    height: 1, cost: 1, cover: 0, color: '#7fa653', dark: '#678a42' },
  ',': { name: 'Lowland',   height: 0, cost: 1, cover: 0, color: '#a8b06a', dark: '#8d9455' },
  'f': { name: 'Pinewood',  height: 1, cost: 2, cover: 2, color: '#4d7a45', dark: '#3c6237' },
  'F': { name: 'Highwood',  height: 2, cost: 2, cover: 2, color: '#3f6b4a', dark: '#31553a' },
  'h': { name: 'Hill',      height: 2, cost: 2, cover: 1, color: '#b09a5e', dark: '#937f4b' },
  'H': { name: 'Crag',      height: 3, cost: 3, cover: 1, color: '#9a8a72', dark: '#7d6f5a' },
  'M': { name: 'Summit',    height: 4, cost: 3, cover: 0, color: '#cfd4d8', dark: '#a9b2ba' },
  'w': { name: 'Ford',      height: 0, cost: 2, cover: 0, color: '#5e93b8', dark: '#4a7a9e' },
  'r': { name: 'Ruins',     height: 1, cost: 2, cover: 3, color: '#a89a86', dark: '#8b7f6d' },
  's': { name: 'Scree',     height: 2, cost: 3, cover: 0, color: '#b5a58c', dark: '#99876e' },
  '#': { name: 'Cliff',     height: 4, cost: 99, cover: 0, color: '#6e6257', dark: '#574d43' },
};

// 20 unit classes. ai = enemy behaviour archetype; role for the codex.
export const CLASSES = [
  { id:'warden',   name:'Warden',    glyph:'W', hp:34, atk:11, def:5, move:4, range:[1,1], speed:5, ai:'guardian', role:'Shield line',   color:'#e8c15a', abilities:['shieldwall','rally'],        desc:'Holds the ridge. Adjacent allies take -2 damage.' },
  { id:'lancer',   name:'Lancer',    glyph:'L', hp:28, atk:13, def:3, move:6, range:[1,1], speed:8, ai:'rusher',   role:'Shock cavalry', color:'#e07a4f', abilities:['charge','skewer'],           desc:'+4 damage when it moves 3+ tiles before striking.' },
  { id:'archer',   name:'Archer',    glyph:'A', hp:22, atk:11, def:2, move:4, range:[2,3], speed:7, ai:'sniper',   role:'Longbow',       color:'#8fd14f', abilities:['volley','pinshot'],          desc:'Range 2-3; height extends range by +1 per 2 steps up.' },
  { id:'skirmish', name:'Skirmisher',glyph:'S', hp:24, atk:10, def:3, move:6, range:[1,2], speed:9, ai:'flanker',  role:'Knife & sling', color:'#4fd1c5', abilities:['backstab','smokebomb'],      desc:'Ignores uphill move cost; flanks for +3.' },
  { id:'pyro',     name:'Pyromancer',glyph:'P', hp:20, atk:13, def:1, move:4, range:[1,2], speed:6, ai:'artillery',role:'Fire mage',     color:'#f2604c', abilities:['fireball','ignite'],         desc:'Splashes fire to neighbours; burns for 2 turns.' },
  { id:'frost',    name:'Frostcaller',glyph:'F',hp:21, atk:10, def:2, move:4, range:[1,2], speed:6, ai:'artillery',role:'Ice mage',      color:'#7cc7ff', abilities:['frostbolt','glacier'],       desc:'Chills: -2 move next turn. Glacier raises a tile.' },
  { id:'medic',    name:'Field Medic',glyph:'+',hp:23, atk:7,  def:2, move:5, range:[1,2], speed:7, ai:'healer',   role:'Healer',        color:'#f2f2f2', abilities:['mend','cleanse'],            desc:'Heals 12; height adds +2 healing per step up.' },
  { id:'bard',     name:'War Bard',  glyph:'B', hp:24, atk:8,  def:2, move:5, range:[1,2], speed:8, ai:'healer',   role:'Inspiration',   color:'#c792ea', abilities:['anthem','dirge'],            desc:'Anthem: allies in 2 tiles +2 atk for a turn.' },
  { id:'engineer', name:'Engineer',  glyph:'E', hp:26, atk:9,  def:3, move:4, range:[1,2], speed:5, ai:'guardian', role:'Earthworks',    color:'#d8a24a', abilities:['rampart','demolish'],        desc:'Rampart raises a tile +1 height: build your own hill.' },
  { id:'ranger',   name:'Ranger',    glyph:'R', hp:25, atk:12, def:2, move:5, range:[2,4], speed:7, ai:'sniper',   role:'Marksman',      color:'#a3d97e', abilities:['deadeye','trap'],            desc:'Range 2-4; deadeye never misses downhill.' },
  { id:'berserk',  name:'Berserker', glyph:'Z', hp:38, atk:14, def:1, move:5, range:[1,1], speed:6, ai:'rusher',   role:'Frenzy',        color:'#ff5c7a', abilities:['frenzy','leap'],             desc:'+1 atk per 8 HP missing; leap climbs any height.' },
  { id:'oracle',   name:'Oracle',    glyph:'O', hp:20, atk:11, def:2, move:4, range:[1,3], speed:6, ai:'artillery',role:'Storm seer',    color:'#ffd166', abilities:['lightning','foresight'],     desc:'Lightning ignores cover; foresight grants overwatch.' },
  { id:'golem',    name:'Stone Golem',glyph:'G',hp:48, atk:12, def:7, move:3, range:[1,1], speed:3, ai:'guardian', role:'Living crag',   color:'#b8b0a4', abilities:['quake','rooted'],            desc:'Counts as +1 height wherever it stands.' },
  { id:'duelist',  name:'Duelist',   glyph:'D', hp:27, atk:12, def:4, move:5, range:[1,1], speed:10,ai:'flanker',  role:'Fencer',        color:'#6ee7ff', abilities:['riposte','lunge'],           desc:'Counterattacks when struck from below.' },
  { id:'stormrider',name:'Stormrider',glyph:'T', hp:26, atk:12, def:3, move:7, range:[1,1], speed:9, ai:'rusher',   role:'Sky cavalry',   color:'#9db4ff', abilities:['divebomb','tailwind'],       desc:'Divebomb: falling 2+ heights into a strike adds +6.' },
  { id:'alchemist',name:'Alchemist', glyph:'X', hp:22, atk:10, def:2, move:4, range:[1,2], speed:6, ai:'artillery',role:'Bombardier',    color:'#b6f09c', abilities:['acidflask','transfuse'],     desc:'Acid melts cover and height advantage for a turn.' },
  { id:'sentinel', name:'Sentinel',  glyph:'N', hp:32, atk:10, def:6, move:3, range:[1,2], speed:4, ai:'guardian', role:'Pikewall',      color:'#e5d8b0', abilities:['brace','impale'],            desc:'Brace: foes charging downhill into her lose the bonus.' },
  { id:'hexer',    name:'Hexer',     glyph:'K', hp:21, atk:11, def:2, move:5, range:[1,3], speed:7, ai:'flanker',  role:'Curseweaver',   color:'#ff9de2', abilities:['hex','siphon'],              desc:'Hex steals the target height bonus for herself.' },
  { id:'beastmaster',name:'Beastmaster',glyph:'V',hp:25, atk:11, def:3, move:5, range:[1,2], speed:8, ai:'flanker', role:'Houndcaller',   color:'#ffb37c', abilities:['sicem','packbond'],          desc:'Hound strikes from the opposite side: always flanks.' },
  { id:'chronist', name:'Chronist',  glyph:'C', hp:20, atk:10, def:2, move:4, range:[1,2], speed:6, ai:'healer',   role:'Tempo keeper',  color:'#c0fff4', abilities:['borrowtime','rewind'],       desc:'Borrows tempo from the clock to act again.' },
];

// 36 abilities (each of 20 classes owns two, minus overlaps in the table).
export const ABILITIES = [
  { id:'shieldwall', name:'Shieldwall',  cd:2, kind:'self',   text:'+4 defence until your next turn; allies beside you +2.' },
  { id:'rally',      name:'Rally',       cd:3, kind:'ally',   text:'An ally within 2 regains its action.' },
  { id:'charge',     name:'Charge',      cd:0, kind:'passive',text:'Moving 3+ tiles before a strike adds +4 damage.' },
  { id:'skewer',     name:'Skewer',      cd:2, kind:'attack', text:'Strike through: the foe behind your target takes half.' },
  { id:'volley',     name:'Volley',      cd:3, kind:'attack', text:'Rain arrows on a 3x3 area for 60% damage.' },
  { id:'pinshot',    name:'Pinshot',     cd:2, kind:'attack', text:'Shot that pins: target cannot move next turn.' },
  { id:'backstab',   name:'Backstab',    cd:0, kind:'passive',text:'Flanking (ally opposite) adds +3 damage.' },
  { id:'smokebomb',  name:'Smokebomb',   cd:3, kind:'self',   text:'Vanish: +40% dodge until your next turn.' },
  { id:'fireball',   name:'Fireball',    cd:2, kind:'attack', text:'Splash 50% to neighbours; ignites the target.' },
  { id:'ignite',     name:'Ignite',      cd:0, kind:'passive',text:'Hits set Burning: 3 damage at turn start, 2 turns.' },
  { id:'frostbolt',  name:'Frostbolt',   cd:0, kind:'passive',text:'Hits Chill: -2 move next turn.' },
  { id:'glacier',    name:'Glacier',     cd:3, kind:'tile',   text:'Raise a tile within 2 by +1 height (max 4).' },
  { id:'mend',       name:'Mend',        cd:0, kind:'ally',   text:'Heal an ally 12 (+2 per height step above them).' },
  { id:'cleanse',    name:'Cleanse',     cd:2, kind:'ally',   text:'Remove all status from an ally and heal 5.' },
  { id:'anthem',     name:'Anthem',      cd:3, kind:'self',   text:'Allies within 2 gain +2 atk this turn.' },
  { id:'dirge',      name:'Dirge',       cd:3, kind:'self',   text:'Foes within 2 lose 2 atk this turn.' },
  { id:'rampart',    name:'Rampart',     cd:2, kind:'tile',   text:'Raise your tile or an adjacent one +1 height.' },
  { id:'demolish',   name:'Demolish',    cd:3, kind:'tile',   text:'Lower a tile within 2 by 1 height; unit on it takes 4.' },
  { id:'deadeye',    name:'Deadeye',     cd:3, kind:'attack', text:'A shot that cannot miss and crits downhill.' },
  { id:'trap',       name:'Snare Trap',  cd:2, kind:'tile',   text:'Trap a tile: first foe to enter takes 6 and stops.' },
  { id:'frenzy',     name:'Frenzy',      cd:0, kind:'passive',text:'+1 atk per 8 HP missing.' },
  { id:'leap',       name:'Leap',        cd:2, kind:'self',   text:'Jump up to 3 tiles, ignoring height and cliffs.' },
  { id:'lightning',  name:'Lightning',   cd:2, kind:'attack', text:'Strike ignoring cover; +2 per height step above.' },
  { id:'foresight',  name:'Foresight',   cd:2, kind:'self',   text:'Overwatch: shoot the first foe that moves in range.' },
  { id:'divebomb',   name:'Divebomb',    cd:0, kind:'passive',text:'Striking from 2+ heights above adds +6 damage.' },
  { id:'tailwind',   name:'Tailwind',    cd:3, kind:'self',   text:'+3 move this turn; downhill moves are free.' },
  { id:'acidflask',  name:'Acid Flask',  cd:2, kind:'attack', text:'Hit that melts cover: target cover 0 for a turn.' },
  { id:'transfuse',  name:'Transfuse',   cd:3, kind:'ally',   text:'Give an ally 8 HP from your own pool (min 1 left).' },
  { id:'brace',      name:'Brace',       cd:0, kind:'passive',text:'Downhill bonuses against you are halved.' },
  { id:'impale',     name:'Impale',      cd:2, kind:'attack', text:'Strike that pins and pushes the foe 1 tile downhill.' },
  { id:'hex',        name:'Hex',         cd:3, kind:'attack', text:'Steal height: foe counts 2 lower, you 1 higher, a turn.' },
  { id:'siphon',     name:'Siphon',      cd:2, kind:'attack', text:'Drain 6 HP from a foe within 2.' },
  { id:'sicem',      name:"Sic 'em",     cd:2, kind:'attack', text:'Hound attack that always counts as flanking (+3).' },
  { id:'packbond',   name:'Pack Bond',   cd:0, kind:'passive',text:'+1 atk per adjacent ally (max +3).' },
  { id:'borrowtime', name:'Borrow Time', cd:3, kind:'self',   text:'Spend 20 tempo: act again this turn.' },
  { id:'rewind',     name:'Rewind',      cd:4, kind:'ally',   text:'Undo an ally damage taken this round (heal up to 10).' },
  { id:'riposte',    name:'Riposte',     cd:0, kind:'passive',text:'Counterattack foes who strike you from below.' },
  { id:'lunge',      name:'Lunge',       cd:2, kind:'attack', text:'Strike at range 2, stepping into the foe tile if it falls.' },
  { id:'quake',      name:'Quake',       cd:3, kind:'self',   text:'Shake the ground: adjacent foes take 5 and are pinned.' },
  { id:'rooted',     name:'Rooted',      cd:0, kind:'passive',text:'Counts as +1 height; cannot be pushed or pinned.' },
];

// TEMPO — the double-duty resource. Striking downhill, flanking and kills
// earn tempo; tempo is BOTH your action economy (spend 30 for an extra
// action, Chronist abilities burn it) AND the victory clock: the first
// side to bank 100 tempo wins by height dominance, rout or no rout. Every
// downhill blow therefore spends the enemy's remaining time.
export const TEMPO = { cap: 100, downhillHit: 6, perHeightStep: 3, flankHit: 4, kill: 12, extraActionCost: 30, borrowCost: 20 };

// 12 battlefield mutators: 9 campaign maps x 12 mutators = 108 distinct
// battlefields (skirmish mode rolls one; campaign finales stack two).
export const MUTATORS = [
  { id:'clear',    name:'Clear Skies',   text:'No change. The ridge as surveyed.' },
  { id:'rain',     name:'Driving Rain',  text:'Ranged hit -10%; fire cannot ignite.' },
  { id:'fog',      name:'Valley Fog',    text:'Range capped at 3; low tiles hide (+dodge).' },
  { id:'quake',    name:'Aftershock',    text:'Every 3rd round a random tile drops 1 height.' },
  { id:'flood',    name:'Flash Flood',   text:'Height-0 tiles cost 3 and chill entrants.' },
  { id:'emberwind',name:'Ember Wind',    text:'Burning deals +2; downhill hits +2 tempo.' },
  { id:'frostbite',name:'Frostbite',     text:'Summit tiles chill; chilled lasts 2 turns.' },
  { id:'goldrush', name:'Gold Rush',     text:'Ruins grant +10 tempo when first occupied.' },
  { id:'bloodmoon',name:'Blood Moon',    text:'Crits +15% for everyone; kills +6 tempo.' },
  { id:'thin_air', name:'Thin Air',      text:'Height 3+ tiles: -1 move, +2 damage dealt.' },
  { id:'landslide',name:'Landslide',     text:'Scree and crags may slide units downhill.' },
  { id:'eclipse',  name:'Eclipse',       text:'Height damage doubled; tempo gains +50%.' },
];

// 12 enemy commanders: each leads a mission/skirmish force with a trait
// the engine applies (stat/AI/tempo modifiers), shown before battle.
export const COMMANDERS = [
  { id:'c01', name:'Captain Vess',      trait:'Highwood Doctrine', text:'Her archers +1 range on height 2+.',        mods:{ archerRange:1 } },
  { id:'c02', name:'Brother Anselm',    trait:'Ford Wall',         text:'His wardens +3 def on low ground.',         mods:{ wardenDef:3 } },
  { id:'c03', name:'The Scree Witch',   trait:'Loose Stones',      text:'Her units ignore scree move cost.',         mods:{ ignoreScree:true } },
  { id:'c04', name:'General Odo',       trait:'Drillmaster',       text:'His force +1 move on round 1.',             mods:{ firstMove:1 } },
  { id:'c05', name:'Sister Pyre',       trait:'Ember Court',       text:'Her hits ignite; burning +1 damage.',       mods:{ ignite:true } },
  { id:'c06', name:'Lord Cragmoor',     trait:'Living Mountain',   text:'His golems count +2 height.',               mods:{ golemHeight:2 } },
  { id:'c07', name:'The Dirge Singer',  trait:'Mourning Banner',   text:'Your tempo gains -25% while she lives.',    mods:{ tempoTax:0.25 } },
  { id:'c08', name:'Captain Lisk',      trait:'Knife Weather',     text:'Her flankers +2 flank damage.',             mods:{ flankBonus:2 } },
  { id:'c09', name:'Old Man Summit',    trait:'Thin-Air Lungs',    text:'His force takes no thin-air penalty.',      mods:{ thinAirImmune:true } },
  { id:'c10', name:'The Chronist Exile',trait:'Stolen Minutes',    text:'He starts with 30 tempo banked.',           mods:{ startTempo:30 } },
  { id:'c11', name:'Mother Rampart',    trait:'Earthworks',        text:'Her engineers raise tiles free (cd 0).',    mods:{ rampartFree:true } },
  { id:'c12', name:'The Summit Tyrant', trait:'HIGHFALL',          text:'Strikes downhill for double tempo; +2 atk on height 3+.', mods:{ tyrant:true } },
];

// 12 items (consumables/charms carried into battle, 2 slots per unit).
export const ITEMS = [
  { id:'tonic',    name:'Summit Tonic',  text:'Heal 14.' },
  { id:'elixir',   name:'Elixir',        text:'Heal 8 and cleanse.' },
  { id:'bomb',     name:'Powder Bomb',   text:'6 damage in a 3x3, ignores height.' },
  { id:'rope',     name:'Climbing Rope', text:'This turn uphill costs nothing.' },
  { id:'boots',    name:'Goat Boots',    text:'+2 move this battle.' },
  { id:'lens',     name:'Height Lens',   text:'+1 range this battle.' },
  { id:'aegis',    name:'Aegis Charm',   text:'First hit taken is halved.' },
  { id:'ember',    name:'Ember Charm',   text:'Your hits ignite.' },
  { id:'frostch',  name:'Frost Charm',   text:'Your hits chill.' },
  { id:'banner',   name:'War Banner',    text:'Allies within 2: +1 atk.' },
  { id:'rations',  name:'Trail Rations', text:'+6 max HP this battle.' },
  { id:'spyglass', name:'Spyglass',      text:'+15% hit chance.' },
];

// 8 status effects.
export const STATUSES = [
  { id:'burning', name:'Burning',  text:'3 damage at the start of its turn (2 turns).' },
  { id:'chilled', name:'Chilled',  text:'-2 move for one turn.' },
  { id:'pinned',  name:'Pinned',   text:'Cannot move for one turn.' },
  { id:'inspired',name:'Inspired', text:'+2 atk for one turn.' },
  { id:'dirged',  name:'Dirged',   text:'-2 atk for one turn.' },
  { id:'guarded', name:'Guarded',  text:'+4 defence until next turn.' },
  { id:'smoked',  name:'Smoked',   text:'+40% dodge until next turn.' },
  { id:'watching',name:'Overwatch',text:'Shoots the first foe moving in range.' },
];

export const DIFFICULTIES = [
  { id:'story',  name:'Story',  enemyHp:0.78, enemyAtk:-1, label:'A gentle climb — learn the heights.' },
  { id:'normal', name:'Normal', enemyHp:0.9,  enemyAtk:0,  label:'The intended ridge fight.' },
  { id:'storm',  name:'Storm',  enemyHp:1.08, enemyAtk:1,  label:'More foes, meaner heights. For veterans.' },
];

// 9-mission campaign. Maps are glyph rows (see TERRAIN). Player deploys on
// 'P' tiles (meadow), foes on their class glyphs listed in `foes` order as
// they appear scanning the map. Objective text + par turns for stars.
export const MISSIONS = [
  { id:'m1', name:'First Ridge', par:6, objective:'Rout the raiders holding the low ridge.',
    intro:'Raiders took the toll ridge. Take the high ground back — every step above a foe is +2 damage.',
    roster:['warden','archer','skirmish','medic'],
    map:[
      ',,,hh,,',
      ',.fhhf.',
      'P..hh..',
      'P.f,,f.',
      'P..,,..',
      ',,w..,,',
    ],
    foes:[['lancer',4,1],['skirmish',5,2],['archer',5,0],['warden',4,3]] },
  { id:'m2', name:'Pinewood Ambush', par:7, objective:'Clear the highwood before the convoy arrives.',
    intro:'Archers nest in the highwood (height 2, cover 2). Smoke, flank, or climb — do not trade uphill shots.',
    roster:['warden','archer','skirmish','medic','lancer'],
    map:[
      '.FF..FF.',
      '.FFhhFF.',
      'P..hh..f',
      'P.f..f..',
      'P...rr..',
      ',,w..w,,',
    ],
    foes:[['archer',2,0],['archer',6,1],['skirmish',4,2],['lancer',5,4],['warden',3,4]] },
  { id:'m3', name:'The Ford', par:7, objective:'Cross the ford and break the far bank line.',
    intro:'The ford is height 0 — a killing bowl. Cross fast, or rain arrows from your bank first.',
    roster:['warden','archer','skirmish','medic','lancer','pyro'],
    map:[
      '..hwww h..'.replace(' ',''),
      '.f.www.f.',
      'P..www..r',
      'P..www..h',
      'P.f.www..',
      ',,..www,,',
    ],
    foes:[['warden',7,2],['archer',8,1],['lancer',6,3],['pyro',8,4],['skirmish',7,5]] },
  { id:'m4', name:'Ruins of Vess', par:8, objective:'Hold the ruins (cover 3) and rout the cult.',
    intro:'Ruins give cover 3 but sit low. The cult oracle on the crag ignores cover — climb or rush her.',
    roster:['warden','archer','skirmish','medic','lancer','pyro','engineer'],
    map:[
      '..H....H.',
      '.r.rr.r..',
      'P..rr...f',
      'P.f....H.',
      'P..rr..f.',
      ',,....,,,',
    ],
    foes:[['oracle',7,0],['pyro',4,1],['warden',4,2],['duelist',6,3],['archer',8,4],['medic',5,5]] },
  { id:'m5', name:'Scree Slope', par:8, objective:'Fight up the scree to the summit shrine.',
    intro:'Scree costs 3 to climb. Engineers and glaciers can build you a stair — or leap it.',
    roster:['warden','archer','skirmish','medic','lancer','pyro','engineer','frost'],
    map:[
      '....M....',
      '..ssHss..',
      '.sh...hs.',
      'P..f.f...',
      'P....f...',
      'P,,....,,',
    ],
    foes:[['ranger',4,0],['archer',3,1],['archer',5,1],['warden',4,2],['berserk',6,3],['medic',5,2]] },
  { id:'m6', name:'Twin Crags', par:9, objective:'Take both crags; neither may stay in enemy hands.',
    intro:'Two crags, one valley. Split your force or mass on one height and roll downhill into the other.',
    roster:['warden','archer','skirmish','medic','lancer','pyro','engineer','frost','bard'],
    map:[
      '.HH....HH',
      '.HH.f.HH.',
      '...f.f...',
      'P..,w,...',
      'P..f.f...',
      'P........',
    ],
    foes:[['ranger',1,0],['ranger',7,0],['warden',2,1],['warden',6,1],['lancer',4,3],['pyro',4,2],['medic',4,4]] },
  { id:'m7', name:'The Golem Stair', par:9, objective:'Bring down the stone golems guarding the stair.',
    intro:'Golems count as +1 height wherever they stand. Demolish the ground under them, or out-height them.',
    roster:['warden','archer','skirmish','medic','lancer','pyro','engineer','frost','bard','ranger'],
    map:[
      '...HHH...',
      '..H...H..',
      '.s.rr..s.',
      'P..f.f...',
      'P........',
      'P,,....,,',
    ],
    foes:[['golem',4,0],['golem',3,1],['oracle',5,1],['archer',2,2],['archer',6,2],['engineer',4,3],['medic',5,3]] },
  { id:'m8', name:'Storm Banner', par:10, objective:'Break the banner guard on the summit plateau.',
    intro:'The banner guard fights inspired (+2 atk near their bard). Kill the bard or dirge the line.',
    roster:['warden','archer','skirmish','medic','lancer','pyro','engineer','frost','bard','ranger','duelist'],
    map:[
      '..MMMMM..',
      '.HH...HH.',
      '.h.rrr.h.',
      'P..f.f...',
      'P........',
      'P,,....,,',
    ],
    foes:[['warden',3,0],['warden',5,0],['bard',4,1],['ranger',2,1],['ranger',6,1],['duelist',4,2],['pyro',3,2],['medic',5,2]] },
  { id:'m9', name:'HIGHFALL', par:11, objective:'Defeat the Summit Tyrant and end the ridge war.',
    intro:'The Tyrant holds the summit (height 4) with a full court. Build, climb, flank — then strike downhill.',
    roster:['warden','archer','skirmish','medic','lancer','pyro','engineer','frost','bard','ranger','duelist','berserk'],
    map:[
      '....M....',
      '..HHMHH..',
      '.H.rrr.H.',
      'P..f.f...',
      'P...w....',
      'P,,....,,',
    ],
    foes:[['berserk',4,0],['oracle',3,1],['ranger',5,1],['golem',4,2],['duelist',2,2],['pyro',6,2],['bard',4,1],['medic',5,2]] },
];

export const CLASS_BY_ID = Object.fromEntries(CLASSES.map(c => [c.id, c]));
export const ABILITY_BY_ID = Object.fromEntries(ABILITIES.map(a => [a.id, a]));
export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map(m => [m.id, m]));
