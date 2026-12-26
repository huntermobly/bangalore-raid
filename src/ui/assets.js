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
const ids = new Set(ASSETS.map((x) => x.id));
export function assetId(name) {
  const key = String(name).toLowerCase().trim().replaceAll(' ', '_');
  const alias = {
    twin_quill: 'pen',
    garden_shears: 'scissors',
    ink_grenade: 'pen',
    traffic_helmet: 'helmet',
    the_auto_that_said_no: 'boss_auto_no',
    the_endless_signal: 'boss_auto_no',
    paper_jam: 'boss_paper_jam',
    tiny_paper_jam: 'boss_paper_jam',
    the_foam_monster: 'boss_foam_monster',
    burnt_roast: 'boss_foam_monster',
    the_silk_board_jam: 'boss_silk_board_jam',
    blackout: 'boss_silk_board_jam',
    the_mosquito_queen: 'boss_mosquito_queen',
  };
  const found = alias[key] || key.replace(/^(super_|ultra_)/, '');
  return ids.has(found) ? found : null;
}
export function art(name, fallback = '✦', className = '') {
  const id = assetId(name);
  return id
    ? '<img class="asset-art ' +
        className +
        '" src="assets/pictures/' +
        id +
        '.png" alt="" draggable="false">'
    : fallback;
}
export function model(name, animation = 'Idle', className = '') {
  const id = assetId(name);
  return id
    ? '<raid-model class="' +
        className +
        '" data-model="' +
        id +
        '" data-animation="' +
        animation +
        '" aria-label="3D ' +
        name +
        '"><img src="assets/pictures/' +
        id +
        '.png" alt="' +
        name +
        '" class="model-fallback"><canvas aria-hidden="true"></canvas></raid-model>'
    : art(name, '✦', className);
}
