// The map panel: the game loop, walking, both world views and the sidebar beside them.
import { TYPES, bossById, itemByName, makeCard } from '../game/engine.js';
import {
  TICK_MS,
  arrivals,
  collectLoot,
  createCity,
  findPath,
  flood,
  isWalkable,
  markSlain,
  parseMap,
  secondsUntilReturn,
  stepPlayer,
  tickCity,
  ticksPerStep,
} from '../game/city.js';
import { BANGALORE_BLOCK } from '../game/maps.js';
import { state, save } from '../state.js';
import { art, model } from './assets.js';
import { EFFECTS } from './cards.js';
import { drawCity, layout, tileAtPoint } from './city-view.js';
import { close, dialog, head, show } from './dialog.js';
import { $, icon, refill, toast, typeIcon } from './dom.js';
import { gain } from './hud.js';
import { office } from './office.js';
import { bossList, connectCity, startFight } from './raid.js';
import { lesson } from './tutorial.js';

const BUILT_IN = parseMap(BANGALORE_BLOCK);
const BEHIND_WINDOW_MS = 100; // how often the map is drawn while a window covers it
const ART_SPOTS = [
  [18, 62],
  [71, 61],
  [30, 41],
]; // where loot floats over the Adventure picture, in percent

export const world = { map: BUILT_IN, city: null };
// cityStep and playerStep run from 0 to 1 while the bots and the player slide to their next tile.
const view = { zoom: 1, panX: 0, panY: 0, cityStep: 1, playerStep: 1, night: false, insets: [0, 0] };
const canvas = $('#cityCanvas');

const inArt = () => state.viewMode === 'art';
const bossInCity = (id) => world.city.bosses.find((b) => b.id === id);
const winnerName = ({ slainBy }) => (slainBy === 'You' ? 'you' : slainBy);

// ---- Maps ------------------------------------------------------------------

// Switches to another map, or back to the built-in one when json is null. Throws if the map is invalid.
export function useMap(json) {
  world.map = json ? parseMap(json) : BUILT_IN;
  if (json) state.customMap = world.map;
  else delete state.customMap;
  save();
  restart();
}

export function restart() {
  world.city = createCity(world.map);
  feed.length = 0;
  $('#cityFeed').textContent = 'Click a road to walk · drag to look around · bots race you';
  $('#mapName').textContent = world.map.name;
  const bots = world.city.bots.length;
  $('#mapStatus').textContent = ` · ${bots} bot raider${bots === 1 ? '' : 's'}`;
  recenter();
  refreshWorld(true);
}

// ---- What happens in the city ----------------------------------------------

const feed = [];
function log(text) {
  feed.unshift(text);
  feed.splice(3);
  $('#cityFeed').textContent = feed.join('  •  ');
}

const REACTIONS = {
  loot({ who, item }) {
    if (who === 'You') gain(item);
    else log(`${who} took ${item}`);
  },
  'raid-start': ({ who, boss }) => log(`${who} raids ${boss}`),
  raid({ who, boss, won, late }) {
    if (won) log(`${who} beat ${boss}!`);
    else log(late ? `${who} was too late for ${boss}` : `${boss} beat ${who}`);
    if (dialog.name === 'bosses') bossList();
  },
  'boss-return'({ boss }) {
    log(`${boss} is back`);
    if (dialog.name === 'bosses') bossList();
  },
  'arrive-boss'({ bossId, boss }) {
    const { slainBy } = bossInCity(bossId);
    if (slainBy === null) return startFight(bossId);
    toast(`${boss} is cleared. Back in ${secondsUntilReturn(world.city, bossInCity(bossId))} seconds.`);
  },
  'arrive-place'({ kind }) {
    if (kind === 'office') office();
  },
};
function react(events) {
  for (const event of events) {
    REACTIONS[event.type]?.({ ...event, boss: event.bossId && bossById(event.bossId).name });
  }
}

// ---- Walking ---------------------------------------------------------------

function walkTo(target) {
  const { city } = world;
  const path = findPath(city, city.player, target);
  if (!path) return toast('That spot is blocked. Walk on roads, walkways or parks.');
  city.player.path = path;
  if (path.length) return;
  react(arrivals(city)); // already standing there
  refreshWorld();
}

// Direction keys that are down, the latest last. A short tap still walks one tile.
const held = [];
export function press(step) {
  if (inArt() || held.includes(step)) return;
  held.push(step);
  const { map, player } = world.city;
  const next = { x: player.x + step[0], y: player.y + step[1] };
  player.path = isWalkable(map, next.x, next.y) ? [next] : [];
  view.panX = view.panY = 0;
}
export function release(step) {
  if (held.includes(step)) held.splice(held.indexOf(step), 1);
}
export function releaseAll() {
  held.length = 0;
}

function clickAt(x, y) {
  const { city } = world;
  const tile = tileAtPoint(canvas, city, view, x, y);
  if (!tile) return;
  // Buildings rise above their own row, so a click on one means the street in front of it.
  const below = { x: tile.x, y: tile.y + 1 };
  const blocked = !isWalkable(city.map, tile.x, tile.y);
  walkTo(blocked && isWalkable(city.map, below.x, below.y) ? below : tile);
}

// ---- Camera ----------------------------------------------------------------

function applyCamera() {
  const { zoom, panX, panY } = layout(canvas, world.city, view);
  Object.assign(view, { zoom, panX, panY }); // keep the clamped values
}
function zoomBy(factor) {
  view.zoom *= factor;
  applyCamera();
}
function recenter() {
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
}

// One finger or the mouse drags the map, two fingers or the wheel zoom, and a tap walks.
function bindPointer() {
  const points = new Map();
  let travelled = 0;
  let gap = 0;
  const spread = () => {
    const [a, b] = [...points.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    if (!points.size) travelled = 0;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gap = spread();
  });
  canvas.addEventListener('pointermove', (e) => {
    const from = points.get(e.pointerId);
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    travelled += Math.abs(dx) + Math.abs(dy);
    if (points.size > 1) {
      const now = spread();
      if (gap) zoomBy(now / gap);
      gap = now;
    } else if (travelled > 8) {
      view.panX += dx;
      view.panY += dy;
      applyCamera();
    }
  });
  const lift = (e) => {
    if (!points.delete(e.pointerId)) return;
    if (e.type === 'pointerup' && !points.size && travelled <= 8) clickAt(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false },
  );
}

// ---- Sidebar and Adventure view --------------------------------------------

let shown = '';
const spots = []; // the loot at each Adventure spot: it stays there until it is taken

function refreshWorld(force = false) {
  const { city } = world;
  const { dist } = flood(city.map, city.player.x, city.player.y);
  const steps = (p) => dist[p.y * city.map.w + p.x];
  const loot = city.loot.filter((l) => l.takenBy === null).sort((a, b) => steps(a) - steps(b));
  const boss = [...city.bosses].sort(
    (a, b) => (a.slainBy !== null) - (b.slainBy !== null) || a.returnsAt - b.returnsAt || steps(a) - steps(b),
  )[0];
  $('#spawnCount').textContent = loot.length;
  // Rebuild the lists only when they change, so a row never vanishes under the pointer mid-click.
  const nearest = loot.slice(0, ART_SPOTS.length);
  const key = [...nearest.map((l) => l.id), boss.id, boss.slainBy].join();
  if (key === shown && !force) return;
  shown = key;
  refill(
    $('#nearbyList'),
    nearest.map(lootRow).join('') ||
      '<p class="sub">Everything is taken. New loot appears within 20 seconds.</p>',
  );
  refill($('#nearbyBoss'), bossCard(boss));

  ART_SPOTS.forEach((_, i) => {
    if (!nearest.includes(spots[i])) spots[i] = nearest.find((l) => !spots.includes(l));
  });
  refill($('#artPins'), spots.map(lootBeacon).join('') + (boss.slainBy === null ? bossBeacon(boss) : ''));
}

const typeOf = (item) => itemByName(item).type;
const powerOf = (item) => makeCard(item).values[typeOf(item)];

function lootRow({ id, item }) {
  const type = typeOf(item);
  return `<button class="object-row" data-action="${inArt() ? 'object' : 'walk-loot'}" data-id="${id}">
    <span class="object-icon">${art(item)}</span>
    <span><b>${item}</b><small class="legend-${type}">${typeIcon(type)} ${TYPES[type]} · ${powerOf(item)} power</small></span>
    <span class="collect">${inArt() ? 'Collect' : 'Walk'}</span></button>`;
}

function bossCard(boss) {
  const { name, desc, hp } = bossById(boss.id);
  const cleared = boss.slainBy !== null;
  const label = inArt() ? 'Challenge boss' : 'Walk to boss';
  return `<div class="boss-preview"><div class="boss-icon">${art(name)}</div><div><h3>${name}</h3>
      <p>${cleared ? `Cleared by ${winnerName(boss)}. It comes back within a minute.` : desc}</p>
      <div class="bossmeta"><span>${icon('heart')} ${hp} HP</span><span>Solo</span></div></div></div>
    <button class="primary full" data-action="${inArt() ? 'fight' : 'walk-boss'}" data-id="${boss.id}"
      ${cleared ? 'disabled' : ''}>${label} ${icon('sword')}</button>`;
}

function lootBeacon(loot, i) {
  if (!loot) return '';
  const { id, item } = loot;
  const type = typeOf(item);
  const [x, y] = ART_SPOTS[i];
  return `<button class="art-beacon ${type}" style="--x:${x}%;--y:${y}%" data-action="object" data-id="${id}"
      aria-label="Collect ${item}, ${TYPES[type]}"><span class="beacon-beam"></span>
    <span class="beacon-orb">${art(item)}</span>
    <span class="beacon-label"><b>${item}</b><small>${typeIcon(type)} ${TYPES[type]}</small></span></button>`;
}

function bossBeacon({ id }) {
  const { name, hp } = bossById(id);
  return `<button class="art-beacon boss boss-beacon" style="--x:53%;--y:32%" data-action="fight" data-id="${id}">
    <span class="beacon-orb">${art(name)}</span>
    <span class="beacon-label"><b>${name}</b><small>Boss · ${hp} HP</small></span></button>`;
}

function objectFound(id) {
  const loot = world.city.loot.find((l) => l.id === id);
  if (loot.takenBy !== null) return toast('Another raider took it first.');
  const { item } = loot;
  const type = typeOf(item);
  show(
    'object',
    head('Object discovered', 'Add a new card to your deck!') +
      `<div class="collect-hero"><div class="card-art model-pickup">${model(item)}</div><h2>${item}</h2>
        <p class="legend-${type}">${typeIcon(type)} ${TYPES[type]} ${powerOf(item)} · Level 1</p><p>${EFFECTS[type]}</p></div>
      <p class="sub">Collect this card to use it in battle or fuse it with another level 1 card.</p>
      <button class="primary full" data-action="claim" data-id="${id}">Collect object</button>`,
    true,
  );
}

function claim(id) {
  const item = collectLoot(world.city, id, 'You');
  close();
  if (!item) return toast('Another raider took it first.');
  gain(item);
  refreshWorld();
}

// ---- Display settings ------------------------------------------------------

function setNight(on) {
  state.night = view.night = on;
  document.body.classList.toggle('night', on);
  $('#lightBtn').innerHTML = icon(on ? 'moon' : 'sun');
  $('#phaseText').textContent = on ? 'Night phase' : 'Day phase';
  save();
}

function setView(mode) {
  state.viewMode = mode;
  $('#worldPanel').dataset.mode = mode;
  $('#adventureWorld').hidden = mode !== 'art';
  $('#cityMode').setAttribute('aria-pressed', String(mode !== 'art'));
  $('#artMode').setAttribute('aria-pressed', String(mode === 'art'));
  save();
  refreshWorld(true);
}

// Keeps the map clear of the bars that float over the top and bottom of the panel.
function measure() {
  const panel = $('#worldPanel').getBoundingClientRect();
  view.insets = [
    $('.maphead').getBoundingClientRect().bottom - panel.top + 6,
    panel.bottom - $('.map-bottom').getBoundingClientRect().top + 2,
  ];
}

export const actions = {
  'view-city': () => setView('city'),
  'view-art': () => setView('art'),
  lighting: () => setNight(!view.night),
  'zoom-in': () => zoomBy(1.25),
  'zoom-out': () => zoomBy(0.8),
  recenter,
  'walk-loot': (id) => walkTo(world.city.loot.find((l) => l.id === id)),
  'walk-boss': (id) => walkTo(bossInCity(id)),
  object: objectFound,
  claim,
};

// ---- The game loop ---------------------------------------------------------

export function startWorld() {
  if (state.customMap) {
    try {
      world.map = parseMap(state.customMap);
    } catch (error) {
      delete state.customMap;
      toast(`Your saved map was not loaded: ${error.message}`);
    }
  }
  restart();
  setNight(Boolean(state.night));
  setView(state.viewMode);
  connectCity({
    winnerOf: (id) => bossInCity(id) && winnerName(bossInCity(id)),
    onWin(id) {
      markSlain(world.city, id, 'You');
      refreshWorld();
    },
  });
  bindPointer();
  const observer = new ResizeObserver(measure);
  for (const part of ['#worldPanel', '.maphead', '.map-bottom']) observer.observe($(part));
  runLoop();
}

// Everyone moves in steps, and drawing slides them in between. The city keeps its own time, goes on
// behind an open window, and takes longer steps while the player has little XP. The player's steps
// always last TICK_MS, and start as soon as there is one to take.
function runLoop() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const isWalking = ({ x, y, fromX, fromY }) => x !== fromX || y !== fromY;
  let ticked = performance.now();
  let stepped = -TICK_MS;
  let drawn = 0;
  // The start of the next step. After a pause, such as a hidden tab, time starts again from now.
  const after = (start, now, length) => (now - start < 2 * length ? start + length : now);

  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    if (lesson.open) {
      ticked = now; // the lesson covers the page, so the city waits
      return;
    }
    const ticks = ticksPerStep(state.xp);
    if (now - ticked >= ticks * TICK_MS) {
      ticked = after(ticked, now, ticks * TICK_MS);
      react(tickCity(world.city, ticks));
      refreshWorld();
    }
    if (!dialog.name && now - stepped >= TICK_MS) {
      const { player } = world.city;
      const start = isWalking(player) ? after(stepped, now, TICK_MS) : now;
      const events = stepPlayer(world.city, held.at(-1));
      if (isWalking(player)) stepped = start;
      if (events.length) {
        react(events);
        refreshWorld();
      }
    }
    if (inArt() || (dialog.name && now - drawn < BEHIND_WINDOW_MS)) return;
    drawn = now;
    const progress = (start, length) =>
      calm.matches ? 1 : Math.min(1, Math.max(0, (now - start) / length));
    view.cityStep = progress(ticked, ticks * TICK_MS);
    view.playerStep = progress(stepped, TICK_MS);
    drawCity(canvas, world.city, view);
  });
}
