import test from 'node:test';
import assert from 'node:assert/strict';
import { starter, makeCard, eligible, newBattle, resolve, BOSSES, fuse } from '../src/game/engine.js';
const boss = BOSSES[1];
const cards = starter();
const attack = cards.filter((c) => c.values.attack),
  shield = cards.filter((c) => c.values.shield);
test('deck eligibility rejects duplicates', () => {
  assert.equal(eligible(cards, boss), true);
  assert.equal(eligible(Array(8).fill(cards[0]), boss), false);
});
test('two matching cards add +2 and attack before boss', () => {
  let b = newBattle(cards, boss);
  b.hand = attack;
  b.bossHP = 8;
  b.hp = 1;
  resolve(
    b,
    attack.slice(0, 2).map((c) => c.id),
  );
  assert.equal(b.result, 'win');
  assert.equal(b.hp, 1);
  assert.equal(b.lastTurn.bossDamage, 8);
  assert.equal(b.lastTurn.damage, 0);
  assert.throws(() =>
    resolve(
      b,
      attack.slice(0, 2).map((c) => c.id),
    ),
  );
});
test('loss is resolved once, HP never goes below zero', () => {
  let b = newBattle(cards, boss);
  b.hand = attack;
  b.turn = 4;
  b.hp = 5;
  resolve(
    b,
    attack.slice(0, 2).map((c) => c.id),
  );
  assert.equal(b.result, 'lose');
  assert.equal(b.hp, 0);
  assert.equal(b.lastTurn.damage, 5);
  assert.equal(b.bossHP, 17);
  assert.throws(() =>
    resolve(
      b,
      attack.slice(0, 2).map((c) => c.id),
    ),
  );
});
test('two shields block 8, healing caps at 20', () => {
  let b = newBattle(cards, boss);
  b.hand = [...shield, attack[0]];
  b.turn = 4;
  resolve(
    b,
    shield.slice(0, 2).map((c) => c.id),
  );
  assert.equal(b.hp, 20);
  assert.equal(b.lastTurn.blocked, 8);
  let h = newBattle(cards, boss);
  h.hand = [makeCard('Filter coffee'), makeCard('Banana'), attack[0], shield[0]];
  h.hp = 19;
  h.turn = 3;
  resolve(
    h,
    h.hand.slice(0, 2).map((c) => c.id),
  );
  assert.equal(h.hp, 20);
  assert.equal(h.lastTurn.healed, 1);
});
test('deck draws preserve unique cards across reshuffle and invalid selection leaves state intact', () => {
  const b = newBattle(cards, boss);
  assert.throws(() => resolve(b, [b.hand[0].id, b.hand[0].id]));
  assert.equal(b.turn, 1);
  for (let n = 0; n < 3 && !b.result; n++) {
    const before = b.hand.map((c) => c.id);
    resolve(b, before.slice(0, 2));
    assert.equal(b.hand.length, 4);
    assert.equal(new Set(b.hand.map((c) => c.id)).size, 4);
  }
});
test('starter fusion produces Twin Quill and same-level attack value', () => {
  const c = fuse(makeCard('Pen'), makeCard('Pencil'));
  assert.equal(c.name, 'Twin Quill');
  assert.equal(c.level, 2);
  assert.equal(c.values.attack, 7);
});
