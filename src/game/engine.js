// Cards, fusion, bosses and the turn rules. The player and the bots use the same code.
export const TYPES = { attack: 'Attack', shield: 'Shield', heal: 'Heal' };
export const BASIC = [
  { name: 'Pen', type: 'attack' },
  { name: 'Pencil', type: 'attack' },
  { name: 'Scissors', type: 'attack' },
  { name: 'Keyboard', type: 'attack' },
  { name: 'Stapler', type: 'attack' },
  { name: 'Auto meter', type: 'attack' },
  { name: 'Jackfruit', type: 'attack' },
  { name: 'Tube light', type: 'attack' },
  { name: 'Glass', type: 'shield' },
  { name: 'Mug', type: 'shield' },
  { name: 'Notebook', type: 'shield' },
  { name: 'Umbrella', type: 'shield' },
  { name: 'Helmet', type: 'shield' },
  { name: 'Traffic cone', type: 'shield' },
  { name: 'Steel tiffin', type: 'shield' },
  { name: 'Water bottle', type: 'heal' },
  { name: 'Banana', type: 'heal' },
  { name: 'Tea bag', type: 'heal' },
  { name: 'Filter coffee', type: 'heal' },
  { name: 'Masala dosa', type: 'heal' },
  { name: 'Kulfi', type: 'heal' },
];
// `need` is how many of the eight cards must be level 2 or higher, and how many must be level 3.
export const BOSSES = [
  {
    id: 'paper',
    name: 'Paper Jam',
    desc: 'The rebellious office printer',
    hp: 25,
    pattern: [4, 4, 0, 8],
    need: [0, 0],
    reward: 2,
  },
  {
    id: 'signal',
    name: 'The Auto That Said No',
    desc: 'Bangalore neighbourhood raid',
    hp: 25,
    pattern: [4, 4, 0, 8],
    need: [0, 0],
    reward: 2,
  },
  {
    id: 'roast',
    name: 'The Foam Monster',
    desc: 'A bubbling city monster',
    hp: 50,
    pattern: [6, 6, 0, 14],
    need: [4, 0],
    reward: 2,
  },
  {
    id: 'mosquito',
    name: 'The Mosquito Queen',
    desc: 'A nighttime city raid',
    hp: 25,
    pattern: [4, 4, 0, 8],
    need: [0, 0],
    reward: 2,
  },
  {
    id: 'blackout',
    name: 'The Silk Board Jam',
    desc: 'The final traffic titan',
    hp: 90,
    pattern: [9, 9, 0, 22],
    need: [8, 4],
    reward: 3,
    final: true, // opens after every other boss has been beaten once
  },
];
// Level 1 pairs that make a card with its own name. `bonus` is added to each of its values.
export const RECIPES = [
  { pair: ['Pen', 'Pencil'], name: 'Twin Quill', bonus: 0 },
  { pair: ['Pen', 'Glass'], name: 'Ink Grenade', bonus: 0 },
  { pair: ['Scissors', 'Scissors'], name: 'Garden Shears', bonus: 1 },
  { pair: ['Umbrella', 'Helmet'], name: 'Storm Dome', bonus: 1 },
  { pair: ['Mug', 'Glass'], name: 'Cheers!', bonus: 1 },
  { pair: ['Tea bag', 'Water bottle'], name: 'Kettle', bonus: 1 },
  { pair: ['Pencil', 'Notebook'], name: 'Sketchbook Sword', bonus: 1 },
  { pair: ['Scissors', 'Notebook'], name: 'Paper Shuriken', bonus: 1 },
  { pair: ['Banana', 'Scissors'], name: 'Banana Boomerang', bonus: 1 },
  { pair: ['Pencil', 'Banana'], name: 'Fruit Skewer', bonus: 1 },
  { pair: ['Mug', 'Tea bag'], name: 'Bottomless Cup', bonus: 1 },
  { pair: ['Glass', 'Water bottle'], name: 'Water Wall', bonus: 1 },
  { pair: ['Filter coffee', 'Keyboard'], name: 'Midnight Deploy', bonus: 1 },
];

export const MAX_HP = 20;
export const DECK_SIZE = 8;
const TOP_LEVEL = 3;
const HAND_SIZE = 4;
const MATCH_BONUS = 2;
const MAX_TURNS = 40; // ends a raid that nobody can win, such as one with a deck of shields only
// Power by level. A mixed card has two types, so each of them is weaker.
const POWER = { attack: [0, 3, 7, 15], shield: [0, 3, 7, 15], heal: [0, 2, 5, 11] };
const MIXED_POWER = { attack: [0, 0, 4, 8], shield: [0, 0, 4, 8], heal: [0, 0, 3, 6] };

export const itemByName = (name) => BASIC.find((item) => item.name === name);
export const bossById = (id) => BOSSES.find((boss) => boss.id === id);
// The item on the card a raider wins when they choose a type as their reward.
export const rewardItem = (type) => BASIC.find((item) => item.type === type).name;

// ---- Cards and fusion ------------------------------------------------------

// `extra` are the points that an item gained because the player found it again.
export function makeCard(name, level = 1, extra = 0) {
  const { type } = itemByName(name);
  return { id: crypto.randomUUID(), name, level, values: { [type]: POWER[type][level] + extra } };
}
// The six cards of a new player: the two from the lesson, and four more. A raid takes eight.
export const starter = () => [
  fuse(makeCard('Pen'), makeCard('Pencil')),
  ...['Filter coffee', 'Scissors', 'Pen', 'Glass', 'Notebook'].map((name) => makeCard(name)),
];

// The types a group of cards has, always in the same order.
export const typesOf = (cards) =>
  Object.keys(TYPES).filter((type) => cards.some((card) => card.values[type]));

// How far a card is above the usual power of its level.
export function extraOf(card, type) {
  const power = typesOf([card]).length > 1 ? MIXED_POWER : POWER;
  return card.values[type] - power[type][card.level];
}

// Joins two cards of one level into one a level higher, which keeps the extra points of the better one.
// A pair with three types needs `keep`: the two types the new card gets.
export function fuse(a, b, keep = []) {
  if (!a || !b || a.id === b.id || a.level !== b.level || a.level >= TOP_LEVEL) {
    throw Error('Choose two different cards of the same level, below level 3.');
  }
  let types = typesOf([a, b]);
  if (types.length > 2) {
    types = types.filter((type) => keep.includes(type));
    if (types.length !== 2) throw Error('Choose two types to keep.');
  }
  const names = [a.name, b.name].sort().join();
  const recipe = a.level === 1 && RECIPES.find(({ pair }) => [...pair].sort().join() === names);
  const level = a.level + 1;
  const power = types.length > 1 ? MIXED_POWER : POWER;
  const plainName =
    types.length > 1
      ? types.map((type) => TYPES[type]).join(' + ')
      : (level === TOP_LEVEL ? 'Ultra ' : 'Super ') + a.name.replace(/^Super /, '');
  const valueOf = (type) => {
    const extras = [a, b].filter((card) => card.values[type]).map((card) => extraOf(card, type));
    return power[type][level] + (recipe ? recipe.bonus : 0) + Math.max(...extras);
  };
  return {
    id: crypto.randomUUID(),
    name: recipe ? recipe.name : plainName,
    level,
    values: Object.fromEntries(types.map((type) => [type, valueOf(type)])),
  };
}

// ---- Raids -----------------------------------------------------------------

// Bosses get tougher with every level of the player, who keeps up by finding items again.
const HP_PER_LEVEL = 0.25;
const HIT_PER_LEVEL = 0.15;
export function atLevel(boss, level) {
  const grown = (value, rate) => Math.round(value * (1 + rate * (level - 1)));
  const pattern = boss.pattern.map((hit) => grown(hit, HIT_PER_LEVEL));
  return { ...boss, hp: grown(boss.hp, HP_PER_LEVEL), pattern };
}

export function eligible(deck, boss) {
  const atLeast = (level) => deck.filter((card) => card.level >= level).length;
  const [level2, level3] = boss.need;
  return (
    deck.length === DECK_SIZE &&
    new Set(deck.map((card) => card.id)).size === DECK_SIZE &&
    atLeast(2) >= level2 &&
    atLeast(3) >= level3
  );
}

// What the chosen cards do together: their values added up, and +2 for a type that both have.
export function pairValues(cards) {
  const total = (type) => cards.reduce((sum, card) => sum + (card.values[type] || 0), 0);
  const matches = (type) => cards.length === 2 && cards.every((card) => card.values[type]);
  return Object.fromEntries(
    Object.keys(TYPES).map((type) => [type, total(type) + (matches(type) ? MATCH_BONUS : 0)]),
  );
}

// The damage the boss is about to deal: 0 while it charges.
export const nextHit = ({ boss, turn }) => boss.pattern[(turn - 1) % boss.pattern.length];

export function shuffle(cards, rng) {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// `rng` can be a seeded generator, which makes whole battles reproducible in tests.
export function newBattle(deck, boss, rng = Math.random) {
  if (!eligible(deck, boss)) throw Error('Your deck does not meet the requirements.');
  const pile = shuffle(deck, rng);
  return {
    boss,
    bossHP: boss.hp,
    hp: MAX_HP,
    turn: 1,
    hand: pile.splice(0, HAND_SIZE),
    pile,
    deck: [...deck],
    log: ['Choose two cards. Your cards resolve before the boss acts.'],
    result: null,
  };
}

// Plays two cards from the hand: heal and attack first, then the boss hits for what is not blocked.
export function resolve(battle, ids, rng = Math.random) {
  if (battle.result || ids.length !== 2 || ids[0] === ids[1]) {
    throw Error('Choose exactly two different cards.');
  }
  const picked = ids.map((id) => battle.hand.find((card) => card.id === id));
  if (picked.includes(undefined)) throw Error('Choose cards in your hand.');

  const { attack, shield, heal } = pairValues(picked);
  const healed = Math.min(heal, MAX_HP - battle.hp);
  const bossDamage = Math.min(attack, battle.bossHP);
  battle.hp += healed;
  battle.bossHP -= bossDamage;
  const won = battle.bossHP === 0;
  const hit = won ? 0 : nextHit(battle); // a beaten boss does not hit back
  const blocked = Math.min(shield, hit);
  const damage = Math.min(hit - blocked, battle.hp);
  battle.hp -= damage;

  battle.lastTurn = { bossDamage, healed, blocked, damage };
  const timeUp = battle.turn === MAX_TURNS;
  let outcome = hit ? `You receive ${damage} damage.` : 'Boss charges.';
  if (won) outcome = 'Boss defeated!';
  else if (timeUp) outcome = 'The boss outlasted you.';
  battle.log.unshift(
    `Turn ${battle.turn}: ${attack} attack · ${shield} block · ${healed} heal. ${outcome}`,
  );
  if (won) battle.result = 'win';
  else if (battle.hp === 0 || timeUp) battle.result = 'lose';
  else {
    battle.turn++;
    if (!battle.pile.length) battle.pile = shuffle(battle.deck, rng);
    battle.hand = battle.pile.splice(0, HAND_SIZE);
  }
  return battle;
}

// Chooses the two cards with the best expected outcome this turn. Used by the
// "Pick for me" button and by bot raiders, so both follow the same rules.
export function autoPick(battle) {
  const { hand, hp, bossHP } = battle;
  const hit = nextHit(battle);
  const score = (pair) => {
    const { attack, shield, heal } = pairValues(pair);
    if (attack >= bossHP) return 100;
    const healed = Math.min(heal, MAX_HP - hp);
    const blocked = Math.min(shield, hit);
    const dies = hit - blocked >= hp + healed;
    return attack + blocked * 0.9 + healed * 0.9 - (dies ? 80 : 0);
  };
  const pairs = hand.flatMap((a, i) => hand.slice(i + 1).map((b) => [a, b]));
  const best = pairs.reduce((top, pair) => (score(pair) > score(top) ? pair : top));
  return best.map((card) => card.id);
}

// ---- XP and levels ---------------------------------------------------------

// A won raid gives as much XP as the boss had HP.
export const xpFor = (boss) => boss.hp;

// Level 1 takes 100 XP, and every level after it 25% more than the one before.
const limitOf = (level) => Math.round(100 * 1.25 ** (level - 1));

// Turns a player's total XP into their level, the XP they have in it, and the XP it takes.
export function levelOf(total) {
  let level = 1;
  let xp = total;
  while (xp >= limitOf(level)) {
    xp -= limitOf(level);
    level++;
  }
  return { level, xp, limit: limitOf(level) };
}
