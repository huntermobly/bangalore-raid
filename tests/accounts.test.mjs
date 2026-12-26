// Player accounts: names, passwords, and separate progress for every player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NAME_RULE, PASSWORD_RULE, TAKEN, createAccounts } from '../src/accounts.js';
import { memoryStore } from '../src/database.js';

const PASSWORD = 'filter coffee';

// Older versions kept progress in the browser's local storage. This stands in for it.
const saved = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: (key) => saved.delete(key),
  },
});
const { state, addCard, openProgress, resetProgress, save, setSaveWarning } = await import('../src/state.js');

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
  assert.equal(await store.count('accounts'), 1);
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
  assert.equal(await store.count('accounts'), 0);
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

test('all progress of a player is in one record of their own', async () => {
  const store = memoryStore();
  await openProgress(store, 'raju');
  Object.assign(state, { wins: 3, xp: 75, activeRaid: { turn: 2 }, customMap: { name: 'My block' } });
  addCard('Mug');
  save();
  assert.deepEqual(await store.get('progress', 'raju'), { player: 'raju', state });

  await openProgress(store, 'priya');
  const { wins, xp, activeRaid, customMap, cards } = state;
  assert.deepEqual([wins, xp, activeRaid, customMap, cards.length], [0, 0, undefined, undefined, 6]);
  resetProgress();
  await openProgress(store, 'raju');
  assert.deepEqual([state.wins, state.xp, state.customMap.name, state.cards.length], [3, 75, 'My block', 7]);
  assert.equal(await store.count('progress'), 2);
});

test('only a change is written to the database', async () => {
  const store = memoryStore();
  let writes = 0;
  const put = (...record) => {
    writes++;
    return store.put(...record);
  };
  await openProgress({ ...store, put, lasting: true }, 'raju');
  save();
  assert.equal(writes, 1, 'the first record');
  state.wins++;
  save();
  save();
  assert.equal(writes, 2);
});

test('progress that older versions kept in local storage moves into the database', async () => {
  const store = { ...memoryStore(), lasting: true };
  await openProgress(store, 'raju');
  const { xp, ...early } = state; // XP came later than the first saves
  saved.set('blr-raid-v1', JSON.stringify({ ...early, wins: 7 })); // from before there were accounts
  saved.set('blr-raid-v1-asha', JSON.stringify({ ...early, wins: 4 })); // from the first version with them

  await openProgress(store, 'raju');
  assert.equal(state.wins, 0, 'a player with progress keeps their own');
  await openProgress(store, 'asha');
  assert.equal(state.wins, 4);
  await openProgress(store, 'priya');
  assert.deepEqual([state.wins, state.xp], [7, 0], 'the first new player gets the oldest progress');
  assert.equal(saved.size, 0);
  await openProgress(store, 'kiran');
  assert.equal(state.wins, 0, 'nobody else gets it again');
  await openProgress(store, 'priya');
  assert.equal(state.wins, 7);
});

test('progress stays in local storage while the database cannot take it', async () => {
  let warnings = 0;
  setSaveWarning(() => warnings++);
  const early = JSON.stringify({ cards: [], wins: 7 });
  saved.set('blr-raid-v1', early);
  const full = async () => {
    throw Error('the disk is full');
  };
  await openProgress({ ...memoryStore(), lasting: true, put: full }, 'raju');
  assert.deepEqual([state.wins, warnings, saved.get('blr-raid-v1')], [7, 1, early]);
  await openProgress(memoryStore(), 'raju');
  assert.deepEqual([state.wins, warnings, saved.get('blr-raid-v1')], [7, 2, early], 'nor can memory');
});
