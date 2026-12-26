// Settings: logging out, loading, saving and drawing the city map, and resetting progress.
import { mapToJSON } from '../game/city.js';
import { state } from '../state.js';
import { drawMapSheet } from './city-view.js';
import { head, show } from './dialog.js';
import { esc, toast } from './dom.js';
import { login } from './login.js';
import { useMap, world } from './world.js';

function settings() {
  show(
    'settings',
    head('Settings', 'Make the world yours.') +
      `<div class="callout">Everything runs in this browser. The game needs no internet or key, and your account stays here.</div>
      <h3>Player</h3>
      <div class="map-files"><p>Logged in as <b>${esc(login.name)}</b></p>
        <button class="chip" data-action="log-out">Log out</button></div>
      <h3>City map</h3>
      <p class="sub">Playing on <b>${esc(world.map.name)}</b> (${state.customMap ? 'your map' : 'built in'}).
        To make your own, download the map, edit the file, then load it here. The picture shows the column and row of every tile.</p>
      <div class="map-files"><button class="chip" data-action="download-map">Download map.json</button>
        <button class="chip" data-action="download-picture">Download map.png</button></div>
      <label for="mapFile">Load your own map (.json)</label>
      <input id="mapFile" type="file" accept=".json,application/json">
      ${state.customMap ? '<button class="chip" data-action="built-in-map">Go back to the built-in map</button>' : ''}
      <h3>Game</h3>
      <div class="map-files"><button class="chip" data-action="tutorial">Replay first-time tutorial</button></div>
      <button class="text-button" data-action="reset-confirm">Reset game progress</button>`,
    true,
  );
}

export async function loadMapFile(file) {
  if (!file) return;
  try {
    useMap(JSON.parse(await file.text()));
    settings();
    toast(`Loaded map: ${world.map.name}`);
  } catch (error) {
    toast(`Map not loaded: ${error.message}`);
  }
}

function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

async function downloadPicture() {
  const toBlob = (canvas) => new Promise((done) => canvas.toBlob(done, 'image/png'));
  let blob;
  try {
    blob = await toBlob(await drawMapSheet(world.map));
  } catch {
    // Browsers block exporting local pictures from a page opened by double-click, so use plain markers.
    blob = await toBlob(await drawMapSheet(world.map, false));
  }
  download(blob, 'map.png');
}

const confirmReset = () =>
  show(
    'reset',
    head(
      'Reset progress?',
      'This removes your collection, fusions, raid wins and XP. Your account and custom map are kept.',
    ) +
      `<button class="primary full" data-action="reset">Reset local progress</button>
      <button class="text-button" data-action="settings">Cancel</button>`,
    true,
  );

export const actions = {
  settings,
  'download-map': () => download(new Blob([mapToJSON(world.map)], { type: 'application/json' }), 'map.json'),
  'download-picture': downloadPicture,
  'built-in-map': () => {
    useMap(null);
    settings();
    toast('Built-in city restored.');
  },
  'reset-confirm': confirmReset,
};
