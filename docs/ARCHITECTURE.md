# Architecture

The game is a static page made of ES modules. There is no framework, dependency or server code.
`npm start` serves `src/` as it is. `npm run build` joins the modules into one classic script in `dist/`,
so the page also opens from disk.

```mermaid
flowchart TD
    APP[app.js] --> LOGIN[ui/login.js: sign up and log in]
    LOGIN --> ACCOUNTS[accounts.js: names and passwords]
    APP --> SCREENS[ui: raid, cards, office, settings, tutorial]
    APP --> WORLD[ui/world.js: game loop, input, sidebar]
    WORLD --> CITY[game/city.js: map, paths, bots, timing]
    WORLD --> VIEW[ui/city-view.js: canvas]
    WORLD --> STREET[ui/adventure.js: a street with 30 objects]
    SCREENS --> ENGINE[game/engine.js: cards and combat]
    CITY --> ENGINE
    WORLD --> MAPS[game/maps.js or a custom map]
    SCREENS --> STATE[state.js: what the player has]
    WORLD --> STATE
    ACCOUNTS --> DB[(database.js: IndexedDB)]
    STATE --> DB
    SCREENS --> MODELS[ui/model-renderer.js: glTF on WebGL2]
```

`src/game/` never touches the browser. That is what lets the tests run hours of play in a second.

## Combat engine

`engine.js` holds the cards, fusion recipes, bosses and turn rules. A battle is a plain object, so an
unfinished raid can be saved and resumed.

- `newBattle(deck, boss, rng)` shuffles eight different cards and draws four.
- `resolve(battle, ids, rng)` plays two of them: heal and attack, then the boss's move minus the shield.
  A raid still open after 40 turns ends as a loss, so a deck that cannot win never locks the player in.
- `autoPick(battle)` chooses a sensible pair. The **Pick for me** button and the bots both use it.
- `levelOf(total)` turns a player's XP into a level. Only the total is saved.
- `atLevel(boss, level)` gives a boss with the HP and hits it has for a player of that level.
- `makeCard(name, level, extra)` adds the points an item gained by being found again. `state.js` counts the
  finds, and `fuse` keeps the points of the better card.

`rng` defaults to `Math.random`. Tests pass a seeded generator, which makes a whole city repeatable.

## The city

`createCity(map)` builds the state. Two functions move it forward, and both return a list of events:

- `tickCity(city, ticks)` moves bots and traffic by one step, and the timers by the half-seconds this
  step lasted: `ticksPerStep(xp)` gives 2 for a new player, and 1 from 100 XP on. Its events include
  `loot`, `raid-start`, `raid` and `boss-return`.
- `stepPlayer(city, heading)` ends the player's last step and starts the next one. The player has a clock
  of their own, so a click or a key press answers at once. Its events include `loot`, `arrive-boss` and
  `arrive-place`.

The screens react to those events and never change bots, loot timing or bosses themselves.

A bot takes one decision at a time:

1. Finish the raid it is in, one combat turn per step.
2. Rest for a moment after loot or a raid, so that players can compete.
3. Head for the nearest boss it may raid, first one it has not beaten, then a rematch.
4. Otherwise head for the nearest loot that no other bot is after.

Bots fuse spare cards, field their eight strongest, and get one reward card for a first win, like the
player. If somebody else beats the boss first, the raid ends without a win.

The timing constants at the top of `city.js` set the balance. After changing them, run the tests: they
play three one-hour games and fail if raids dry up or a boss becomes unbeatable.

## The Adventure street

`street.js` has the rules: 30 objects, a place in the line, and one object a day. `newStreet(day)` puts every
item in the line at least once, so each of them can be the choice of the day.

`adventure.js` sets one CSS property, `--walked`, to the number of objects the player has passed.
`adventure.css` works out the rest from it: where each object is, how large and how blurry it looks, and how
far away the boss is. The browser slides the property to its new value, so opening the view at the boss
and zooming out is the same movement as walking, only backwards and faster.

## Drawing

One loop in `world.js`, driven by `requestAnimationFrame`, ticks the city, steps the player and draws
everyone sliding between their last two tiles. Behind an open window the map is drawn only ten times a
second, which keeps raids smooth. During the lesson the city waits.

The ground is painted once per tile size and lighting, then reused, and pictures are kept in a few sizes.
When the whole map does not fit, the camera follows the player.

`drawMapSheet` draws a map with coordinates for `map.png`.

## Accounts

The login page covers the game, and the city starts only once a player is in.

`accounts.js` keeps one record per player in the table `accounts` of the database. Its key is the username in
lower case, so the database itself refuses a second "Raju" or "raju", even when two tabs sign up at the
same moment. The password goes through PBKDF2 with 600,000 rounds and a random salt, and only
the result is stored. The number of rounds is part of the record, so it can be raised for new players.

`sessionStorage` remembers who plays in a tab. A reload keeps them in, and a new visit asks again. If the
browser blocks storage, accounts and progress live in memory until the page closes, and the page says so.

All of this runs in the player's own browser. It keeps the players on one computer apart, but it cannot
stop somebody who opens the developer tools. Real protection would need a server.

## Saved state

`database.js` opens the IndexedDB database `bangalore-raid`. Its table `progress` has one record per player,
under the id of their account. The record holds everything in `state`: cards, deck, counters, XP, how often
each item was found, beaten bosses, daily rewards, today's Adventure street, an unfinished raid, tutorial
progress, display choices and any custom map. Positions of bots and loot are not saved: a reload starts a
new round on the same map.

`openProgress` loads the record when a player logs in, before the game opens. `save()` writes it after every
change, and tells the player's other tabs, which then start again from the newer progress.

Older versions kept progress in `localStorage`, under `blr-raid-v1` and the player's id. It moves into the
database at the first login. Progress from before there were accounts goes to the first new player.

## Adding things

- **A card:** add it to `BASIC` in `engine.js`, put its picture in `assets/pictures/` and name it in
  `ui/assets.js`. A test fails until every card has a picture.
- **A boss:** add it to `BOSSES`, give it art, and place it in `maps.js`.
- **A world rule:** put it in `city.js` with a test. Report it to the screens as an event.
- **Shared or multiplayer play** would need a server that owns the state. Today the browser is trusted.

## Tests

| File | Covers |
| --- | --- |
| `raid-engine.test.mjs` | Deck rules, turn order, shields, healing, draws, fusion, XP and levels |
| `city.test.mjs` | Map checks, paths, loot, bosses, bot rules, hour-long seeded games |
| `adventure.test.mjs` | The street, one object a day, item points, bosses that get tougher |
| `accounts.test.mjs` | Unique names, password checks and hashes, a record for every player, progress from older versions |
| `offline.test.mjs` | No external addresses or tracking APIs, no dependencies, all pictures and models, documented maps, the build |
