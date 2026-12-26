// Player accounts: names, passwords, and separate progress for every player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NAME_RULE, PASSWORD_RULE, TAKEN, createAccounts, memoryStore } from '../src/accounts.js';

const PASSWORD = 'filter coffee';

// state.js keeps progress in the browser's local storage. This stands in for it.
const saved = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: (key) => saved.delete(key),
  },
});
const { state, openProgress, resetProgress, save } = await import('../src/state.js');

test('a username belongs to one player, however it is typed', async () => {
  const accounts = createAccounts(memoryStore());
  assert.equal(await accounts.nameProblem('Raju'), '');
  assert.equal((await accounts.signUp('Raju', PASSWORD)).account.name, 'Raju');
  for (const same of ['Raju', 'raju', 'RAJU', '  Raju ', 'Ｒａｊｕ']) {
    assert.equal(await accounts.nameProblem(same), TAKEN, same);
    assert.deepEqual(await accounts.signUp(same, PASSWORD), { field: 'username', problem: TAKEN });
  }
  assert.ok((await accounts.signUp('Raju2', PASSWORD)).account);
});

test('two sign-ups for one name at the same moment make one account', async () => {
  const store = memoryStore();
  const { signUp } = createAccounts(store);
  const answers = await Promise.all([signUp('Priya', PASSWORD), signUp('priya', 'another password')]);
  assert.equal(answers.filter(({ account }) => account).length, 1);
  assert.equal(answers.filter(({ problem }) => problem === TAKEN).length, 1);
  assert.equal(await store.count(), 1);
});

test('names and passwords follow their rules', async () => {
  const store = memoryStore();
  const { nameProblem, signUp } = createAccounts(store);
  for (const name of ['abc', 'a'.repeat(16), 'bot_3', 'silk-board', 'ರಾಜು', 'राजू']) {
    assert.equal(await nameProblem(name), '', name);
  }
  for (const name of ['', 'ab', '   ab   ', 'a'.repeat(17), 'two words', '<b>hi</b>', 'raju!']) {
    assert.equal(await nameProblem(name), NAME_RULE, name);
  }
  assert.deepEqual(await signUp('Raju', '1234567'), { field: 'password', problem: PASSWORD_RULE });
  assert.equal(await store.count(), 0);
});

test('only the right password logs a player in', async () => {
  const { signUp, logIn } = createAccounts(memoryStore());
  const { account } = await signUp('Raju', PASSWORD);
  assert.deepEqual(await logIn('raju', PASSWORD), { account });
  for (const wrong of ['', 'Filter coffee', PASSWORD + ' ']) {
    assert.equal((await logIn('Raju', wrong)).field, 'password', wrong);
  }
  assert.equal((await logIn('nobody', PASSWORD)).field, 'username');
});

test('a password is stored only as a salted hash', async () => {
  const { signUp } = createAccounts(memoryStore());
  const [first, second] = await Promise.all([signUp('Raju', PASSWORD), signUp('Priya', PASSWORD)]);
  assert.deepEqual(Object.keys(first.account), ['key', 'name', 'id', 'salt', 'rounds', 'hash']);
  assert.doesNotMatch(Buffer.from(first.account.hash).toString() + JSON.stringify(first), /filter|coffee/);
  assert.equal(first.account.hash.length, 32);
  assert.notDeepEqual(first.account.hash, second.account.hash);
});

test('every player has their own progress', () => {
  openProgress('raju');
  state.wins = 3;
  state.customMap = { name: 'My block' };
  save();
  openProgress('priya');
  assert.deepEqual([state.wins, state.customMap, state.cards.length], [0, undefined, 8]);
  save();
  resetProgress();
  openProgress('raju');
  assert.deepEqual([state.wins, state.customMap.name], [3, 'My block']);
});

test('progress from before there were accounts goes to the first new player', () => {
  saved.clear();
  openProgress('raju');
  save();
  const [ownKey] = saved.keys();
  const { xp, ...early } = state; // XP came later than the first saves
  saved.set('blr-raid-v1', JSON.stringify({ ...early, wins: 7 }));
  openProgress('raju');
  assert.equal(state.wins, 0, 'a player with progress keeps their own');
  openProgress('priya');
  assert.deepEqual([state.wins, state.xp], [7, 0]);
  openProgress('asha');
  assert.equal(state.wins, 0, 'nobody else gets it again');
  assert.ok(saved.has(ownKey) && !saved.has('blr-raid-v1'));
});
