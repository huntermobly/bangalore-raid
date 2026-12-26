// The game must work with no internet, and must never send anything anywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMap } from '../src/game/city.js';
import { BASIC, BOSSES, RECIPES } from '../src/game/engine.js';
import { ASSETS, assetId } from '../src/ui/assets.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');
const sources = readdirSync(join(root, 'src'), { recursive: true })
  .filter((file) => /\.(js|html|css)$/.test(file))
  .map((file) => join('src', file));

test('the source has no external address, map service, camera or tracking API', () => {
  const banned = [
    /\b(https?|wss?):\/\//i,
    /["'(]\/\/\w/,
    /mappls|mapbox|googleapis/i,
    /geolocation|getUserMedia|mediaDevices|BarcodeDetector/,
    /XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|importScripts/,
  ];
  assert.ok(sources.length > 15);
  for (const file of sources) {
    for (const pattern of banned) assert.doesNotMatch(read(file), pattern, file);
  }
});

test('the only fetch loads a model that ships with the game', () => {
  const calls = sources.flatMap((file) => read(file).match(/\bfetch\([^)]*/g) || []);
  assert.deepEqual(calls, ["fetch('assets/models/' + id + '.glb'"]);
});

test('every item, recipe, boss and model has its files', () => {
  const stored = (path) => existsSync(join(root, 'src/assets', path));
  for (const { name } of [...BASIC, ...RECIPES, ...BOSSES]) {
    for (const title of [name, 'Super ' + name, 'Ultra ' + name]) {
      assert.ok(stored(`pictures/${assetId(title)}.png`), title);
    }
  }
  for (const { id } of ASSETS) assert.ok(stored(`pictures/${id}.png`) && stored(`models/${id}.glb`), id);
});

test('the package needs nothing from npm', () => {
  const { dependencies, devDependencies } = JSON.parse(read('package.json'));
  assert.deepEqual([dependencies, devDependencies], [undefined, undefined]);
});

test('every map in the documentation loads', () => {
  for (const file of ['README.md', 'docs/CUSTOM_MAPS.md']) {
    const maps = [...read(file).matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
    assert.ok(maps.length, `${file} has a sample map`);
    maps.forEach(parseMap);
  }
});

test('the build is one valid script, and never clears a folder with other files', () => {
  const out = mkdtempSync(join(tmpdir(), 'bangalore-raid-'));
  const build = () => execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), out], { stdio: 'pipe' });
  try {
    writeFileSync(join(out, 'my-notes.txt'), 'keep me');
    assert.throws(build, /already holds other files/);
    rmSync(join(out, 'my-notes.txt'));
    build();
    execFileSync(process.execPath, ['--check', join(out, 'app.js')]);
    assert.doesNotMatch(readFileSync(join(out, 'app.js'), 'utf8'), /^\s*(import|export)\b/m);
    assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /<script src="app\.js"><\/script>/);
    writeFileSync(join(out, 'my-notes.txt'), 'keep me');
    build();
    assert.ok(existsSync(join(out, 'my-notes.txt')), 'building again replaces only the game');
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
