// The offline city simulation: map validation, pathfinding, the player's walk,
// bot raiders and traffic. It has no DOM access, so it runs in Node tests. Bots
// play by the same card, fusion and combat rules as the player (engine.js).
import {
  BASIC,
  BOSSES,
  DECK_SIZE,
  TYPES,
  autoPick,
  bossById,
  eligible,
  fuse,
  itemByName,
  makeCard,
  newBattle,
  resolve,
  rewardItem,
  typesOf,
} from './engine.js';

export const TICK_MS = 500;
export const TILES = { ROAD: '=', WALK: '.', PARK: 'p', BUILDING: '#', WATER: '~' };
const PLACE_KINDS = ['office', 'metro', 'shop', 'tea', 'eatery', 'monument', 'park', 'tree'];

const WALKABLE = new Set([TILES.ROAD, TILES.WALK, TILES.PARK]);
const TILE_CHARS = new Set(Object.values(TILES));
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// Durations in ticks (2 ticks = 1 second).
const LOOT_RETURNS = 40;
const BOSS_RETURNS = 120;
const RETRY_AFTER_LOSS = 120;
const REMATCH_AFTER_WIN = 1440;
// Pauses that keep bots beatable: they leave most bosses and loot for the player.
const FIRST_RAID = 120; // bot 1 waits this long, bot 2 twice as long, and so on
const REST_AFTER_LOOT = 10;
const REST_AFTER_RAID = 30;

const MAX_BOTS = 6;
const MAX_LOOT = 80;
const MAX_PLACES = 80;
const BOT_CARD_LIMIT = 16;
// The city moves at half speed for a new player, and gets faster with every XP until this many.
const FULL_SPEED_XP = 100;

const tileOf = (map, x, y) => map.rows[y]?.[x];
const samePlace = (a, b) => a.x === b.x && a.y === b.y;
export const isWalkable = (map, x, y) => WALKABLE.has(tileOf(map, x, y));

// ---- Maps ------------------------------------------------------------------

// Checks a map (built in or loaded from a file) and returns a clean copy.
// Throws an Error that names the first problem in words a map author can act on.
export function parseMap(input) {
  const fail = (message) => {
    throw Error(message);
  };
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail('The map file must contain a JSON object.');
  }
  const list = (key) => {
    const value = input[key] ?? [];
    if (!Array.isArray(value)) fail(`"${key}" must be a list.`);
    return value;
  };

  const rows = list('rows');
  if (rows.length < 5 || rows.length > 40) fail('A map needs between 5 and 40 rows.');
  const w = String(rows[0] ?? '').length;
  if (w < 5 || w > 60) fail('Each row needs between 5 and 60 tiles.');
  rows.forEach((row, y) => {
    if (typeof row !== 'string' || row.length !== w) {
      fail(`Row ${y} must be text with ${w} tiles, like row 0.`);
    }
    for (const ch of row) {
      if (!TILE_CHARS.has(ch)) {
        fail(`Unknown tile "${ch}" in row ${y}. Use = road, . walkway, p park, # building, ~ water.`);
      }
    }
  });

  const map = {
    name:
      String(input.name || 'Custom city')
        .trim()
        .slice(0, 40) || 'Custom city',
    w,
    h: rows.length,
    rows: [...rows],
  };
  const inside = (p, label) => {
    if (!p || !Number.isInteger(p.x) || !Number.isInteger(p.y)) fail(`${label} needs whole numbers x and y.`);
    if (tileOf(map, p.x, p.y) === undefined) fail(`${label} is outside the map.`);
    return { x: p.x, y: p.y };
  };
  const standing = (p, label) => {
    const at = inside(p, label);
    if (!isWalkable(map, at.x, at.y)) fail(`${label} must be on a road, walkway or park.`);
    return at;
  };

  map.player = standing(input.player, 'The player start');
  const { dist } = flood(map, map.player.x, map.player.y);
  const reachable = (p, label) => {
    const at = standing(p, label);
    if (dist[at.y * w + at.x] < 0) fail(`${label} cannot be reached from the player start.`);
    return at;
  };

  map.bots = list('bots')
    .slice(0, MAX_BOTS)
    .map((p, i) => reachable(p, `Bot ${i + 1}`));
  map.loot = list('loot')
    .slice(0, MAX_LOOT)
    .map((l, i) => {
      if (!itemByName(l?.item)) fail(`Loot ${i + 1} has an unknown item "${l?.item}".`);
      return { ...reachable(l, `Loot ${i + 1} (${l.item})`), item: l.item };
    });
  map.bosses = [];
  list('bosses').forEach((b, i) => {
    const boss = bossById(b?.id);
    if (!boss) fail(`Boss ${i + 1} has an unknown id "${b?.id}".`);
    if (map.bosses.some((other) => other.id === boss.id)) fail(`${boss.name} can appear only once.`);
    const at = reachable(b, boss.name);
    const neighbour = map.bosses.find((other) => samePlace(other, at));
    if (neighbour) fail(`${boss.name} and ${bossById(neighbour.id).name} cannot share a tile.`);
    map.bosses.push({ ...at, id: boss.id });
  });
  if (!map.bosses.length) fail('Add at least one boss.');
  map.places = list('places')
    .slice(0, MAX_PLACES)
    .map((p, i) => {
      if (!PLACE_KINDS.includes(p?.kind)) fail(`Place ${i + 1} has an unknown kind "${p?.kind}".`);
      const place = { ...inside(p, `Place ${i + 1}`), kind: p.kind };
      if (p.name) place.name = String(p.name).slice(0, 24);
      return place;
    });
  return map;
}

// Writes a map as JSON with one row, item or boss per line, so it is easy to edit by hand.
export function mapToJSON(map) {
  const lines = (list) =>
    list.length ? `[\n${list.map((item) => '    ' + JSON.stringify(item)).join(',\n')}\n  ]` : '[]';
  const fields = [`"name": ${JSON.stringify(map.name)}`, `"rows": ${lines(map.rows)}`];
  fields.push(`"player": ${JSON.stringify(map.player)}`);
  for (const key of ['bots', 'loot', 'bosses', 'places']) fields.push(`"${key}": ${lines(map[key])}`);
  return `{\n  ${fields.join(',\n  ')}\n}\n`;
}

// ---- Pathfinding -----------------------------------------------------------

// Breadth-first search over walkable tiles. dist is -1 where the start cannot reach.
export function flood(map, startX, startY) {
  const dist = new Int32Array(map.w * map.h).fill(-1);
  const prev = new Int32Array(map.w * map.h).fill(-1);
  const queue = [startY * map.w + startX];
  dist[queue[0]] = 0;
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i];
    const x = at % map.w;
    const y = (at - x) / map.w;
    for (const [dx, dy] of DIRS) {
      if (!isWalkable(map, x + dx, y + dy)) continue;
      const next = (y + dy) * map.w + x + dx;
      if (dist[next] >= 0) continue;
      dist[next] = dist[at] + 1;
      prev[next] = at;
      queue.push(next);
    }
  }
  return { dist, prev };
}

// Steps from one tile to another without the start: [] if already there, null if unreachable.
export function findPath(city, from, to) {
  const { map } = city;
  if (!isWalkable(map, to.x, to.y)) return null;
  const { dist, prev } = flood(map, from.x, from.y);
  let at = to.y * map.w + to.x;
  if (dist[at] < 0) return null;
  const path = [];
  while (dist[at] > 0) {
    path.push({ x: at % map.w, y: Math.floor(at / map.w) });
    at = prev[at];
  }
  return path.reverse();
}

// ---- City state ------------------------------------------------------------

export function createCity(map, rng = Math.random) {
  // fromX/fromY hold the tile a walker is coming from, so the view can draw smooth movement.
  const walker = ({ x, y }) => ({ x, y, fromX: x, fromY: y, path: [] });
  const city = {
    map,
    rng,
    tick: 0,
    player: walker(map.player),
    loot: map.loot.map((l, i) => ({ ...l, id: 'loot-' + i, takenBy: null, returnsAt: 0 })),
    bosses: map.bosses.map((b) => ({ ...b, slainBy: null, returnsAt: 0 })),
    bots: map.bots.map((start, i) => ({
      ...walker(start),
      id: 'bot-' + (i + 1),
      name: 'Bot ' + (i + 1),
      target: null, // id of the loot or boss this bot is heading for
      raid: null, // { bossId, battle } while it fights
      cards: [...BASIC]
        .map((b) => [rng(), b])
        .sort((a, b) => a[0] - b[0])
        .slice(0, DECK_SIZE)
        .map(([, b]) => makeCard(b.name)),
      deck: [],
      wins: 0,
      fusions: 0,
      defeated: {},
      restUntil: 0,
      waitUntil: Object.fromEntries(BOSSES.map((b) => [b.id, FIRST_RAID * (i + 1)])), // next try per boss
    })),
    vehicles: [],
  };
  city.bots.forEach(upgradeDeck);
  addTraffic(city);
  return city;
}

const bossAt = (city, p) => city.bosses.find((b) => samePlace(b, p));

// Takes the loot a walker stands on, if there is any, and reports it.
function pickUp(city, walker, who) {
  const loot = city.loot.find((l) => l.takenBy === null && samePlace(l, walker));
  return loot ? [{ type: 'loot', who, item: collectLoot(city, loot.id, who) }] : [];
}

// Takes an item off the map until it returns. Gives the item name, or null if it is gone.
export function collectLoot(city, id, who) {
  const loot = city.loot.find((l) => l.id === id);
  if (!loot || loot.takenBy !== null) return null;
  loot.takenBy = who;
  loot.returnsAt = city.tick + LOOT_RETURNS;
  return loot.item;
}

// Clears a boss from the map until it returns. The first raider to win gets the credit.
export function markSlain(city, bossId, who) {
  const boss = city.bosses.find((b) => b.id === bossId);
  if (!boss || boss.slainBy !== null) return false;
  boss.slainBy = who;
  boss.returnsAt = city.tick + BOSS_RETURNS;
  return true;
}

export const secondsUntilReturn = (city, thing) =>
  Math.max(0, Math.ceil(((thing.returnsAt - city.tick) * TICK_MS) / 1000));

// The final boss opens only after every other boss has been beaten once.
export const isOpen = (boss, defeated) => !boss.final || BOSSES.every((b) => b.final || defeated[b.id]);
export const canRaid = (raider, boss) => isOpen(boss, raider.defeated) && eligible(raider.deck, boss);

// ---- One step of the world -------------------------------------------------

// How many ticks a step of the bots and the traffic lasts: 2 at the start, 1 at full speed.
export const ticksPerStep = (xp) => 2 / (1 + Math.min(1, xp / FULL_SPEED_XP));

// Moves everything except the player forward by one step and returns what happened. Loot, bosses and
// rests go by the ticks that passed, so they take the same time however fast the city moves.
export function tickCity(city, ticks = 1) {
  city.tick += ticks;
  const events = [];
  for (const mover of [...city.bots, ...city.vehicles]) {
    mover.fromX = mover.x;
    mover.fromY = mover.y;
  }
  for (const loot of city.loot) {
    if (loot.takenBy === null || city.tick < loot.returnsAt) continue;
    Object.assign(loot, { takenBy: null, returnsAt: 0 });
    events.push({ type: 'loot-return', item: loot.item });
  }
  for (const boss of city.bosses) {
    if (boss.slainBy === null || city.tick < boss.returnsAt) continue;
    Object.assign(boss, { slainBy: null, returnsAt: 0 });
    events.push({ type: 'boss-return', bossId: boss.id });
  }
  for (const bot of city.bots) stepBot(city, bot, events);
  for (const vehicle of city.vehicles) drive(city, vehicle);
  return events;
}

function moveTo(mover, { x, y }) {
  mover.x = x;
  mover.y = y;
}

// ---- The player ------------------------------------------------------------

// Ends the player's last step and starts the next one. The player walks on a clock of their own, so
// a click or a key answers at once: call this whenever a step has had its TICK_MS, or nothing moves.
// `heading` is the direction of a key that is held down, such as [1, 0]. It replaces the path.
export function stepPlayer(city, heading = null) {
  const { map, player } = city;
  const landed = !samePlace(player, { x: player.fromX, y: player.fromY });
  player.fromX = player.x;
  player.fromY = player.y;
  if (heading) {
    const next = { x: player.x + heading[0], y: player.y + heading[1] };
    player.path = isWalkable(map, next.x, next.y) ? [next] : [];
  }
  // Only the end of a walk opens something, so you can pass a boss without being pulled into a raid.
  const goesOn = player.path.length > 0;
  let events = [];
  if (landed) events = goesOn ? pickUp(city, player, 'You') : arrivals(city);
  if (goesOn) moveTo(player, player.path.shift());
  return events;
}

// Everything on the player's tile: takes the loot, and names the boss or place that can open.
export function arrivals(city) {
  const events = pickUp(city, city.player, 'You');
  const boss = bossAt(city, city.player);
  if (boss) events.push({ type: 'arrive-boss', bossId: boss.id });
  const place = city.map.places.find((p) => samePlace(p, city.player));
  if (place) events.push({ type: 'arrive-place', kind: place.kind });
  return events;
}

// ---- Bot raiders -----------------------------------------------------------

function stepBot(city, bot, events) {
  if (bot.raid) return fightOneTurn(city, bot, events);
  if (city.tick < bot.restUntil) return;

  // Someone else got there first: choose again.
  const target = [...city.loot, ...city.bosses].find((t) => t.id === bot.target);
  if (!target || (target.takenBy ?? target.slainBy ?? null) !== null) {
    bot.target = null;
    bot.path = [];
  }
  if (!bot.path.length) chooseTarget(city, bot);
  if (bot.path.length) moveTo(bot, bot.path.shift());

  const [found] = pickUp(city, bot, bot.name);
  if (found) {
    events.push(found);
    bot.cards.push(makeCard(found.item));
    upgradeDeck(bot);
    bot.restUntil = city.tick + REST_AFTER_LOOT;
    bot.target = null; // the deck has changed, so check again which bosses it may raid
  }
  const boss = bossAt(city, bot);
  if (boss && boss.id === bot.target && boss.slainBy === null) {
    bot.raid = { bossId: boss.id, battle: newBattle(bot.deck, bossById(boss.id), city.rng) };
    events.push({ type: 'raid-start', who: bot.name, bossId: boss.id });
  }
}

// Priorities: a boss it has not beaten yet, then a rematch, then the nearest loot, else wander.
function chooseTarget(city, bot) {
  const { map } = city;
  const { dist } = flood(map, bot.x, bot.y);
  const steps = (p) => dist[p.y * map.w + p.x];
  const wanted = new Set(city.bots.filter((b) => b !== bot).map((b) => b.target));
  const nearest = (list) => list.filter((t) => !wanted.has(t.id)).sort((a, b) => steps(a) - steps(b))[0];

  const bosses = city.bosses.filter(
    (b) => b.slainBy === null && city.tick >= bot.waitUntil[b.id] && canRaid(bot, bossById(b.id)),
  );
  const target =
    nearest(bosses.filter((b) => !bot.defeated[b.id])) ||
    nearest(bosses) ||
    nearest(city.loot.filter((l) => l.takenBy === null));
  if (target) {
    bot.target = target.id;
    bot.path = findPath(city, bot, target);
    return;
  }
  const open = DIRS.map(([dx, dy]) => ({ x: bot.x + dx, y: bot.y + dy })).filter((p) =>
    isWalkable(map, p.x, p.y),
  );
  bot.path = open.length ? [open[Math.floor(city.rng() * open.length)]] : [];
}

// A bot raid plays out one combat turn per step, so you can watch it on the map.
function fightOneTurn(city, bot, events) {
  const { bossId, battle } = bot.raid;
  const boss = city.bosses.find((b) => b.id === bossId);
  const beatenToIt = boss.slainBy !== null;
  if (!beatenToIt) resolve(battle, autoPick(battle), city.rng);
  if (!beatenToIt && !battle.result) return;

  const won = battle.result === 'win' && markSlain(city, bossId, bot.name);
  const spread = 0.6 + 0.8 * city.rng(); // keeps bots from raiding in synchronized waves
  bot.waitUntil[bossId] = city.tick + Math.round((won ? REMATCH_AFTER_WIN : RETRY_AFTER_LOSS) * spread);
  if (won) {
    bot.wins++;
    if (!bot.defeated[bossId]) {
      // The same first-win reward a player picks: one card at the boss's reward level.
      const types = Object.keys(TYPES);
      const type = types[Math.floor(city.rng() * types.length)];
      bot.cards.push(makeCard(rewardItem(type), bossById(bossId).reward));
      upgradeDeck(bot);
    }
    bot.defeated[bossId] = true;
  }
  bot.raid = null;
  bot.target = null;
  bot.restUntil = city.tick + REST_AFTER_RAID;
  events.push({ type: 'raid', who: bot.name, bossId, won, late: beatenToIt });
}

// Fuses a spare pair (same kind first, lowest level first) and fields the strongest eight cards.
function upgradeDeck(bot) {
  if (bot.cards.length > 9) {
    const kinds = (card) => typesOf([card]).join();
    const pairs = [];
    bot.cards.forEach((a, i) =>
      bot.cards.slice(i + 1).forEach((b) => {
        if (a.level === b.level && a.level < 3) pairs.push([a, b, kinds(a) === kinds(b) ? 0 : 1]);
      }),
    );
    pairs.sort((p, q) => p[2] - q[2] || p[0].level - q[0].level);
    if (pairs.length) {
      const [a, b] = pairs[0];
      const fused = fuse(a, b, typesOf([a, b]).slice(0, 2));
      bot.cards = bot.cards.filter((card) => card !== a && card !== b).concat(fused);
      bot.fusions++;
    }
  }
  bot.cards = bot.cards.sort((a, b) => b.level - a.level).slice(0, BOT_CARD_LIMIT);
  bot.deck = bot.cards.slice(0, DECK_SIZE);
}

// ---- Traffic (scenery only: it never blocks or hurts anyone) ----------------

function addTraffic(city) {
  const { map, rng } = city;
  const roads = [];
  map.rows.forEach((row, y) =>
    [...row].forEach((tile, x) => {
      if (tile === TILES.ROAD) roads.push({ x, y });
    }),
  );
  const count = Math.min(5, Math.floor(roads.length / 20));
  for (let i = 0; i < count; i++) {
    const { x, y } = roads[Math.floor(rng() * roads.length)];
    city.vehicles.push({ kind: i % 3 === 1 ? 'bus' : 'auto', x, y, fromX: x, fromY: y, heading: DIRS[0] });
  }
}

function drive(city, vehicle) {
  const [hx, hy] = vehicle.heading;
  const open = DIRS.filter(([dx, dy]) => tileOf(city.map, vehicle.x + dx, vehicle.y + dy) === TILES.ROAD);
  if (!open.length) return;
  // Keep going straight most of the time, and turn back only at a dead end.
  const onward = open.filter(([dx, dy]) => dx !== -hx || dy !== -hy);
  const straight = onward.find(([dx, dy]) => dx === hx && dy === hy);
  const choices = onward.length ? onward : open;
  vehicle.heading =
    straight && city.rng() < 0.7 ? straight : choices[Math.floor(city.rng() * choices.length)];
  moveTo(vehicle, { x: vehicle.x + vehicle.heading[0], y: vehicle.y + vehicle.heading[1] });
}
