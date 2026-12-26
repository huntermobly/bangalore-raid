// The Adventure street, items that grow, and bosses that keep up with the player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/database.js';
import {
  BASIC,
  BOSSES,
  atLevel,
  autoPick,
  bossById,
  fuse,
  makeCard,
  newBattle,
  resolve,
} from '../src/game/engine.js';
import { STEPS, newStreet, take, walk } from '../src/game/street.js';
import { bossNow, cardFor, collect, openProgress, state } from '../src/state.js';

// A seeded generator (mulberry32) makes every run identical.
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const valuesOf = (name) => state.cards.filter((card) => card.name === name).map((card) => card.values);

test('the street has 30 objects, every item among them, in a new order each day', () => {
  const monday = newStreet('2026-12-28', seeded(1));
  const tuesday = newStreet('2026-12-29', seeded(2));
  assert.equal(monday.objects.length, 30);
  assert.deepEqual([...new Set(monday.objects)].sort(), BASIC.map((item) => item.name).sort());
  assert.notDeepEqual(monday.objects, tuesday.objects);
});

test('a player walks from the first object to the boss, and back', () => {
  const street = newStreet('2026-12-28');
  walk(street, -1);
  assert.equal(street.step, 0);
  for (let i = 0; i < 40; i++) walk(street, 1);
  assert.equal(street.step, STEPS, 'the boss is the end of the street');
  walk(street, -1);
  assert.equal(street.step, STEPS - 1);
});

test('only one object a day can be taken, and only the one in front of the player', () => {
  const street = newStreet('2026-12-28');
  walk(street, STEPS);
  assert.equal(take(street), null, 'there is no object at the boss');
  walk(street, -5);
  assert.equal(take(street), street.objects[25]);
  assert.equal(take(street), null);
  walk(street, 1);
  assert.equal(take(street), null, 'the next one stays as well');
  assert.equal(street.took, 25);
});

test('finding an item again makes all its cards one point stronger', async () => {
  await openProgress(memoryStore(), 'raju');
  assert.deepEqual(valuesOf('Pen'), [{ attack: 3 }]);
  assert.deepEqual(cardFor('Pen').values, { attack: 4 }, 'the street and the map show what a find would give');
  collect('Pen');
  assert.deepEqual(valuesOf('Pen'), [{ attack: 4 }, { attack: 4 }]);
  collect('Pen', 2);
  assert.deepEqual(valuesOf('Pen'), [{ attack: 5 }, { attack: 5 }, { attack: 9 }]);
  collect('Kulfi');
  collect('Kulfi');
  collect('Mug');
  assert.deepEqual([...valuesOf('Kulfi'), ...valuesOf('Mug')], [{ heal: 3 }, { heal: 3 }, { shield: 3 }]);
  assert.deepEqual(valuesOf('Scissors'), [{ attack: 3 }], 'other items stay as they are');
});

test('progress without counted finds starts counting from the cards', async () => {
  const store = memoryStore();
  const cards = [makeCard('Mug'), makeCard('Mug')];
  await store.put('progress', { player: 'asha', state: { cards, wins: 2 } });
  await openProgress(store, 'asha');
  assert.deepEqual(state.found, { Mug: 1 });
  collect('Mug');
  assert.deepEqual(valuesOf('Mug'), [{ shield: 4 }, { shield: 4 }, { shield: 4 }]);
});

test('a fused card keeps the extra points of the better one', () => {
  const strongPen = makeCard('Pen', 1, 5);
  const superPen = fuse(makeCard('Stapler', 1, 2), strongPen);
  assert.deepEqual(superPen.values, { attack: 12 });
  assert.deepEqual(fuse(superPen, makeCard('Pencil', 2)).values, { attack: 20 });
  assert.deepEqual(fuse(strongPen, makeCard('Mug', 1, 1)).values, { attack: 9, shield: 5 });
});

test('every level makes bosses tougher', async () => {
  const final = bossById('blackout');
  assert.deepEqual(atLevel(final, 1), final);
  const { hp, pattern, need } = atLevel(final, 3);
  assert.deepEqual([hp, pattern, need], [135, [12, 12, 0, 29], final.need]);
  for (const boss of BOSSES) {
    for (let level = 1; level < 20; level++) {
      const [now, next] = [atLevel(boss, level), atLevel(boss, level + 1)];
      assert.ok(next.hp > now.hp && next.pattern.every((hit, i) => hit >= now.pattern[i]));
    }
  }
  await openProgress(memoryStore(), 'raju');
  assert.equal(bossNow('blackout').hp, 90);
  state.xp = 225; // level 3
  assert.equal(bossNow('blackout').hp, 135);
});

test('at a high level, the last boss falls only to a player who has collected a lot', () => {
  const wins = (extra) => {
    const names = ['Pen', 'Pencil', 'Scissors', 'Keyboard', 'Glass', 'Mug', 'Helmet', 'Kulfi'];
    const deck = names.map((name, i) => makeCard(name, i % 2 ? 2 : 3, extra));
    const rng = seeded(7);
    let won = 0;
    for (let i = 0; i < 100; i++) {
      const battle = newBattle(deck, atLevel(bossById('blackout'), 5), rng);
      while (!battle.result) resolve(battle, autoPick(battle), rng);
      if (battle.result === 'win') won++;
    }
    return won;
  };
  assert.ok(wins(0) < 10, 'without extra points');
  assert.ok(wins(10) > 80, 'with ten extra points on every card');
});
