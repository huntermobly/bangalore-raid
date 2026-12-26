import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASIC,
  BOSSES,
  RECIPES,
  autoPick,
  eligible,
  fuse,
  levelOf,
  makeCard,
  newBattle,
  resolve,
  starter,
  xpFor,
} from '../src/game/engine.js';

const boss = BOSSES[1];
const cards = ['Pen', 'Pencil', 'Scissors', 'Pen', 'Glass', 'Mug', 'Notebook', 'Water bottle'].map((name) =>
  makeCard(name),
);
const attack = cards.filter((c) => c.values.attack);
const shield = cards.filter((c) => c.values.shield);
const playFirstTwo = (battle) =>
  resolve(
    battle,
    battle.hand.slice(0, 2).map((c) => c.id),
  );
// A battle in the middle of a raid, with a chosen hand.
const battleWith = (changes) => Object.assign(newBattle(cards, boss), changes);

test('deck eligibility rejects duplicates', () => {
  assert.equal(eligible(cards, boss), true);
  assert.equal(eligible(Array(8).fill(cards[0]), boss), false);
});

test('a new player has six cards, and can raid once they have found two more', () => {
  const six = starter();
  assert.equal(six.length, 6);
  assert.equal(eligible(six, boss), false);
  assert.equal(eligible([...six, makeCard('Mug'), makeCard('Kulfi')], boss), true);
});

test('two matching cards add +2 and attack before boss', () => {
  const b = playFirstTwo(battleWith({ hand: attack, bossHP: 8, hp: 1 }));
  assert.equal(b.result, 'win');
  assert.equal(b.hp, 1);
  assert.deepEqual(b.lastTurn, { bossDamage: 8, healed: 0, blocked: 0, damage: 0 });
  assert.throws(() => playFirstTwo(b), 'a finished raid takes no more turns');
});

test('loss is resolved once, HP never goes below zero', () => {
  const b = playFirstTwo(battleWith({ hand: attack, turn: 4, hp: 5 }));
  assert.equal(b.result, 'lose');
  assert.equal(b.hp, 0);
  assert.equal(b.lastTurn.damage, 5);
  assert.equal(b.bossHP, 17);
  assert.throws(() => playFirstTwo(b));
});

test('two shields block 8, healing caps at 20', () => {
  const blocked = playFirstTwo(battleWith({ hand: shield, turn: 4 }));
  assert.equal(blocked.hp, 20);
  assert.equal(blocked.lastTurn.blocked, 8);
  const healed = playFirstTwo(
    battleWith({ hand: [makeCard('Filter coffee'), makeCard('Banana')], hp: 19, turn: 3 }),
  );
  assert.equal(healed.hp, 20);
  assert.equal(healed.lastTurn.healed, 1);
});

test('deck draws preserve unique cards across reshuffle and invalid selection leaves state intact', () => {
  const b = newBattle(cards, boss);
  assert.throws(() => resolve(b, [b.hand[0].id, b.hand[0].id]));
  assert.equal(b.turn, 1);
  for (let n = 0; n < 3 && !b.result; n++) {
    playFirstTwo(b);
    assert.equal(b.hand.length, 4);
    assert.equal(new Set(b.hand.map((c) => c.id)).size, 4);
  }
});

test('a raid that nobody can win ends', () => {
  const b = newBattle(
    Array.from({ length: 8 }, () => makeCard('Mug', 2)),
    boss,
  );
  while (!b.result) resolve(b, autoPick(b));
  assert.deepEqual([b.result, b.turn, b.hp], ['lose', 40, 20]);
});

test('a pen and a pencil make Twin Quill, with the attack of its level', () => {
  const { name, level, values } = fuse(makeCard('Pen'), makeCard('Pencil'));
  assert.deepEqual({ name, level, values }, { name: 'Twin Quill', level: 2, values: { attack: 7 } });
});

test('fused cards have one clear name, whichever card was chosen first', () => {
  const superPen = fuse(makeCard('Pen'), makeCard('Stapler'));
  assert.equal(superPen.name, 'Super Pen');
  assert.equal(fuse(superPen, makeCard('Pencil', 2)).name, 'Ultra Pen');
  const pair = [makeCard('Banana'), makeCard('Stapler')];
  assert.equal(fuse(pair[0], pair[1]).name, 'Attack + Heal');
  assert.equal(fuse(pair[1], pair[0]).name, 'Attack + Heal');
});

test('a pair with three types keeps exactly two of them', () => {
  const mixed = fuse(makeCard('Stapler'), makeCard('Mug'));
  const heal = makeCard('Kulfi', 2);
  assert.throws(() => fuse(mixed, heal), /two types/);
  assert.throws(() => fuse(mixed, heal, ['heal', 'heal']), /two types/);
  assert.deepEqual(fuse(mixed, heal, ['heal', 'attack']).values, { attack: 8, heal: 6 });
});

test('every item is listed once and every recipe can be made', () => {
  assert.equal(new Set(BASIC.map((item) => item.name)).size, BASIC.length);
  for (const { pair, name } of RECIPES) {
    const [a, b] = pair.map((item) => makeCard(item));
    assert.equal(fuse(b, a).name, name);
  }
});

test('level 1 takes 100 XP, and every level after it 25% more', () => {
  const limits = [];
  let total = 0;
  for (let level = 1; level <= 30; level++) {
    const { limit } = levelOf(total);
    assert.deepEqual(levelOf(total), { level, xp: 0, limit });
    assert.deepEqual(levelOf(total + limit - 1), { level, xp: limit - 1, limit });
    limits.push(limit);
    total += limit;
  }
  assert.deepEqual(limits.slice(0, 5), [100, 125, 156, 195, 244]);
});

test('a harder boss gives more XP', () => {
  assert.deepEqual(BOSSES.map((boss) => [boss.id, xpFor(boss)]).sort(), [
    ['blackout', 90],
    ['mosquito', 25],
    ['paper', 25],
    ['roast', 50],
    ['signal', 25],
  ]);
});
