// Builds dist/: the same game with its modules joined into one classic script, so it can be opened
// by double-clicking index.html. (Browsers refuse to load ES modules on file:// pages.)
// The source uses a small, regular subset of module syntax. Anything else stops the build.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const src = join(root, 'src');
const out = resolve(process.argv[2] || join(root, 'dist'));
const folders = ['art', 'assets', 'styles'];
const moduleTag = '<script type="module" src="app.js"></script>';
const classicTag = '<script src="app.js"></script>';

const bundled = new Map(); // file -> wrapped code, dependencies first
const idOf = (file) => 'mod_' + relative(src, file).replace(/\W/g, '_');

function add(file, importers = []) {
  const name = relative(src, file);
  if (bundled.has(file)) return;
  if (importers.includes(file)) throw Error(`Circular import through ${name}`);
  const exported = [];
  const code = readFileSync(file, 'utf8')
    .replace(/^import (?:(\{[^}]*\}) from )?'(\.[^']+)';$/gm, (_, names, from) => {
      const target = resolve(dirname(file), from);
      add(target, [...importers, file]);
      return names ? `const ${names.replace(/(\w+) as (\w+)/g, '$1: $2')} = ${idOf(target)};` : '';
    })
    .replace(/^export (?=(?:async )?(?:function|class|const) ([\w$]+))/gm, (_, symbol) => {
      exported.push(symbol);
      return '';
    });
  const leftover = code.match(/^(import|export)\b.*/m);
  if (leftover) throw Error(`${name}: the build does not support "${leftover[0]}"`);
  bundled.set(file, `const ${idOf(file)} = (() => {\n${code}\nreturn { ${exported.join(', ')} };\n})();`);
}

add(join(src, 'app.js'));
const page = readFileSync(join(src, 'index.html'), 'utf8');
if (!page.includes(moduleTag)) throw Error('index.html: the app script tag has changed');

// Only an empty folder or an earlier build is replaced, so a wrong path cannot delete anything else.
const oldPage = join(out, 'index.html');
const isEarlierBuild = existsSync(oldPage) && readFileSync(oldPage, 'utf8').includes(classicTag);
if (existsSync(out) && readdirSync(out).length && !isEarlierBuild) {
  console.error(`${out} already holds other files. Choose a new or empty folder.`);
  process.exit(1);
}
for (const name of [...folders, 'app.js', 'index.html']) {
  rmSync(join(out, name), { recursive: true, force: true });
}
mkdirSync(out, { recursive: true });
for (const folder of folders) cpSync(join(src, folder), join(out, folder), { recursive: true });
writeFileSync(join(out, 'app.js'), `(() => {\n'use strict';\n${[...bundled.values()].join('\n')}\n})();\n`);
writeFileSync(join(out, 'index.html'), page.replace(moduleTag, classicTag));
console.log(
  `Built ${bundled.size} modules into ${relative(process.cwd(), out) || out}. Open index.html to play.`,
);
