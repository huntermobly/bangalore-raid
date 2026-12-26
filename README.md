<div align="center">

# BANGALORE RAID

**The city is jammed. Take it back.**

An anime-inspired card battler set on a Bengaluru city block. Walk the streets, race bot raiders
for loot, fuse cards and raid the bosses. It runs entirely offline.

<p>
  <a href="#works-offline"><img alt="Runs offline" src="https://img.shields.io/badge/RUNS-OFFLINE-7D55D8?style=for-the-badge"></a>
  <img alt="Vanilla JavaScript" src="https://img.shields.io/badge/JAVASCRIPT-ES%20MODULES-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="No npm dependencies" src="https://img.shields.io/badge/NPM%20DEPENDENCIES-0-2F80ED?style=for-the-badge">
  <img alt="Code license Apache 2.0" src="https://img.shields.io/badge/CODE-Apache%202.0-34A853?style=for-the-badge">
</p>

<img src="docs/screenshots/city.webp" alt="The city during a game: Bot 1 is raiding a boss at a junction, the other bots are after loot, and the player stands on the main road" width="100%">

[Quick start](#quick-start) · [How it is built](#how-it-is-built) · [Gameplay](#gameplay) · [The city](#the-city) · [Works offline](#works-offline) · [Testing](#testing) · [Roadmap](#roadmap)

</div>

## Quick start

You need Node.js 22 or later. There is nothing to install, and once you have the code you need no
internet connection.

```bash
git clone https://github.com/huntermobly/bangalore-raid.git
cd bangalore-raid
npm start
```

Open **http://localhost:8080**. The game is tested on Linux with Chromium.

To play without a server, run `npm run build` and double-click `dist/index.html`. Opened that way, the
game shows pictures in place of the rotating 3D models, because browsers do not let local pages load
model files.

## How it is built

The game is plain JavaScript, with no framework, game engine or 3D library. These are its main parts:

| Part | What it does |
| --- | --- |
| [City simulation](src/game/city.js) | Moves walkers, loot, boss timers and traffic forward in half-second steps. With a fixed seed, a whole game replays move for move |
| [Bot raiders](src/game/city.js) | Pick a target no other bot is after, take the shortest path, fuse spare cards, and fight turn by turn in the same combat engine as you |
| [Combat engine](src/game/engine.js) | Holds the cards, fusion recipes, five bosses and turn rules. A raid is plain data, so an unfinished one survives a page reload |
| [City view](src/ui/city-view.js) | Draws the map on a canvas, with zoom, touch control, day and night, and a camera that follows you |
| [3D model viewer](src/ui/model-renderer.js) | Reads glTF files and draws them with its own WebGL2 shaders, matrix maths and animation |
| [Map checker](src/game/city.js) | Refuses a custom map with mistakes or unreachable loot and bosses, and says what to fix |
| [Build](scripts/build.mjs) | Joins 17 modules into one script, so the game also opens with a double-click |

The rules in `src/game/` never touch the browser, so a test can play an hour of the game in under a
second. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts work together.

## Gameplay

<img src="docs/screenshots/raid.webp" alt="A raid against The Mosquito Queen: both health bars, the boss's next move and a hand of four cards with two selected" width="100%">

<table>
<tr>
<td align="center"><img width="110" src="src/assets/pictures/pen.png" alt="Pen attack card"><br><b>Attack</b><br>Deal damage</td>
<td align="center"><img width="110" src="src/assets/pictures/mug.png" alt="Mug shield card"><br><b>Shield</b><br>Block the next hit</td>
<td align="center"><img width="110" src="src/assets/pictures/filter_coffee.png" alt="Filter coffee healing card"><br><b>Heal</b><br>Recover health</td>
<td align="center"><img width="110" src="src/assets/pictures/raider.png" alt="Player raider"><br><b>Raider</b><br>Explore and collect</td>
</tr>
</table>

1. **Walk** the city: click a road, or hold an arrow key or WASD. Drag to look around, scroll or pinch to zoom.
2. **Collect** everyday items by walking over them. Each becomes a card.
3. **Build** a deck of exactly eight different cards.
4. **Fuse** two cards of the same level into a stronger one, up to level 3. Some pairs are secret recipes.
5. **Raid** a boss by stopping on its tile. Draw four cards, play two, and act before the boss does. It
   shows its next move, so you can block in time.
6. **Win** a reward card, and beat all four street bosses to unlock The Silk Board Jam.

| Rule | How it works |
| --- | --- |
| Health | You start each raid with 20 HP |
| Hand | Draw 4 cards, play 2 each turn |
| Matching types | +2 when both cards share a type |
| Order | Your heal and attack come first, then the boss hits for its damage minus your shield |
| Length | A raid ends as a loss after 40 turns, and you can give up at any time |
| Rewards | Each boss gives one strong card a day for a win and one level 1 card a day for a loss |
| Losing | You keep every card and can retry |

A short lesson teaches the rules on your first visit, with instructions in English, Kannada or Hindi.

### The bosses

<table>
<tr>
<td align="center" width="20%"><img src="src/assets/pictures/boss_paper_jam.png" alt="Paper Jam" width="115"><br><b>Paper Jam</b><br>25 HP</td>
<td align="center" width="20%"><img src="src/assets/pictures/boss_auto_no.png" alt="The Auto That Said No" width="115"><br><b>The Auto That Said No</b><br>25 HP</td>
<td align="center" width="20%"><img src="src/assets/pictures/boss_mosquito_queen.png" alt="The Mosquito Queen" width="115"><br><b>The Mosquito Queen</b><br>25 HP</td>
<td align="center" width="20%"><img src="src/assets/pictures/boss_foam_monster.png" alt="The Foam Monster" width="115"><br><b>The Foam Monster</b><br>50 HP, needs four level 2 cards</td>
<td align="center" width="20%"><img src="src/assets/pictures/boss_silk_board_jam.png" alt="The Silk Board Jam" width="115"><br><b>The Silk Board Jam</b><br>90 HP, needs four level 3 cards and the rest at level 2</td>
</tr>
</table>

## The city

Three bot raiders share the block with you. They follow the same rules as you do: they collect loot,
fuse cards, need a legal deck, and fight each raid turn by turn in the same combat engine. You can watch
a boss's health drop on the map while a bot fights it. Loot comes back after 20 seconds and a beaten boss
after a minute, so the city never runs out of raids.

The **Adventure** button switches to an illustrated street, where you can collect loot and challenge a
boss without walking.

| Day | Night |
| :---: | :---: |
| <img src="src/art/city-day.webp" alt="Bright anime city street" width="480"> | <img src="src/art/city-night.webp" alt="The same street lit at night" width="480"> |

### Make your own city

A city is a small text map. In **Settings** you can download the current one as `map.json`, or as a
`map.png` with the column and row of every tile, like this one:

<img src="docs/map.png" alt="The built-in city map with roads, parks, buildings, loot, five bosses, three bots and the player" width="100%">

Edit the file, then load it in **Settings**. This one is complete:

```json
{
  "name": "My block",
  "rows": [
    "####=####",
    "#pp.=...#",
    "=========",
    "#...=.~~#",
    "####=####"
  ],
  "player": { "x": 0, "y": 2 },
  "bots": [{ "x": 8, "y": 2 }],
  "loot": [{ "x": 1, "y": 1, "item": "Mug" }],
  "bosses": [{ "id": "paper", "x": 4, "y": 0 }]
}
```

`=` is road, `.` walkway, `p` park, `#` building and `~` water. See [the map guide](docs/CUSTOM_MAPS.md)
for every field.

## Works offline

Everything the game needs is in this repository. It has no map service, API key, account, tracker or npm
dependency, and it sends nothing anywhere. It collects no data about players, whether for analytics,
training AI models or anything else. Progress and custom maps stay in your browser's local storage.

To check this, disconnect from the network, then run `npm test` and `npm start`. The tests also fail if
an external address or a location, camera or tracking API enters the source.

## Testing

```bash
npm test
```

The suite takes a few seconds and covers:

- **Combat:** legal decks, turn order, shields, healing, draws and fusion.
- **City:** map checks, shortest paths, loot, boss timers and who may raid which boss.
- **Whole games:** the bots play three simulated hours. They must use legal decks, keep raiding to the end
  and beat every boss. The same seed must give the same game, move for move.
- **Offline rules:** no outside addresses, no dependencies, a picture for every card and boss, working
  sample maps and a valid build.

## Roadmap

There are two big steps ahead, each with a clear finish line.

### Co-op raids

Today one person plays against bots, and the browser owns the whole game. For co-op, a server on the
local network would own the city, the loot, each player's cards and every battle, so that several
players can fight one boss together.

**Done when** two browsers can win a raid together, a player who drops out can return mid-raid with the
same cards and health, and 1,000 simulated raids with random delays and disconnects all end with every
player seeing the same result.

### In-game map editor

Today a custom city is a text file. The editor would let you draw streets, place loot, bosses and bots,
and try the city out without leaving the game.

**Done when** a full-size 60 × 40 city can be built without touching a file, every change can be undone,
and the game never refuses a map that the editor saved.

Smaller steps: more districts, cards, secret recipes and boss patterns, better accessibility, automated
browser tests, and 3D models tuned for phones.

## Contributing

Issues, bug reports and pull requests are welcome. Fork this repository, make a focused branch, run
`npm test` and describe your changes, with screenshots for UI changes. Do not commit API keys, private
user data or unlicensed assets, and keep the game playable with no network access.

See also [programs that support open-source maintainers](docs/OPEN_SOURCE_PROGRAMS.md).

## License and acknowledgements

New original application code and project documentation: [Apache License 2.0](LICENSE).
Earlier releases were published under the [Unlicense](https://github.com/huntermobly/bangalore-raid/blob/473044cb921af4109322be922696846c241a7cd1c09db21be2a0d11fe696af45/LICENSE); existing rights in those releases are unaffected.
The supplied visual assets are **not** automatically covered by Apache License 2.0. See
[third-party notices and asset provenance](THIRD_PARTY_NOTICES.md) for scope and reuse restrictions.

<div align="center">

<img src="src/assets/pictures/raider.png" width="90" alt="Bangalore Raid player character">

**Made for the streets of Bengaluru.**

</div>
