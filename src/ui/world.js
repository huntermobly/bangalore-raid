// The map panel: the game loop, walking, both world views and the sidebar beside them.
import { BASIC, BOSSES, TYPE } from '../game/engine.js';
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
  tickCity,
} from '../game/city.js';
import { INDIRANAGAR_BLOCK } from '../game/maps.js';
import { state, save, addCard } from '../state.js';
import { art, model } from './assets.js';
import { EFFECTS } from './cards.js';
import { drawCity, layout, tileAtPoint } from './city-view.js';
import { close, dialog, head, show } from './dialog.js';
import { $, esc, icon, toast, typeIcon } from './dom.js';
import { refreshHud } from './hud.js';
import { office } from './office.js';
import { setWinHandler, startFight } from './raid.js';

const BUILT_IN = parseMap(INDIRANAGAR_BLOCK);
const ART_SPOTS = [
  [18, 62],
  [71, 61],
  [30, 41],
]; // where loot floats over the Adventure picture, in percent

export const world = { map: BUILT_IN, city: createCity(BUILT_IN) };
const view = { zoom: 1, panX: 0, panY: 0, progress: 1, night: false, insets: [0, 0] };
const feed = [];
const canvas = $('#cityCanvas');

const bossDef = (id) => BOSSES.find((b) => b.id === id);
const inArt = () => state.viewMode === 'art';

// ---- Maps ------------------------------------------------------------------

// Switches to another map, or back to the built-in one when json is null. Throws if the map is invalid.
export function useMap(json) {
  const map = json ? parseMap(json) : BUILT_IN;
  if (json) state.customMap = json;
  else delete state.customMap;
  world.map = map;
  save();
  restart();
}

export function restart() {
  world.city = createCity(world.map);
  feed.length = 0;
  $('#demoCredit').textContent = 'Click a road to walk · drag to look around · bots race you';
  $('#mapName').textContent = world.map.name;
  $('#mapStatus').textContent = ` · ${world.city.bots.length} bot raiders`;
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  refreshWorld(true);
}

// ---- What happens in the city ----------------------------------------------

function log(text) {
  feed.unshift(text);
  feed.splice(3);
  $('#demoCredit').textContent = feed.join('  •  ');
}

function gain(item) {
  state.collected++;
  addCard(item);
  refreshHud();
  toast(`${item} collected! Added to your collection.`);
}

function handle(event) {
  const boss = event.bossId && bossDef(event.bossId).name;
  if (event.type === 'loot') {
    if (event.who === 'You') gain(event.item);
    else log(`${event.who} took ${event.item}`);
  } else if (event.type === 'raid-start') log(`${event.who} raids ${boss}`);
  else if (event.type === 'raid') log(event.won ? `${event.who} beat ${boss}!` : `${boss} beat ${event.who}`);
  else if (event.type === 'boss-return') log(`${boss} is back`);
  else if (event.type === 'arrive-boss') challenge(event.bossId);
  else if (event.type === 'arrive-place' && event.kind === 'office') office();
}

function challenge(id) {
  const boss = world.city.bosses.find((b) => b.id === id);
  if (boss.slainBy === null) return startFight(id);
  toast(`${bossDef(id).name} is cleared. Back in ${secondsUntilReturn(world.city, boss)} seconds.`);
}

// ---- Walking ---------------------------------------------------------------

function walkTo(target) {
  const { city } = world;
  const path = findPath(city, city.player, target);
  if (!path) return toast('That spot is blocked. Walk on roads, walkways or parks.');
  city.player.path = path;
  if (!path.length) arrivals(city).forEach(handle); // already standing there
}

export function keyStep(dx, dy) {
  if (inArt()) return;
  const { city } = world;
  const next = { x: city.player.x + dx, y: city.player.y + dy };
  if (isWalkable(city.map, next.x, next.y)) city.player.path = [next];
  view.panX = view.panY = 0;
}

function clickAt(x, y) {
  const { city } = world;
  const tile = tileAtPoint(canvas, city, view, x, y);
  if (!tile) return;
  // Bosses and places are taller than one tile, so a click on their top half means the tile below.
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
  const release = (e) => {
    if (!points.delete(e.pointerId)) return;
    if (e.type === 'pointerup' && !points.size && travelled <= 8) clickAt(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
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
  const nearest = loot.slice(0, 3);
  const key = [...nearest.map((l) => l.id), boss.id, boss.slainBy].join();
  if (key === shown && !force) return;
  shown = key;
  $('#nearbyList').innerHTML =
    nearest.map(lootRow).join('') ||
    '<p class="sub">Everything is taken. New loot appears within 20 seconds.</p>';
  $('#nearbyBoss').innerHTML = bossCard(boss);
  $('#artPins').innerHTML =
    nearest.map(lootBeacon).join('') + (boss.slainBy === null ? bossBeacon(boss) : '');
}

const basicOf = (item) => BASIC.find((b) => b.name === item);
const power = (type) => (type === 'heal' ? 2 : 3);

function lootRow({ id, item }) {
  const { type } = basicOf(item);
  return `<button class="object-row" data-action="${inArt() ? 'object' : 'walk-loot'}" data-id="${id}">
    <span class="object-icon">${art(item)}</span>
    <span><b>${item}</b><small class="legend-${type}">${typeIcon(type)} ${TYPE[type].label} · ${power(type)} power</small></span>
    <span class="collect">${inArt() ? 'Collect' : 'Walk'}</span></button>`;
}

function bossCard(boss) {
  const def = bossDef(boss.id);
  const cleared = boss.slainBy !== null;
  const label = inArt() ? 'Challenge boss' : 'Walk to boss';
  return `<div class="boss-preview"><div class="boss-icon">${art(def.name)}</div><div><h3>${def.name}</h3>
      <p>${cleared ? `Cleared by ${boss.slainBy}. It comes back within a minute.` : def.desc}</p>
      <div class="bossmeta"><span>${icon('heart')} ${def.hp} HP</span><span>Solo</span></div></div></div>
    <button class="primary full" data-action="${inArt() ? 'fight' : 'walk-boss'}" data-id="${boss.id}"
      ${cleared ? 'disabled' : ''}>${label} ${icon('sword')}</button>`;
}

function lootBeacon({ id, item }, i) {
  const { type } = basicOf(item);
  const [x, y] = ART_SPOTS[i];
  return `<button class="art-beacon ${type}" style="--x:${x}%;--y:${y}%" data-action="object" data-id="${id}"
      aria-label="Collect ${item}, ${TYPE[type].label}"><span class="beacon-beam"></span>
    <span class="beacon-orb">${art(item)}</span>
    <span class="beacon-label"><b>${item}</b><small>${typeIcon(type)} ${TYPE[type].label}</small></span></button>`;
}

function bossBeacon({ id }) {
  const def = bossDef(id);
  return `<button class="art-beacon boss boss-beacon" style="--x:53%;--y:32%" data-action="fight" data-id="${id}">
    <span class="beacon-orb">${art(def.name)}</span>
    <span class="beacon-label"><b>${def.name}</b><small>Boss · ${def.hp} HP</small></span></button>`;
}

function objectFound(id) {
  const loot = world.city.loot.find((l) => l.id === id);
  if (!loot || loot.takenBy !== null) return toast('Another raider took it first.');
  const { type } = basicOf(loot.item);
  show(
    'object',
    head('Object discovered', 'Add a new card to your deck!') +
      `<div class="collect-hero"><div class="card-art model-pickup">${model(loot.item)}</div><h2>${loot.item}</h2>
        <p class="legend-${type}">${typeIcon(type)} ${TYPE[type].label} ${power(type)} · Level 1</p><p>${EFFECTS[type]}</p></div>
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
  refreshWorld(true);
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
  recenter: () => Object.assign(view, { zoom: 1, panX: 0, panY: 0 }),
  'walk-loot': (id) => walkTo(world.city.loot.find((l) => l.id === id)),
  'walk-boss': (id) => walkTo(world.city.bosses.find((b) => b.id === id)),
  object: objectFound,
  claim,
};

export function startWorld(isPaused) {
  if (state.customMap) {
    try {
      world.map = parseMap(state.customMap);
    } catch (error) {
      delete state.customMap;
      toast(`Your saved map was not loaded: ${error.message}`);
    }
  }
  setNight(Boolean(state.night));
  setView(state.viewMode === 'art' ? 'art' : 'city');
  restart();
  setWinHandler((bossId) => {
    markSlain(world.city, bossId, 'You');
    refreshWorld(true);
  });
  bindPointer();
  measure();
  new ResizeObserver(measure).observe($('#worldPanel'));

  let ticked = performance.now();
  setInterval(() => {
    if (document.hidden || isPaused()) return;
    ticked = performance.now();
    // Bots carry on while a menu or raid is open. The player waits.
    tickCity(world.city, { playerActive: !dialog.name }).forEach(handle);
    refreshWorld();
  }, TICK_MS);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    if (inArt()) return;
    view.progress = calm.matches ? 1 : Math.max(0, Math.min(1, (now - ticked) / TICK_MS));
    drawCity(canvas, world.city, view);
  });
}
