// The demo office: three virtual rooms whose objects refill every ten minutes.
import { BASIC } from '../game/engine.js';
import { state, save, addCard } from '../state.js';
import { art } from './assets.js';
import { $, icon, toast } from './dom.js';
import { head, show } from './dialog.js';
import { refreshHud } from './hud.js';

const REFILL_MS = 10 * 60 * 1000;
const ROOMS = {
  desks: { icon: 'pen', items: ['Pen', 'Pencil', 'Scissors'] },
  meeting: { icon: 'notebook', items: ['Glass', 'Mug', 'Notebook'] },
  pantry: { icon: 'cup', items: ['Water bottle', 'Banana', 'Tea bag'] },
};
const title = (id) => id[0].toUpperCase() + id.slice(1);
let openRoom = '';

export function office() {
  show(
    'office',
    head('Demo office', 'Pick a room, or enter its code.') +
      `<div class="callout">Room codes: RAID-DESKS, RAID-MEETING, RAID-PANTRY.</div>
      <div class="code-entry"><input id="roomCode" placeholder="Enter a room code" autocomplete="off">
        <button class="primary" data-action="enter-code">Enter</button></div>
      <div class="room-grid">${Object.entries(ROOMS)
        .map(
          ([id, room]) =>
            `<button class="room" data-action="room" data-id="${id}"><span>${icon(room.icon)}</span><b>${title(id)}</b><small>3 objects</small></button>`,
        )
        .join('')}</div>
      <p class="sub">Objects refill every 10 minutes.</p>`,
    true,
  );
}

function enterCode() {
  const id = $('#roomCode')
    .value.trim()
    .toLowerCase()
    .replace(/^raid-/, '');
  if (!Object.hasOwn(ROOMS, id)) return toast('Unknown room code. Try RAID-DESKS.');
  room(id);
}

function room(id) {
  if (!Object.hasOwn(ROOMS, id)) return;
  openRoom = id;
  const { items } = ROOMS[id];
  const now = Date.now();
  if (!state.rooms[id] || now - state.rooms[id].start >= REFILL_MS) {
    state.rooms[id] = { start: now, items: [], gold: items.map(() => Math.random() < 0.1) };
    save();
  }
  const record = state.rooms[id];
  const minutes = Math.ceil((REFILL_MS - (now - record.start)) / 60000);
  const float = (name, i) =>
    record.items.includes(i)
      ? '<span class="smallpill">Collected ✓</span>'
      : `<button class="float-item" data-action="room-collect" data-id="${i}">${art(
          name,
          BASIC.find((b) => b.name === name).icon,
        )}<small>${record.gold[i] ? '✦ GOLD ' : ''}${name}</small></button>`;
  show(
    'office',
    head(title(id), 'Tap the floating objects to collect them.') +
      `<div class="room-scene"><div class="room-items">${items.map(float).join('')}</div></div>
      <p class="sub">${
        record.items.length === items.length
          ? `Room cleared. Objects refill in ${minutes} minutes.`
          : 'Gold objects give a level 2 card.'
      }</p>
      <button class="text-button" data-action="office">Back to room list</button>`,
    true,
  );
}

function collectFromRoom(index) {
  const i = Number(index);
  const record = state.rooms[openRoom];
  if (!record || record.items.includes(i)) return;
  record.items.push(i);
  const name = ROOMS[openRoom].items[i];
  addCard(name, record.gold[i] ? 2 : 1);
  refreshHud();
  room(openRoom);
  toast(name + ' added to your collection!');
}

export const actions = { office, 'enter-code': enterCode, room, 'room-collect': collectFromRoom };
