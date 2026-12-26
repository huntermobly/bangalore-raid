<div align="center">

# BANGALORE RAID

**The city is jammed. Take it back.**

An anime-inspired city card-battler. Walk a small Bengaluru block, race rule-following
bots for loot, fuse cards and raid the bosses. It runs entirely offline.

<p>
  <a href="#quick-start"><img alt="Play locally" src="https://img.shields.io/badge/PLAY-LOCAL-7D55D8?style=for-the-badge"></a>
  <img alt="Vanilla JavaScript" src="https://img.shields.io/badge/JAVASCRIPT-ES%20MODULES-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="Code license Apache 2.0" src="https://img.shields.io/badge/CODE-Apache%202.0-34A853?style=for-the-badge">
</p>

<img src="docs/map.png" alt="The built-in city map with roads, parks, buildings, loot, five bosses, three bots and the player" width="100%">

[Quick start](#quick-start) · [Gameplay](#gameplay) · [The city](#the-city) · [Your own maps](docs/CUSTOM_MAPS.md) · [Architecture](docs/ARCHITECTURE.md) · [Contributing](#contributing)

</div>

## Quick start

You need Node.js 22 or later. There is nothing to install.

```bash
git clone https://github.com/huntermobly/bangalore-raid.git
cd bangalore-raid
npm start
```

Open **http://localhost:8080**.

To play without a server, run `npm run build` and double-click `dist/index.html`. Opened that way, the
game shows pictures in place of the rotating 3D models, because browsers do not let local pages load
model files.

## Gameplay

<table>
<tr>
<td align="center"><img width="110" src="src/assets/pictures/pen.png" alt="Pen attack card"><br><b>Attack</b><br>Deal damage</td>
<td align="center"><img width="110" src="src/assets/pictures/mug.png" alt="Mug shield card"><br><b>Shield</b><br>Block the next hit</td>
<td align="center"><img width="110" src="src/assets/pictures/filter_coffee.png" alt="Filter coffee healing card"><br><b>Heal</b><br>Recover health</td>
<td align="center"><img width="110" src="src/assets/pictures/raider.png" alt="Player raider"><br><b>Raider</b><br>Explore and collect</td>
</tr>
</table>

1. **Walk** the city: click a road, or use the arrow keys or WASD. Drag to look around, scroll or pinch to zoom.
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
| Losing | You keep every card and can retry |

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
`map.png` like the one above with the column and row of every tile. Edit the file, then load it. This
one is complete:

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
dependency, and it sends nothing anywhere. Progress and custom maps stay in your browser's local storage.
Automated tests fail if an external address or a location, camera or tracking API enters the source.

## Project structure

```text
src/
  index.html          Page shell and icons
  app.js              Entry point: connects the screens to the page
  state.js            Saved progress
  game/               Rules with no browser code, tested in Node
    engine.js           Cards, fusion, bosses and combat
    city.js             Map checks, pathfinding, bots, loot and boss timing, traffic
    maps.js             The built-in city
  ui/                 One module per screen, the canvas city view and the WebGL2 model renderer
  styles/  art/  assets/
scripts/              Local server and the single-file build
tests/                Combat, city and offline tests
docs/                 Architecture and map guide
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts work together.

## Testing

```bash
npm test
```

The tests cover the combat rules, map checks, pathfinding, and an hour of simulated play from several
fixed seeds, in which the bots must keep raiding with legal decks and beat every boss. They also check
the offline rules, the maps in the documentation and the build.

## Roadmap

- Connect a backend for accounts, inventories and cooperative raids.
- Add more districts and an in-game map editor.
- Add more cards, secret recipes, boss patterns and accessibility improvements.
- Validate and optimize the 3D models for mobile GPUs.
- Add automated browser tests, including less common victory and defeat states.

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
