// The pictures and 3D models in assets/. Each of these models has a picture with the same name.
export const ASSETS = [
  { id: 'pen', category: 'Attack', label: 'Pen' },
  { id: 'pencil', category: 'Attack', label: 'Pencil' },
  { id: 'scissors', category: 'Attack', label: 'Scissors' },
  { id: 'stapler', category: 'Attack', label: 'Stapler' },
  { id: 'auto_meter', category: 'Attack', label: 'Auto Meter' },
  { id: 'jackfruit', category: 'Attack', label: 'Jackfruit' },
  { id: 'tube_light', category: 'Attack', label: 'Tube Light' },
  { id: 'glass', category: 'Shield', label: 'Glass' },
  { id: 'mug', category: 'Shield', label: 'Mug' },
  { id: 'notebook', category: 'Shield', label: 'Notebook' },
  { id: 'traffic_cone', category: 'Shield', label: 'Traffic Cone' },
  { id: 'umbrella', category: 'Shield', label: 'Umbrella' },
  { id: 'helmet', category: 'Shield', label: 'Helmet' },
  { id: 'steel_tiffin', category: 'Shield', label: 'Steel Tiffin' },
  { id: 'water_bottle', category: 'Heal', label: 'Water Bottle' },
  { id: 'banana', category: 'Heal', label: 'Banana' },
  { id: 'tea_bag', category: 'Heal', label: 'Tea Bag' },
  { id: 'filter_coffee', category: 'Heal', label: 'Filter Coffee' },
  { id: 'masala_dosa', category: 'Heal', label: 'Masala Dosa' },
  { id: 'kulfi', category: 'Heal', label: 'Kulfi' },
  { id: 'boss_paper_jam', category: 'Bosses', label: 'Paper Jam' },
  { id: 'boss_auto_no', category: 'Bosses', label: 'Auto No' },
  { id: 'boss_silk_board_jam', category: 'Bosses', label: 'Silk Board Jam' },
  { id: 'boss_mosquito_queen', category: 'Bosses', label: 'Mosquito Queen' },
  { id: 'boss_foam_monster', category: 'Bosses', label: 'Foam Monster' },
  { id: 'raider', category: 'Player and city', label: 'Raider' },
  { id: 'auto_rickshaw', category: 'Player and city', label: 'Auto Rickshaw' },
  { id: 'city_bus', category: 'Player and city', label: 'City Bus' },
  { id: 'tea_stall', category: 'Player and city', label: 'Tea Stall' },
  { id: 'pink_trumpet_tree', category: 'Player and city', label: 'Pink Trumpet Tree' },
  { id: 'anime_cloud', category: 'Player and city', label: 'Anime Cloud' },
  { id: 'beacon_monument', category: 'Checkpoints', label: 'Monument' },
  { id: 'beacon_eatery', category: 'Checkpoints', label: 'Eatery' },
  { id: 'beacon_shop', category: 'Checkpoints', label: 'Shop' },
  { id: 'beacon_park', category: 'Checkpoints', label: 'Park' },
  { id: 'beacon_metro', category: 'Checkpoints', label: 'Metro' },
  { id: 'beacon_office', category: 'Checkpoints', label: 'Office' },
  { id: 'beacon_hidden_gem', category: 'Checkpoints', label: 'Hidden Gem' },
  { id: 'beacon_boss', category: 'Checkpoints', label: 'Boss' },
];
const PICTURES = new Set([...ASSETS.map((asset) => asset.id), 'keyboard']); // the keyboard has no 3D model

// Names that use another picture. Cards from a recipe borrow it from an ingredient.
const PICTURE_OF = {
  twin_quill: 'pen',
  ink_grenade: 'pen',
  garden_shears: 'scissors',
  storm_dome: 'umbrella',
  'cheers!': 'glass',
  kettle: 'tea_bag',
  sketchbook_sword: 'pencil',
  paper_shuriken: 'notebook',
  banana_boomerang: 'banana',
  fruit_skewer: 'banana',
  bottomless_cup: 'mug',
  water_wall: 'water_bottle',
  midnight_deploy: 'keyboard',
  traffic_helmet: 'helmet', // only in older saves
  paper_jam: 'boss_paper_jam',
  the_auto_that_said_no: 'boss_auto_no',
  the_foam_monster: 'boss_foam_monster',
  the_mosquito_queen: 'boss_mosquito_queen',
  the_silk_board_jam: 'boss_silk_board_jam',
};
const TYPE_ART = { attack: 'pen', shield: 'mug', heal: 'banana' };

// The picture for an asset id, item, card or boss name. Null if there is none.
export function assetId(name) {
  const key = name
    .toLowerCase()
    .replace(/^((super|ultra) )+/, '')
    .replaceAll(' ', '_');
  const id = PICTURE_OF[key] || key;
  return PICTURES.has(id) ? id : null;
}

export function art(name) {
  const id = assetId(name);
  return id ? `<img class="asset-art" src="assets/pictures/${id}.png" alt="" draggable="false">` : '';
}

// A mixed card has no picture of its own, so it shows one object for each of its types.
export function cardArt(card) {
  const each = Object.keys(card.values).map((type) => art(TYPE_ART[type]));
  return art(card.name) || `<span class="mixed-art">${each.join('')}</span>`;
}

// A 3D model that shows its picture until it has loaded. Without a model it is only the picture.
export function model(name, animation = 'Idle') {
  const id = assetId(name);
  const asset = ASSETS.find((a) => a.id === id);
  if (!asset) return art(name);
  return `<raid-model data-model="${id}" data-animation="${animation}" role="img" aria-label="${asset.label}">
    <img class="model-fallback" src="assets/pictures/${id}.png" alt=""><canvas aria-hidden="true"></canvas></raid-model>`;
}
