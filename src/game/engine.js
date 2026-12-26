export const BASIC = [
  { name: 'Pen', type: 'attack', icon: '🖊️' },
  { name: 'Pencil', type: 'attack', icon: '✏️' },
  { name: 'Scissors', type: 'attack', icon: '✂️' },
  { name: 'Glass', type: 'shield', icon: '🥛' },
  { name: 'Mug', type: 'shield', icon: '☕' },
  { name: 'Notebook', type: 'shield', icon: '📓' },
  { name: 'Water bottle', type: 'heal', icon: '💧' },
  { name: 'Banana', type: 'heal', icon: '🍌' },
  { name: 'Tea bag', type: 'heal', icon: '🍵' },
  { name: 'Umbrella', type: 'shield', icon: '☂️' },
  { name: 'Helmet', type: 'shield', icon: '🪖' },
  { name: 'Keyboard', type: 'attack', icon: '⌨️' },
  { name: 'Traffic helmet', type: 'shield', icon: '🪖' },
  { name: 'Filter coffee', type: 'heal', icon: '☕' },
  { name: 'Stapler', type: 'attack', icon: '📎' },
  { name: 'Auto meter', type: 'attack', icon: '🚕' },
  { name: 'Jackfruit', type: 'attack', icon: '🌳' },
  { name: 'Tube light', type: 'attack', icon: '💡' },
  { name: 'Traffic cone', type: 'shield', icon: '🚧' },
  { name: 'Steel tiffin', type: 'shield', icon: '🍱' },
  { name: 'Masala dosa', type: 'heal', icon: '🥞' },
  { name: 'Kulfi', type: 'heal', icon: '🍦' },
];
export const TYPE = {
  attack: { icon: '⚔', color: '#ff7975', label: 'Attack' },
  shield: { icon: '🛡', color: '#73b9ff', label: 'Shield' },
  heal: { icon: '♥', color: '#61dfb3', label: 'Heal' },
};
const nums = { attack: [0, 3, 7, 15], shield: [0, 3, 7, 15], heal: [0, 2, 5, 11] },
  hybrid = { attack: [0, 0, 4, 8], shield: [0, 0, 4, 8], heal: [0, 0, 3, 6] };
export const uid = () => crypto.randomUUID();
export function makeCard(name, level = 1) {
  const b = BASIC.find((x) => x.name === name) || BASIC[0];
  return { id: uid(), name: b.name, level, icon: b.icon, values: { [b.type]: nums[b.type][level] } };
}
export function starter() {
  return ['Pen', 'Pencil', 'Scissors', 'Pen', 'Glass', 'Mug', 'Notebook', 'Water bottle'].map((n) =>
    makeCard(n),
  );
}
const secrets = [
  [['Scissors', 'Scissors'], 'Garden Shears', '✂️'],
  [['Umbrella', 'Helmet'], 'Storm Dome', '🛡️'],
  [['Mug', 'Glass'], 'Cheers!', '🥂'],
  [['Tea bag', 'Water bottle'], 'Kettle', '🫖'],
  [['Pencil', 'Notebook'], 'Sketchbook Sword', '📖'],
  [['Scissors', 'Notebook'], 'Paper Shuriken', '📕'],
  [['Banana', 'Scissors'], 'Banana Boomerang', '🍌'],
  [['Pencil', 'Banana'], 'Fruit Skewer', '🍡'],
  [['Mug', 'Tea bag'], 'Bottomless Cup', '☕'],
  [['Glass', 'Water bottle'], 'Water Wall', '🌊'],
  [['Filter coffee', 'Keyboard'], 'Midnight Deploy', '⌨️'],
];
export function fuse(a, b, keep) {
  if (!a || !b || a.id === b.id || a.level !== b.level || a.level >= 3)
    throw Error('Choose two different cards of the same level, below level 3.');
  let types = [...new Set([...Object.keys(a.values), ...Object.keys(b.values)])];
  if (types.length > 2) {
    if (!keep || keep.length !== 2 || new Set(keep).size !== 2 || keep.some((t) => !types.includes(t)))
      throw Error('Choose two types to keep.');
    types = keep;
  }
  let secret =
    a.level === 1
      ? secrets.find(([pair]) => pair.slice().sort().join('|') === [a.name, b.name].sort().join('|'))
      : null;
  const level = a.level + 1,
    values = Object.fromEntries(
      types.map((t) => [t, (types.length === 1 ? nums[t][level] : hybrid[t][level]) + (secret ? 1 : 0)]),
    );
  const name =
    secret?.[1] ||
    (a.level === 1 && [a.name, b.name].sort().join('|') === 'Pen|Pencil'
      ? 'Twin Quill'
      : a.level === 1 && [a.name, b.name].sort().join('|') === 'Glass|Pen'
        ? 'Ink Grenade'
        : types.length === 1
          ? (level === 3 ? 'Ultra ' : 'Super ') + a.name
          : types.map((t) => TYPE[t].label).join(' + '));
  return { id: uid(), name, level, icon: secret?.[2] || a.icon, values };
}
// Chooses the two cards with the best expected outcome this turn. Used by the
// "Pick for me" button and by bot raiders, so both follow the same rules.
export function autoPick(b) {
  let best = -Infinity,
    chosen = [];
  const hit = b.boss.pattern[(b.turn - 1) % 4];
  for (let i = 0; i < b.hand.length; i++)
    for (let j = i + 1; j < b.hand.length; j++) {
      const pair = [b.hand[i], b.hand[j]],
        v = { attack: 0, shield: 0, heal: 0 };
      for (const t in v)
        v[t] = pair.reduce((n, c) => n + (c.values[t] || 0), 0) + (pair.every((c) => c.values[t]) ? 2 : 0);
      const heal = Math.min(v.heal, 20 - b.hp);
      const score =
        v.attack >= b.bossHP
          ? 100
          : v.attack +
            Math.min(v.shield, hit) * 0.9 +
            heal * 0.9 -
            (Math.max(0, hit - v.shield) >= b.hp + heal ? 80 : 0);
      if (score > best) {
        best = score;
        chosen = pair.map((c) => c.id);
      }
    }
  return chosen;
}
export const BOSSES = [
  {
    id: 'paper',
    name: 'Paper Jam',
    icon: '🖨️',
    desc: 'The rebellious office printer',
    hp: 25,
    pattern: [4, 4, 0, 8],
    need: [0, 0],
    reward: 2,
  },
  {
    id: 'signal',
    name: 'The Auto That Said No',
    icon: '🚦',
    desc: 'Indiranagar neighbourhood raid',
    hp: 25,
    pattern: [4, 4, 0, 8],
    need: [0, 0],
    reward: 2,
  },
  {
    id: 'roast',
    name: 'The Foam Monster',
    icon: '🫧',
    desc: 'A bubbling city monster',
    hp: 50,
    pattern: [6, 6, 0, 14],
    need: [4, 0],
    reward: 2,
  },
  {
    id: 'mosquito',
    name: 'The Mosquito Queen',
    icon: '🦟',
    desc: 'A nighttime city raid',
    hp: 25,
    pattern: [4, 4, 0, 8],
    need: [0, 0],
    reward: 2,
  },
  {
    id: 'blackout',
    name: 'The Silk Board Jam',
    icon: '🚦',
    desc: 'The final traffic titan',
    hp: 90,
    pattern: [9, 9, 0, 22],
    need: [4, 4],
    reward: 3,
  },
];
export function eligible(deck, b) {
  return (
    deck.length === 8 &&
    new Set(deck.map((c) => c.id)).size === 8 &&
    (b.id === 'blackout'
      ? deck.filter((c) => c.level === 3).length >= 4 && deck.filter((c) => c.level >= 2).length === 8
      : deck.filter((c) => c.level >= 2).length >= b.need[0])
  );
}
// `rng` can be a seeded generator, which makes whole battles reproducible in tests.
export function shuffle(arr, rng = Math.random) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    let j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export function newBattle(deck, b, rng = Math.random) {
  if (!eligible(deck, b)) throw Error('Your deck does not meet the requirements.');
  let pile = shuffle(deck, rng);
  return {
    boss: b,
    bossHP: b.hp,
    hp: 20,
    turn: 1,
    pile: pile.slice(4),
    hand: pile.slice(0, 4),
    deck: [...deck],
    log: ['Choose two cards. Your cards resolve before the boss acts.'],
    result: null,
  };
}
export function resolve(b, ids, rng = Math.random) {
  if (b.result || ids.length !== 2 || new Set(ids).size !== 2)
    throw Error('Choose exactly two different cards.');
  let picked = ids.map((id) => b.hand.find((c) => c.id === id));
  if (picked.some((c) => !c)) throw Error('Choose cards in your hand.');
  let v = { attack: 0, shield: 0, heal: 0 };
  for (let t of Object.keys(v)) {
    v[t] = picked.reduce((s, c) => s + (c.values[t] || 0), 0) + (picked.every((c) => c.values[t]) ? 2 : 0);
  }
  const beforeHP = b.hp,
    beforeBoss = b.bossHP;
  b.hp = Math.min(20, b.hp + v.heal);
  const healed = b.hp - beforeHP;
  b.bossHP = Math.max(0, b.bossHP - v.attack);
  const hit = b.boss.pattern[(b.turn - 1) % 4],
    damage = b.bossHP === 0 ? 0 : Math.max(0, hit - v.shield);
  b.hp = Math.max(0, b.hp - damage);
  b.lastTurn = {
    turn: b.turn,
    bossDamage: beforeBoss - b.bossHP,
    healed,
    blocked: b.bossHP === 0 ? 0 : Math.min(hit, v.shield),
    damage: Math.min(damage, beforeHP + healed),
  };
  b.log.unshift(
    'Turn ' +
      b.turn +
      ': ' +
      v.attack +
      ' attack · ' +
      v.shield +
      ' block · ' +
      healed +
      ' heal. ' +
      (b.bossHP === 0
        ? 'Boss defeated!'
        : hit === 0
          ? 'Boss charges.'
          : 'You receive ' + damage + ' damage.'),
  );
  if (b.bossHP === 0) b.result = 'win';
  else if (b.hp === 0) b.result = 'lose';
  else {
    b.turn++;
    if (!b.pile.length) b.pile = shuffle(b.deck, rng);
    b.hand = b.pile.splice(0, 4);
  }
  return b;
}
