import test from 'node:test';
import assert from 'node:assert/strict';
import { BANGALORE_BLOCK } from '../src/game/maps.js';
import { BOSSES, bossById, makeCard } from '../src/game/engine.js';
import * as City from '../src/game/city.js';

const { parseMap, createCity, findPath, tickCity, stepPlayer, markSlain, canRaid } = City;
const FOUR = ['paper', 'signal', 'roast', 'mosquito'];

// A seeded generator (mulberry32) makes every run identical.
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const newCity = (seed = 1) => createCity(parseMap(BANGALORE_BLOCK), seeded(seed));
const repeat = (times, action) => Array.from({ length: times }, action).flat();
const run = (city, ticks) => repeat(ticks, () => tickCity(city));
// Walks the player to a target and returns everything that happened on the way.
const walk = (city, target) => {
  city.player.path = findPath(city, city.player, target);
  return repeat(city.player.path.length + 1, () => stepPlayer(city));
};
const noBots = () => createCity(parseMap({ ...BANGALORE_BLOCK, bots: [] }), seeded(1));

test('the built-in map is valid and holds all five bosses', () => {
  const map = parseMap(BANGALORE_BLOCK);
  assert.deepEqual([map.w, map.h], [24, 16]);
  assert.deepEqual(map.bosses.map((b) => b.id).sort(), BOSSES.map((b) => b.id).sort());
  assert.equal(map.bots.length, 3);
});

test('a broken map is refused with the reason', () => {
  const base = BANGALORE_BLOCK;
  const refuses = (change, reason) => assert.throws(() => parseMap({ ...base, ...change }), reason);
  assert.throws(() => parseMap(null), /JSON object/);
  refuses({ rows: ['===', '==='] }, /between 5 and 40 rows/);
  refuses({ rows: [...base.rows.slice(1), '==='] }, /with 24 tiles/);
  refuses({ rows: ['X' + base.rows[0].slice(1), ...base.rows.slice(1)] }, /Unknown tile "X" in row 0/);
  refuses({ player: { x: 0, y: 0 } }, /player start must be on a road/);
  refuses({ bots: 'three' }, /"bots" must be a list/);
  refuses({ loot: [{ x: 4, y: 3, item: 'Laser sword' }] }, /unknown item "Laser sword"/);
  refuses({ bosses: [{ id: 'dragon', x: 4, y: 3 }] }, /unknown id "dragon"/);
  refuses(
    {
      bosses: [
        { id: 'paper', x: 4, y: 3 },
        { id: 'paper', x: 5, y: 3 },
      ],
    },
    /only once/,
  );
  refuses(
    {
      bosses: [
        { id: 'paper', x: 4, y: 3 },
        { id: 'signal', x: 4, y: 3 },
      ],
    },
    /The Auto That Said No and Paper Jam cannot share a tile/,
  );
  refuses({ bosses: [] }, /at least one boss/);
  refuses({ places: [{ kind: 'castle', x: 1, y: 1 }] }, /unknown kind "castle"/);
});

test('loot, bosses and bots that nobody can reach are refused', () => {
  const rows = ['=====', '=====', '#####', '=====', '====='];
  const map = { rows, player: { x: 0, y: 0 }, bosses: [{ id: 'paper', x: 4, y: 0 }] };
  assert.equal(parseMap(map).bosses.length, 1);
  assert.throws(() => parseMap({ ...map, loot: [{ x: 0, y: 4, item: 'Mug' }] }), /cannot be reached/);
});

test('a map survives being written to JSON and read back', () => {
  const map = parseMap(BANGALORE_BLOCK);
  assert.deepEqual(parseMap(JSON.parse(City.mapToJSON(map))), map);
});

test('paths are connected, walkable and as short as possible', () => {
  const city = newCity();
  const to = { x: 22, y: 15 };
  const path = findPath(city, city.player, to);
  let at = city.player;
  for (const step of path) {
    assert.equal(Math.abs(step.x - at.x) + Math.abs(step.y - at.y), 1);
    assert.ok(City.isWalkable(city.map, step.x, step.y));
    at = step;
  }
  assert.deepEqual({ x: at.x, y: at.y }, to);
  assert.equal(findPath(city, to, city.player).length, path.length);
  assert.deepEqual(findPath(city, city.player, city.player), []);
  assert.equal(findPath(city, city.player, { x: 0, y: 0 }), null);
});

test('the player collects loot by walking over it, and it returns later', () => {
  const city = noBots();
  const mug = city.loot.find((l) => l.item === 'Mug');
  const events = walk(city, mug);
  assert.deepEqual(events.at(-1), { type: 'loot', who: 'You', item: 'Mug' });
  assert.equal(mug.takenBy, 'You');
  walk(city, { x: 7, y: 15 }); // step off the tile
  assert.ok(run(city, 60).some((e) => e.type === 'loot-return' && e.item === 'Mug'));
  assert.equal(mug.takenBy, null);
});

test('loot that comes back under the player can be taken on the spot', () => {
  const city = noBots();
  const mug = city.loot.find((l) => l.item === 'Mug');
  walk(city, mug);
  run(city, 40);
  assert.deepEqual(stepPlayer(city), [], 'standing still does not collect by itself');
  assert.deepEqual(City.arrivals(city), [{ type: 'loot', who: 'You', item: 'Mug' }]);
});

test('passing a boss is safe, stopping on it opens the raid', () => {
  const city = noBots();
  const signal = city.bosses.find((b) => b.id === 'signal');
  const past = walk(city, { x: signal.x + 3, y: signal.y });
  assert.ok(!past.some((e) => e.type === 'arrive-boss'));
  assert.deepEqual(walk(city, signal).at(-1), { type: 'arrive-boss', bossId: 'signal' });
});

test('a held key walks past a boss, and letting go on it opens the raid', () => {
  const right = [1, 0];
  const signal = BANGALORE_BLOCK.bosses.find((b) => b.id === 'signal');
  const steps = signal.x - BANGALORE_BLOCK.player.x;
  const passing = noBots();
  assert.deepEqual(
    repeat(steps + 3, () => stepPlayer(passing, right)),
    [],
  );
  assert.ok(passing.player.x > signal.x);

  const stopping = noBots();
  repeat(steps, () => stepPlayer(stopping, right));
  assert.deepEqual(stepPlayer(stopping), [{ type: 'arrive-boss', bossId: 'signal' }]);
  assert.deepEqual(stepPlayer(stopping), [], 'it opens once');
});

test('the city moves on without the player', () => {
  const city = newCity();
  city.player.path = findPath(city, city.player, { x: 10, y: 8 });
  const start = city.bots.map((b) => [b.x, b.y].join());
  run(city, 4);
  assert.deepEqual([city.player.x, city.player.y], [7, 8]);
  assert.notDeepEqual(
    city.bots.map((b) => [b.x, b.y].join()),
    start,
  );
});

test('a cleared boss stays away for a minute and then returns', () => {
  const city = noBots();
  assert.equal(markSlain(city, 'signal', 'You'), true);
  assert.equal(markSlain(city, 'signal', 'Bot 1'), false, 'only the first win counts');
  const signal = city.bosses.find((b) => b.id === 'signal');
  assert.equal(City.secondsUntilReturn(city, signal), 60);
  run(city, 119);
  assert.equal(signal.slainBy, 'You');
  assert.deepEqual(run(city, 1), [{ type: 'boss-return', bossId: 'signal' }]);
  assert.deepEqual([signal.slainBy, signal.returnsAt], [null, 0]);
});

test('the city starts at half speed and reaches full speed at 100 XP', () => {
  const { ticksPerStep } = City;
  assert.deepEqual([0, 100, 5000].map(ticksPerStep), [2, 1, 1]);
  const lengths = Array.from({ length: 101 }, (_, xp) => ticksPerStep(xp));
  assert.ok(lengths.every((ticks, xp) => !xp || ticks < lengths[xp - 1]), 'every XP makes it faster');
});

test('in a slow city everyone moves less, and loot and bosses still return on time', () => {
  // The number of tiles that bots and traffic walk in one minute, and what comes back in it.
  const minute = (ticks) => {
    const city = newCity(5);
    const movers = [...city.bots, ...city.vehicles];
    markSlain(city, 'signal', 'You');
    const [{ x, y }] = city.loot;
    Object.assign(city.player, { x, y });
    City.arrivals(city); // takes that loot
    let tiles = 0;
    let lootBack = 0;
    for (let tick = ticks; tick <= 120; tick += ticks) {
      const events = tickCity(city, ticks);
      if (events.some((e) => e.type === 'loot-return')) lootBack ||= tick;
      if (tick === 120) assert.ok(events.some((e) => e.type === 'boss-return'));
      tiles += movers.filter((m) => m.x !== m.fromX || m.y !== m.fromY).length;
    }
    return { tiles, lootBack };
  };
  const fast = minute(1);
  const slow = minute(2);
  assert.deepEqual([fast.lootBack, slow.lootBack], [40, 40]);
  assert.ok(slow.tiles < fast.tiles * 0.65, `${slow.tiles} tiles instead of ${fast.tiles}`);
});

test('a bot that is beaten to a boss is late, not defeated', () => {
  const city = newCity();
  const raider = () => city.bots.find((bot) => bot.raid);
  while (!raider()) tickCity(city);
  const { name, raid } = raider();
  markSlain(city, raid.bossId, 'You');
  const report = tickCity(city).find((e) => e.type === 'raid');
  assert.deepEqual(report, { type: 'raid', who: name, bossId: raid.bossId, won: false, late: true });
});

test('Silk Board Jam needs four other wins and a level 2-3 deck', () => {
  const blackout = bossById('blackout');
  const pens = (...levels) => levels.map((level) => makeCard('Pen', level));
  const strong = pens(3, 3, 3, 3, 2, 2, 2, 2);
  const beaten = Object.fromEntries(FOUR.map((id) => [id, true]));
  assert.equal(canRaid({ deck: pens(3, 3, 3, 2, 2, 2, 2, 2), defeated: beaten }, blackout), false);
  assert.equal(canRaid({ deck: strong, defeated: { ...beaten, roast: false } }, blackout), false);
  assert.equal(canRaid({ deck: strong, defeated: beaten }, blackout), true);
});

test('bots keep raiding for an hour, with legal decks, and can beat every boss', () => {
  const HOUR = (60 * 60 * 1000) / City.TICK_MS;
  for (const seed of [1, 2, 3]) {
    const city = newCity(seed);
    const wins = new Set();
    let lastRaid = 0;
    for (let tick = 0; tick < HOUR; tick++) {
      for (const event of tickCity(city)) {
        if (event.type === 'raid-start') {
          const bot = city.bots.find((b) => b.name === event.who);
          assert.ok(canRaid(bot, bossById(event.bossId)), 'a legal raid');
        }
        if (event.type !== 'raid') continue;
        lastRaid = tick;
        if (event.won) wins.add(event.bossId);
      }
      for (const bot of city.bots) {
        assert.ok(City.isWalkable(city.map, bot.x, bot.y));
        assert.equal(new Set(bot.deck.map((c) => c.id)).size, 8, 'eight different cards');
      }
    }
    assert.equal(wins.size, BOSSES.length, `seed ${seed}: every boss falls at least once`);
    assert.ok(lastRaid > HOUR * 0.9, `seed ${seed}: raids go on until the end`);
  }
});

test('the same seed gives the same city, move for move', () => {
  const play = () => {
    const city = newCity(42);
    // Card ids are random by design, so compare what happened and where everyone ended up.
    return [run(city, 2000), city.bots.map((b) => [b.x, b.y, b.wins, b.fusions]), city.vehicles];
  };
  assert.deepEqual(play(), play());
});
