// The demo office: three virtual rooms whose objects refill every ten minutes.
import { state, save } from '../state.js';
import { art } from './assets.js';
import { head, show } from './dialog.js';
import { $, capital, icon, toast } from './dom.js';
import { gain } from './hud.js';

const REFILL_MS = 10 * 60 * 1000;
const GOLD_CHANCE = 0.1; // a gold object gives a level 2 card
const ROOMS = {
  desks: { icon: 'pen', items: ['Pen', 'Pencil', 'Scissors', 'Keyboard'] },
  meeting: { icon: 'notebook', items: ['Glass', 'Mug', 'Notebook'] },
  pantry: { icon: 'cup', items: ['Water bottle', 'Banana', 'Tea bag'] },
};
let openRoom = '';

export function office() {
  const button = ([id, { icon: sign, items }]) =>
    `<button class="room" data-action="room" data-id="${id}"><span>${icon(sign)}</span>
      <b>${capital(id)}</b><small>${items.length} objects</small></button>`;
  show(
    'office',
    head('Demo office', 'Pick a room, or enter its code.') +
      `<div class="callout">Room codes: RAID-DESKS, RAID-MEETING, RAID-PANTRY.</div>
      <form class="code-entry" data-submit="enter-code">
        <input id="roomCode" placeholder="Enter a room code" aria-label="Room code" autocomplete="off">
        <button class="primary">Enter</button></form>
      <div class="room-grid">${Object.entries(ROOMS).map(button).join('')}</div>
      <p class="sub">Objects refill every 10 minutes.</p>`,
    true,
  );
}

function enterCode() {
  const code = $('#roomCode').value.trim().toLowerCase();
  const id = code.replace(/^raid-/, '');
  if (!Object.hasOwn(ROOMS, id)) return toast('Unknown room code. Try RAID-DESKS.');
  room(id);
}

function room(id) {
  openRoom = id;
  const { items } = ROOMS[id];
  const now = Date.now();
  if (!state.rooms[id] || now - state.rooms[id].start >= REFILL_MS) {
    state.rooms[id] = { start: now, items: [], gold: items.map(() => Math.random() < GOLD_CHANCE) };
    save();
  }
  const { start, items: collected, gold } = state.rooms[id];
  const minutes = Math.ceil((start + REFILL_MS - now) / 60000);
  const object = (name, i) => {
    const taken = collected.includes(i);
    const label = taken ? `${name} ✓` : `${gold[i] ? '✦ GOLD ' : ''}${name}`;
    return `<button class="float-item" data-action="room-collect" data-id="${i}" ${taken ? 'disabled' : ''}>
      ${art(name)}<small>${label}</small></button>`;
  };
  show(
    'room',
    head(capital(id), 'Tap the floating objects to collect them.') +
      `<div class="room-scene">${items.map(object).join('')}</div>
      <p class="sub">${
        collected.length === items.length
          ? `Room cleared. Objects refill in ${minutes} minute${minutes === 1 ? '' : 's'}.`
          : 'Gold objects give a level 2 card.'
      }</p>
      <button class="text-button" data-action="office">Back to room list</button>`,
    true,
  );
}

function collectFromRoom(index) {
  const i = Number(index);
  const record = state.rooms[openRoom];
  record.items.push(i);
  gain(ROOMS[openRoom].items[i], record.gold[i] ? 2 : 1);
  room(openRoom);
}

export const actions = { office, 'enter-code': enterCode, room, 'room-collect': collectFromRoom };
