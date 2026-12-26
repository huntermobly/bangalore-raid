<div align="center">

# BANGALORE RAID

**The city is jammed. Take it back.**

An anime-inspired card battler set on a Bengaluru city block. Walk the streets, race bot raiders
for loot, fuse cards, and raid bosses that get tougher with every level. It runs entirely offline.

<p>
  <a href="#works-offline"><img alt="Runs offline" src="https://img.shields.io/badge/RUNS-OFFLINE-7D55D8?style=for-the-badge"></a>
  <img alt="Vanilla JavaScript" src="https://img.shields.io/badge/JAVASCRIPT-ES%20MODULES-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="No npm dependencies" src="https://img.shields.io/badge/NPM%20DEPENDENCIES-0-2F80ED?style=for-the-badge">
  <img alt="Code license Apache 2.0" src="https://img.shields.io/badge/CODE-Apache%202.0-34A853?style=for-the-badge">
</p>

<img src="docs/screenshots/city.webp" alt="The city during a game: Bot 1 is raiding a boss at a junction, the other bots are after loot, and the player, at level 3, stands on the main road" width="100%">

[Quick start](#quick-start) · [How it is built](#how-it-is-built) · [Gameplay](#gameplay) · [The city](#the-city) · [Players](#players-and-progress) · [Works offline](#works-offline) · [Testing](#testing) · [Roadmap](#roadmap)

</div>

## Quick start

You need Node.js 22 or later. There is nothing to install, and once you have the code you need no
internet connection.

```bash
git clone https://github.com/huntermobly/bangalore-raid.git
cd bangalore-raid
npm start
```

Open **http://localhost:8080** and sign up with a username and a password of at least 8 characters. Both stay
in your browser. A short lesson then shows you how to play.

To use another port, run `PORT=8081 npm start`. The game is tested in Chromium on Linux, at desktop and phone
screen sizes.

To play without a server, run `npm run build` and double-click `dist/index.html`. Opened that way, the
game shows pictures in place of the rotating 3D models, because browsers do not let local pages load
model files.

## How it is built

The game is plain JavaScript, with no framework, game engine or 3D library. These are its main parts:

| Part | What it does |
| --- | --- |
| [City simulation](src/game/city.js) | Moves bots and traffic step by step, and keeps the loot and boss timers. The player has a separate clock, so a click or key press answers at once. With a fixed seed, a whole game replays move for move |
| [Bot raiders](src/game/city.js) | Pick a target no other bot is after, take the shortest path, fuse spare cards, and fight turn by turn in the same combat engine as you |
| [Combat engine](src/game/engine.js) | Holds 21 items, 13 fusion recipes, five bosses and the turn rules. A raid is plain data, so an unfinished one survives a page reload |
| [Adventure street](src/ui/adventure.js) | Walks the camera along 30 objects to the last boss. The style sheet draws size, place and blur from one number |
| [City view](src/ui/city-view.js) | Draws the map on a canvas, with zoom, touch control, day and night, and a camera that follows you |
| [3D model viewer](src/ui/model-renderer.js) | Reads glTF files and draws them with its own WebGL2 shaders, matrix maths and animation |
| [Player accounts](src/accounts.js) | Keep every username unique and every password as a salted hash |
| [Local database](src/database.js) | Keeps the accounts, and everything each player has, inside the browser |
| [Map checker](src/game/city.js) | Refuses a custom map with mistakes or unreachable loot and bosses, and says what to fix |
| [Build](scripts/build.mjs) | Joins 22 modules into one script, so the game also opens with a double-click |

The rules in `src/game/` never touch the browser, so a test can play an hour of the game in under a
second. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts work together.

## Gameplay

<img src="docs/screenshots/raid.webp" alt="Raju raids The Mosquito Queen at level 3: both health bars, the boss's next move and a hand of four cards with two selected" width="100%">

<table>
<tr>
<td align="center"><img width="110" src="src/assets/pictures/pen.png" alt="Pen attack card"><br><b>Attack</b><br>Deal damage</td>
<td align="center"><img width="110" src="src/assets/pictures/mug.png" alt="Mug shield card"><br><b>Shield</b><br>Block the next hit</td>
<td align="center"><img width="110" src="src/assets/pictures/filter_coffee.png" alt="Filter coffee healing card"><br><b>Heal</b><br>Recover health</td>
<td align="center"><img width="110" src="src/assets/pictures/raider.png" alt="Player raider"><br><b>Raider</b><br>Explore and collect</td>
</tr>
</table>

```mermaid
flowchart TD
    WALK[Walk the city] --> LOOT[Collect loot]
    STREET[Adventure street] -- 1 object a day --> LOOT
    BOTS([Bot raiders]) -. race you .-> LOOT
    LOOT --> FUSE[Fuse cards]
    FUSE --> DECK[Build a deck of 8 cards]
    DECK --> RAID[Raid a boss]
    RAID -- reward card --> FUSE
    RAID -- XP --> LEVEL[Level up]
    LEVEL -- tougher bosses --> RAID
    BOTS -. race you .-> RAID
```

1. **Walk** the city: click or tap a road, or hold an arrow key or WASD. Drag to look around, scroll or
   pinch to zoom.
2. **Collect** everyday items by walking over them. Each becomes a card. You start with six, and a raid
   takes eight. The three rooms of the **Office** hold more items, and they refill every ten minutes.
   [Adventure](#the-adventure-street) gives you one more each day.
3. **Fuse** two cards of the same level into a stronger one.
4. **Build** a deck of exactly eight cards, or let the game pick your strongest ones.
5. **Raid** a boss by stopping on its tile. Draw four cards, play two, and act before the boss does. It
   shows its next move, so you can block in time.
6. **Win** a reward card and XP. Beat all four street bosses to unlock The Silk Board Jam.
7. **Level up** and keep collecting. Bosses get tougher with every level, and finding an item again makes all
   its cards stronger.

The lesson at the start teaches the rules, with instructions in English, Kannada or Hindi. You can skip it, and
the **?** button plays it again.

### A raid, turn by turn

```mermaid
flowchart TD
    DRAW[Draw 4 cards, play 2] --> YOU[You heal and attack]
    YOU -- boss at 0 HP --> WIN([You win])
    YOU --> BOSS[The boss hits, minus your shield]
    BOSS -- you at 0 HP --> LOSS([You lose])
    BOSS -- next turn --> DRAW
```

| Rule | How it works |
| --- | --- |
| Health | You start each raid with 20 HP |
| Matching types | +2 when both cards share a type |
| Length | A raid ends as a loss after 40 turns, and you can give up at any time |
| Rewards | Each boss gives one strong card a day for a win and one level 1 card a day for a loss |
| Losing | You keep every card and can retry |

### Levels

A win gives as much XP as the boss had HP. The first level takes 100 XP, and every next one 25% more. Each
level also adds 25% of a boss's first HP and 15% of its first hits:

| Your level | XP to the next level | Paper Jam | The Silk Board Jam |
| :---: | :---: | :---: | :---: |
| 1 | 100 | 25 HP, hits 4, 4 and 8 | 90 HP, hits 9, 9 and 22 |
| 2 | 125 | 31 HP, hits 5, 5 and 9 | 113 HP, hits 10, 10 and 25 |
| 3 | 156 | 38 HP, hits 5, 5 and 10 | 135 HP, hits 12, 12 and 29 |
| 5 | 244 | 50 HP, hits 6, 6 and 13 | 180 HP, hits 14, 14 and 35 |
| 10 | 745 | 81 HP, hits 9, 9 and 19 | 293 HP, hits 21, 21 and 52 |

You always have 20 HP, so your cards have to grow instead. Every time you find an item again, in the city,
the Office or Adventure, all its cards get 1 more point of attack, shield or healing. A fused card keeps the
points of its better half. There is no upper limit.

### Fusion

Two cards of one level become a single card of the next, up to level 3:

| Level | Attack or Shield | Heal | Two types on one card |
| :---: | :---: | :---: | :---: |
| 1 | 3 | 2 | – |
| 2 | 7 | 5 | 4 each, but 3 for Heal |
| 3 | 15 | 11 | 8 each, but 6 for Heal |

The extra points of items you found again come on top.

If a pair has three types, you choose the two to keep. Thirteen pairs of level 1 cards are recipes that
make a card with its own name, and most of those are one point stronger. The lesson shows you the first:
Pen and Pencil make the Twin Quill. The others are yours to find.

### The bosses

Every boss repeats four moves: two hits, a turn of charging, and one big hit. These are the numbers at
level 1:

<table>
<tr>
<td align="center" valign="top" width="20%"><img src="src/assets/pictures/boss_paper_jam.png" alt="Paper Jam" width="115"><br><b>Paper Jam</b><br>25 HP<br>4, 4, charge, 8</td>
<td align="center" valign="top" width="20%"><img src="src/assets/pictures/boss_auto_no.png" alt="The Auto That Said No" width="115"><br><b>The Auto That Said No</b><br>25 HP<br>4, 4, charge, 8</td>
<td align="center" valign="top" width="20%"><img src="src/assets/pictures/boss_mosquito_queen.png" alt="The Mosquito Queen" width="115"><br><b>The Mosquito Queen</b><br>25 HP<br>4, 4, charge, 8</td>
<td align="center" valign="top" width="20%"><img src="src/assets/pictures/boss_foam_monster.png" alt="The Foam Monster" width="115"><br><b>The Foam Monster</b><br>50 HP<br>6, 6, charge, 14<br>Needs four level 2 cards</td>
<td align="center" valign="top" width="20%"><img src="src/assets/pictures/boss_silk_board_jam.png" alt="The Silk Board Jam" width="115"><br><b>The Silk Board Jam</b><br>90 HP<br>9, 9, charge, 22<br>Needs four level 3 cards and the rest at level 2</td>
</tr>
</table>

## The city

Three bot raiders share the block with you. They follow the same rules as you do: they collect loot,
fuse cards, need a legal deck, and fight each raid turn by turn in the same combat engine. You can watch
a boss's health drop on the map while a bot fights it. Bots have no levels: they always meet the bosses, and
the items, at their first strength.

At every step, each bot does the first thing on this list that fits. A step lasts one second at first, and
gets shorter with every XP you win, down to half a second at 100 XP. You always walk at the same speed, so
beginners get a head start.

1. Play one turn of the raid it is in.
2. Rest for a moment, after loot or a raid.
3. Walk to the nearest boss it may raid, starting with those it has never beaten.
4. Walk to the nearest loot that no other bot is after.
5. Take a stroll.

Loot comes back after 20 seconds and a beaten boss after a minute, so the city never runs out of raids.

### The Adventure street

<img src="docs/screenshots/adventure.webp" alt="The Adventure street: a banana is right ahead, a line of blurry objects winds along the road, and The Silk Board Jam waits out of focus at its end" width="100%">

**Adventure** opens at The Silk Board Jam, then zooms out along a street with 30 objects between you and the
boss. **Forward** or the up key walks on, and the objects come into focus one by one, until you stand in
front of the boss. You can take one object a day here. Everything else you have to collect in the city.
A new street comes every midnight, India time. Until then, the game remembers where you stand and what you
took.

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

## Players and progress

<img src="docs/screenshots/login.webp" alt="The login page: sign up on the left, where the name Raju is still free, and log in on the right" width="100%">

Several people can play on one computer. Each signs up with a username that nobody else there uses, and gets
their own cards, deck, XP, wins, unfinished raid, map and settings. All of it is saved under their account in
the browser's own database. A reload keeps you in the game, and a new visit asks you to log in. To change
players, log out in **Settings**.

The login keeps the players on one computer apart. It cannot stop somebody who opens the browser's
developer tools, and nobody can recover a lost password.

## Works offline

Everything the game needs is in this repository. It has no map service, API key, online account, tracker or
npm dependency, and it sends nothing anywhere. It collects no data about players, whether for analytics,
training AI models or anything else. Accounts, progress and custom maps stay in your browser's database, and
the game tells you if the browser cannot save them.

To check this, disconnect from the network, then run `npm test` and `npm start`. The tests also fail if
an external address or a location, camera or tracking API enters the source.

## Testing

```bash
npm test
```

The suite takes a few seconds and covers:

- **Combat:** legal decks, turn order, shields, healing, draws, every fusion recipe, XP, and raids that
  nobody can win.
- **Growth:** item points, tougher bosses with every level, and the one object a day from the Adventure
  street.
- **City:** map checks, shortest paths, walking, loot, boss timers and who may raid which boss.
- **Whole games:** the bots play three simulated hours. They must use legal decks, keep raiding to the end
  and beat every boss. The same seed must give the same game, move for move.
- **Accounts:** unique usernames, password checks and hashes, and a record of their own for every player.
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
