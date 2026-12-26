// Draws the offline city on a canvas. It reads city state and never changes it.
import { TILES, secondsUntilReturn } from '../game/city.js';
import { bossById, itemByName } from '../game/engine.js';
import { assetId } from './assets.js';

const PLACE_ART = {
  office: 'beacon_office',
  metro: 'beacon_metro',
  shop: 'beacon_shop',
  tea: 'tea_stall',
  eatery: 'beacon_eatery',
  monument: 'beacon_monument',
  park: 'beacon_park',
  tree: 'pink_trumpet_tree',
};
const VEHICLE_ART = { auto: 'auto_rickshaw', bus: 'city_bus' };
const TYPE_GLOW = { attack: '#ff83a6', shield: '#67caff', heal: '#68f8a6' };
const YOU = '#ffe16b';
const BOT_COLOURS = ['#ff9d87', '#7ac7ff', '#9cf0a0', '#ffc36b', '#d7a2ff', '#ffa6d6'];
const ROOFS = ['#e6a98a', '#d98f86', '#93b5cc', '#c4b3de', '#a9c5a2', '#e3cc92', '#d9b7a3'];
const DAY = {
  void: '#6f66a0',
  road: '#565b69',
  mark: '#f0dc82',
  walk: '#e2d3ad',
  park: '#8cc27a',
  water: '#4f9fcb',
  edge: '#0000001c',
};
const NIGHT = {
  void: '#17152e',
  road: '#2c3044',
  mark: '#9d8f55',
  walk: '#5b5468',
  park: '#2f5a48',
  water: '#234f77',
  edge: '#00000040',
};

// Picture sizes in tiles. They stand on their tile and reach above it.
const BOSS_SIZE = 1.6;
const PLACE_SIZE = 1.2;
const TREE_SIZE = 1.35;
const FOOT = 0.94; // where a picture's bottom edge is, from the top of its tile

const glowOf = (item) => TYPE_GLOW[itemByName(item).type];
const botColour = (i) => BOT_COLOURS[i % BOT_COLOURS.length];
// A stable pseudo-random number per tile, so every building keeps its look.
const hash = (x, y) => (Math.imul(x + 11, 73856093) ^ Math.imul(y + 7, 19349663)) >>> 0;

// ---- Pictures --------------------------------------------------------------

const pictures = new Map();
let artOff = false;
function picture(id) {
  if (!id || artOff) return null;
  if (!pictures.has(id)) {
    const image = new Image();
    image.src = `assets/pictures/${id}.png`;
    pictures.set(id, image);
  }
  const image = pictures.get(id);
  return image.complete && image.naturalWidth ? image : null;
}
// Resolves when every picture the map needs has loaded (or failed), for exporting a complete image.
function loadPictures(map) {
  const ids = ['raider', ...map.places.map((p) => PLACE_ART[p.kind])];
  ids.push(...map.loot.map((l) => assetId(l.item)), ...map.bosses.map((b) => assetId(bossById(b.id).name)));
  return Promise.all(
    [...new Set(ids)].filter(Boolean).map((id) => {
      picture(id);
      return pictures
        .get(id)
        .decode()
        .catch(() => {});
    }),
  );
}
// The source art is 512px, so keep small copies instead of rescaling it every frame. There are only
// a few sizes, each a half larger than the last, so zooming does not make new copies all the time.
const sprites = new Map();
function sprite(id, size, ratio) {
  const image = picture(id);
  if (!image) return null;
  const px = Math.round(16 * 1.5 ** Math.max(0, Math.ceil(Math.log((size * ratio) / 16) / Math.log(1.5))));
  const key = id + '@' + px;
  if (sprites.has(key)) return sprites.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  // Beacon art is mostly a tall light beam: show only the sign at its foot.
  const [left, top, part] = id.startsWith('beacon_') ? [0.305, 0.585, 0.39] : [0, 0, 1];
  const full = image.naturalWidth;
  ctx.drawImage(image, left * full, top * full, part * full, part * full, 0, 0, px, px);
  sprites.set(key, canvas);
  return canvas;
}

// ---- Camera ----------------------------------------------------------------

const READABLE_TILE = 28; // below this, start closer in instead of showing the whole map
const CLOSE_UP_TILE = 38;
const LARGEST_TILE = 110;

const glide = (mover, progress) => ({
  x: mover.fromX + (mover.x - mover.fromX) * progress,
  y: mover.fromY + (mover.y - mover.fromY) * progress,
});

// Works out tile size and map offset. Zooming out stops when the whole map fits. When it does not
// fit, the camera follows the player, and panX/panY shift it while someone is dragging.
export function layout(canvas, city, view) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const { map, player } = city;
  const [top, bottom] = view.insets;
  const room = Math.max(1, h - top - bottom);
  const fit = Math.max(6, Math.floor(Math.min(w / map.w, room / map.h)));
  const normal = fit >= READABLE_TILE ? fit : CLOSE_UP_TILE;
  const zoom = Math.min(LARGEST_TILE / normal, Math.max(fit / normal, view.zoom));
  const ts = Math.round(normal * zoom);
  const focus = glide(player, view.playerStep);
  const place = (start, size, extent, centre, pan) => {
    const slack = 140; // lets people pull map edges out from under the buttons
    const fits = extent <= size;
    const middle = start + (size - extent) / 2;
    const near = fits ? middle : start;
    const far = fits ? middle : start + size - extent;
    const follow = fits ? middle : Math.min(near, Math.max(far, start + size / 2 - centre * ts));
    const offset = Math.min(near + slack, Math.max(far - slack, follow + pan));
    return [Math.round(offset), offset - follow];
  };
  const [ox, panX] = place(0, w, ts * map.w, focus.x + 0.5, view.panX);
  const [oy, panY] = place(top, room, ts * map.h, focus.y + 0.5, view.panY);
  return { w, h, ts, ox, oy, zoom, panX, panY };
}

// The tile somebody means by clicking at a point. Bosses and landmarks are taller than their tile,
// so a click on such a picture means the tile it stands on.
export function tileAtPoint(canvas, city, view, clientX, clientY) {
  const box = canvas.getBoundingClientRect();
  const { ts, ox, oy } = layout(canvas, city, view);
  const x = (clientX - box.left - ox) / ts;
  const y = (clientY - box.top - oy) / ts;
  if (x < 0 || y < 0 || x >= city.map.w || y >= city.map.h) return null;
  const covers = (thing, size) =>
    Math.abs(x - thing.x - 0.5) < size * 0.375 && y < thing.y + 1 && y > thing.y + FOOT - size;
  const signs = city.map.places.filter((place) => place.kind !== 'tree');
  return (
    city.bosses.find((boss) => covers(boss, BOSS_SIZE)) ||
    signs.find((place) => covers(place, PLACE_SIZE)) || { x: Math.floor(x), y: Math.floor(y) }
  );
}

// ---- Ground ----------------------------------------------------------------

// The ground never changes, so it is painted once per map, tile size and lighting. Rows get one
// spare tile on top because buildings rise above their own row.
let ground = {};
function groundImage(map, ts, ratio, night) {
  const key = [ts, ratio, night].join();
  if (ground.map === map && ground.key === key) return ground.canvas;
  const width = map.w * ts;
  const height = (map.h + 1) * ts;
  if (width * height * ratio * ratio > 12e6) return null; // too big to keep: paint it directly
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  drawGround(ctx, map, { ts, ox: 0, oy: ts, w: width, h: height }, night);
  ground = { map, key, canvas };
  return canvas;
}

function drawGround(ctx, map, L, night) {
  const c = night ? NIGHT : DAY;
  const { ts, ox, oy } = L;
  const at = (x, y) => map.rows[y]?.[x];
  const firstX = Math.max(0, Math.floor(-ox / ts));
  const lastX = Math.min(map.w - 1, Math.floor((L.w - ox) / ts));
  const firstY = Math.max(0, Math.floor(-oy / ts));
  const lastY = Math.min(map.h - 1, Math.floor((L.h - oy) / ts) + 1);
  const edge = Math.max(1, ts * 0.05);

  for (let y = firstY; y <= lastY; y++) {
    for (let x = firstX; x <= lastX; x++) {
      const px = ox + x * ts;
      const py = oy + y * ts;
      const tile = at(x, y);
      const seed = hash(x, y);
      if (tile === TILES.BUILDING) {
        drawBuilding(ctx, map, x, y, px, py, ts, night, c);
        continue;
      }
      ctx.fillStyle = { [TILES.ROAD]: c.road, [TILES.PARK]: c.park, [TILES.WATER]: c.water }[tile] || c.walk;
      ctx.fillRect(px, py, ts, ts);
      if (tile === TILES.ROAD) {
        const across = at(x - 1, y) === TILES.ROAD && at(x + 1, y) === TILES.ROAD;
        const down = at(x, y - 1) === TILES.ROAD && at(x, y + 1) === TILES.ROAD;
        ctx.fillStyle = c.mark;
        const line = Math.max(1, ts * 0.05);
        if (across && !down) ctx.fillRect(px + ts * 0.25, py + ts / 2 - line / 2, ts * 0.5, line);
        if (down && !across) ctx.fillRect(px + ts / 2 - line / 2, py + ts * 0.25, line, ts * 0.5);
        // Kerbs where the road meets anything else.
        ctx.fillStyle = night ? '#6d6880' : '#cfc6b4';
        if (at(x, y - 1) !== TILES.ROAD) ctx.fillRect(px, py, ts, edge);
        if (at(x, y + 1) !== TILES.ROAD) ctx.fillRect(px, py + ts - edge, ts, edge);
        if (at(x - 1, y) !== TILES.ROAD) ctx.fillRect(px, py, edge, ts);
        if (at(x + 1, y) !== TILES.ROAD) ctx.fillRect(px + ts - edge, py, edge, ts);
      } else if (tile === TILES.PARK) {
        ctx.fillStyle = night ? '#3b6d55' : '#a5d391';
        for (let i = 0; i < 3; i++) {
          const gx = ((seed >>> (i * 5)) % 80) / 100 + 0.1;
          const gy = ((seed >>> (i * 4 + 3)) % 80) / 100 + 0.1;
          ctx.fillRect(px + gx * ts, py + gy * ts, ts * 0.07, ts * 0.07);
        }
      } else if (tile === TILES.WATER) {
        ctx.strokeStyle = night ? '#ffffff26' : '#ffffff66';
        ctx.lineWidth = Math.max(1, ts * 0.04);
        const wx = px + ts * (0.15 + (seed % 30) / 100);
        const wy = py + ts * (0.35 + (seed % 40) / 100);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + ts * 0.12, wy - ts * 0.1, wx + ts * 0.25, wy);
        ctx.quadraticCurveTo(wx + ts * 0.37, wy + ts * 0.1, wx + ts * 0.5, wy);
        ctx.stroke();
      } else {
        ctx.strokeStyle = c.edge;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
      }
    }
  }
}

function drawBuilding(ctx, map, x, y, px, py, ts, night, c) {
  // Side-by-side pairs share a roof, so blocks read as buildings of different widths.
  const pair = x - (x % 2);
  const joined = (other) => other - (other % 2) === pair && map.rows[y][other] === TILES.BUILDING;
  const seed = hash(pair, y);
  const rise = ts * (0.14 + 0.07 * (seed % 3));
  const gapLeft = joined(x - 1) ? 0 : ts * 0.05;
  const gapRight = joined(x + 1) ? 0 : ts * 0.05;
  const left = px + gapLeft;
  const width = ts - gapLeft - gapRight;

  ctx.fillStyle = c.walk;
  ctx.fillRect(px, py, ts, ts);
  // Front wall, then the roof lifted above it.
  ctx.fillStyle = ROOFS[seed % ROOFS.length];
  ctx.fillRect(left, py - rise * 0.6, width, ts * 0.98 + rise * 0.6);
  ctx.fillStyle = night ? '#100c2ab8' : '#3a245033';
  ctx.fillRect(left, py + ts * 0.62 - rise * 0.2, width, ts * 0.36 + rise * 0.2);
  if (night) {
    ctx.fillStyle = '#14103299';
    ctx.fillRect(left, py - rise * 0.6, width, ts * 0.62 + rise * 0.4);
  }
  ctx.fillStyle = night ? '#ffffff14' : '#ffffff4d';
  ctx.fillRect(left, py - rise * 0.6, width, Math.max(1, ts * 0.06));
  if (ts < 14) return;

  const own = hash(x, y);
  for (let i = 0; i < 2; i++) {
    const lit = (own >>> (i + 3)) % 3 !== 0;
    ctx.fillStyle = night ? (lit ? '#ffd98a' : '#3a3560') : '#fff6dccc';
    ctx.fillRect(px + ts * (0.22 + 0.36 * i), py + ts * 0.7, ts * 0.17, ts * 0.17);
  }
  // Rooftop water tanks and solar panels, a Bengaluru skyline staple.
  if (own % 5 === 0) disc(ctx, px + ts * 0.62, py + ts * 0.24, ts * 0.13, night ? '#0b0a18' : '#33303f');
  else if (own % 5 === 1) {
    ctx.fillStyle = night ? '#24386b' : '#476bb0';
    ctx.fillRect(px + ts * 0.25, py + ts * 0.12, ts * 0.42, ts * 0.24);
  }
}

// ---- Things on the ground --------------------------------------------------

function disc(ctx, x, y, radius, fill, stroke, lineWidth = 2) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!stroke) return;
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}
function tag(ctx, text, x, y, size, fill, colour) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + size * 0.9;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - size * 0.75, width, size * 1.5, size * 0.5);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#2b1d42';
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y + size * 0.06);
}
// Stands a picture on its tile, feet near the bottom edge. Falls back to a dot until the art loads.
function stand(ctx, id, x, y, size, L, fallback = '#fff') {
  const art = sprite(id, size, L.ratio);
  const top = y + (FOOT - 0.5) * L.ts - size;
  if (art) ctx.drawImage(art, x - size / 2, top, size, size);
  else disc(ctx, x, y, L.ts * 0.28, fallback, '#2b1d42', 1);
}

function drawThings(ctx, city, L, { cityStep, playerStep }) {
  const { ts, ox, oy } = L;
  const centre = (p) => [ox + (p.x + 0.5) * ts, oy + (p.y + 0.5) * ts];
  const textSize = Math.max(9, Math.min(15, Math.round(ts * 0.27)));

  for (const place of city.map.places) {
    const [x, y] = centre(place);
    const size = place.kind === 'tree' ? TREE_SIZE : PLACE_SIZE;
    stand(ctx, PLACE_ART[place.kind], x, y, ts * size, L, '#c9b6e0');
    if (place.name && ts >= 30) tag(ctx, place.name, x, y + ts * 0.5, textSize - 1, '#4b3a78', '#fff');
  }

  for (const p of city.player.path) {
    const [x, y] = centre(p);
    disc(ctx, x, y, Math.max(2, ts * 0.09), YOU, '#5b4312', 1);
  }

  for (const loot of city.loot) {
    if (loot.takenBy !== null) continue;
    const [x, y] = centre(loot);
    const glow = glowOf(loot.item);
    disc(ctx, x, y, ts * 0.42, glow + '55', glow, Math.max(1.5, ts * 0.05));
    const size = ts * 0.78;
    const art = sprite(assetId(loot.item), size, L.ratio);
    if (art) ctx.drawImage(art, x - size / 2, y - size / 2, size, size);
  }

  for (const vehicle of city.vehicles) {
    const [x, y] = centre(glide(vehicle, cityStep));
    stand(ctx, VEHICLE_ART[vehicle.kind], x, y, ts * (vehicle.kind === 'bus' ? 1.25 : 1), L, '#f6c945');
  }

  for (const boss of city.bosses) {
    const def = bossById(boss.id);
    const [x, y] = centre(boss);
    const gone = boss.slainBy !== null;
    const raider = city.bots.find((b) => b.raid?.bossId === boss.id);
    ctx.globalAlpha = gone ? 0.35 : 1;
    disc(ctx, x, y + ts * 0.2, ts * 0.55, gone ? '#7ee3a855' : '#ff5f7a55', gone ? '#7ee3a8' : '#ff5f7a');
    stand(ctx, assetId(def.name), x, y, ts * BOSS_SIZE, L, '#ff5f7a');
    ctx.globalAlpha = 1;
    if (ts < 18) continue;
    const label = (text, fill, colour) => tag(ctx, text, x, y + ts * 0.62, textSize, fill, colour);
    if (gone) label(`${boss.slainBy} won · ${secondsUntilReturn(city, boss)}s`, '#1f5140', '#d8ffe9');
    else if (raider) {
      label(`${raider.name} raiding · ${raider.raid.battle.bossHP}/${def.hp}`, '#7a1f3d', '#ffe3ea');
    } else label(def.name.replace(/^The /, ''), '#4a1830', '#ffd9e2');
  }

  const people = city.bots.map((bot, i) => [bot.name, botColour(i), glide(bot, cityStep)]);
  people.push(['You', YOU, glide(city.player, playerStep)]);
  for (const [name, colour, at] of people) {
    const [x, y] = centre(at);
    disc(ctx, x, y + ts * 0.34, ts * 0.3, colour + 'aa', colour, Math.max(1.5, ts * 0.06));
    stand(ctx, 'raider', x, y, ts * 1.2, L, colour);
    tag(ctx, name, x, y - ts * 0.82, textSize, colour, '#2b1d42');
  }
}

// ---- Public drawing calls --------------------------------------------------

export function drawCity(canvas, city, view) {
  const L = layout(canvas, city, view);
  if (!L.w || !L.h) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(L.w * ratio);
  const height = Math.round(L.h * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = (view.night ? NIGHT : DAY).void;
  ctx.fillRect(0, 0, L.w, L.h);
  const { map } = city;
  const image = groundImage(map, L.ts, ratio, view.night);
  if (image) ctx.drawImage(image, L.ox, L.oy - L.ts, map.w * L.ts, (map.h + 1) * L.ts);
  else drawGround(ctx, map, L, view.night);
  drawThings(ctx, city, { ...L, ratio }, view);
}

// Draws a whole map with coordinates and an index of everything on it, for checking and planning
// edits. Returns a canvas. Without art, plain markers stand in for the pictures.
export async function drawMapSheet(map, withArt = true) {
  if (withArt) await loadPictures(map);
  const ts = 60;
  const left = 46;
  const top = 104;
  const side = 470;
  const line = 25;
  const index = [
    ['h', 'Start points'],
    ['t', 'You', map.player, YOU],
    ...map.bots.map((b, i) => ['t', 'Bot ' + (i + 1), b, botColour(i)]),
    ['h', 'Bosses'],
    ...map.bosses.map((b) => ['t', `${bossById(b.id).name}  (${b.id})`, b, '#ff5f7a']),
    ['h', 'Loot'],
    ...map.loot.map((l) => ['t', l.item, l, glowOf(l.item)]),
    ['h', 'Places'],
    ...map.places.filter((p) => p.name).map((p) => ['t', p.name, p, '#c9b6e0']),
  ];
  const canvas = document.createElement('canvas');
  canvas.width = left + ts * map.w + side;
  canvas.height = top + Math.max(ts * map.h + 86, index.length * line + 40);
  const ctx = canvas.getContext('2d');
  const write = (text, x, y, size, colour, align = 'left', weight = 'bold') => {
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
  };
  ctx.fillStyle = '#fbf5ff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  write(map.name, left, 32, 30, '#382454');
  write(
    `${map.w} × ${map.h} tiles. Positions are (column, row), counted from 0.`,
    left,
    62,
    16,
    '#665579',
    'left',
    'normal',
  );

  const L = { ts, ox: left, oy: top, w: canvas.width, h: canvas.height, ratio: 1 };
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, ts * map.w, ts * map.h);
  ctx.clip();
  drawGround(ctx, map, L, false);
  ctx.restore();
  ctx.strokeStyle = '#2b1d4233';
  ctx.lineWidth = 1;
  for (let x = 0; x <= map.w; x++) ctx.strokeRect(left + x * ts, top, 0, ts * map.h);
  for (let y = 0; y <= map.h; y++) ctx.strokeRect(left, top + y * ts, ts * map.w, 0);
  for (let x = 0; x < map.w; x++) write(x, left + (x + 0.5) * ts, top - 14, 16, '#382454', 'center');
  for (let y = 0; y < map.h; y++) write(y, left - 22, top + (y + 0.5) * ts, 16, '#382454', 'center');
  // Everything stands at its starting position, whatever has happened in the current game.
  artOff = !withArt;
  const start = (p) => ({ ...p, fromX: p.x, fromY: p.y, path: [], raid: null, slainBy: null, takenBy: null });
  drawThings(
    ctx,
    {
      map,
      tick: 0,
      vehicles: [],
      player: start(map.player),
      bots: map.bots.map((b, i) => ({ ...start(b), name: 'Bot ' + (i + 1) })),
      loot: map.loot.map(start),
      bosses: map.bosses.map(start),
    },
    L,
    { cityStep: 1, playerStep: 1 },
  );
  artOff = false;

  const keyY = top + ts * map.h + 44;
  const swatches = [
    ['=', 'road', DAY.road],
    ['.', 'walkway', DAY.walk],
    ['p', 'park', DAY.park],
    ['#', 'building (blocked)', ROOFS[0]],
    ['~', 'water (blocked)', DAY.water],
  ];
  let keyX = left;
  for (const [char, meaning, colour] of swatches) {
    ctx.fillStyle = colour;
    ctx.fillRect(keyX, keyY - 13, 26, 26);
    ctx.strokeRect(keyX, keyY - 13, 26, 26);
    write(char, keyX + 13, keyY, 18, char === '=' ? '#fff' : '#2b1d42', 'center');
    write(meaning, keyX + 36, keyY, 17, '#382454', 'left', 'normal');
    keyX += 76 + ctx.measureText(meaning).width;
  }

  const sideX = left + ts * map.w + 34;
  index.forEach(([kind, text, at, colour], i) => {
    const y = top + i * line;
    if (kind === 'h') return write(text, sideX, y + 4, 19, '#7a3f8f');
    disc(ctx, sideX + 8, y, 7, colour, '#2b1d42', 1);
    write(text, sideX + 26, y, 16, '#382454', 'left', 'normal');
    write(`(${at.x}, ${at.y})`, canvas.width - 24, y, 16, '#382454', 'right');
  });
  return canvas;
}
