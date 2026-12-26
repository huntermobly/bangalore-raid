# Architecture

The game is a static page made of ES modules. There is no framework, dependency or server code.
`npm start` serves `src/` as it is. `npm run build` joins the modules into one classic script in `dist/`,
so the page also opens from disk.

```mermaid
flowchart TD
    APP[app.js] --> SCREENS[ui: raid, cards, office, settings, tutorial]
    APP --> WORLD[ui/world.js: game loop, input, sidebar]
    WORLD --> CITY[game/city.js: map, paths, bots, timing]
    WORLD --> VIEW[ui/city-view.js: canvas]
    SCREENS --> ENGINE[game/engine.js: cards and combat]
    CITY --> ENGINE
    WORLD --> MAPS[game/maps.js or a custom map]
    SCREENS --> STATE[(state.js: localStorage)]
    WORLD --> STATE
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

`rng` defaults to `Math.random`. Tests pass a seeded generator, which makes a whole city repeatable.

## The city

`createCity(map)` builds the state. Two functions move it forward, and both return a list of events:

- `tickCity(city)` moves bots, traffic and timers by half a second. Its events include `loot`,
  `raid-start`, `raid` and `boss-return`.
- `stepPlayer(city, heading)` ends the player's last step and starts the next one. The player has a clock
  of their own, so a click or a key press answers at once. Its events include `loot`, `arrive-boss` and
  `arrive-place`.

The screens react to those events and never change bots, loot timing or bosses themselves.

A bot takes one decision at a time:

1. Finish the raid it is in, one combat turn per tick.
2. Rest for a moment after loot or a raid, so that players can compete.
3. Head for the nearest boss it may raid, first one it has not beaten, then a rematch.
4. Otherwise head for the nearest loot that no other bot is after.

Bots fuse spare cards, field their eight strongest, and get one reward card for a first win, like the
player. If somebody else beats the boss first, the raid ends without a win.

The timing constants at the top of `city.js` set the balance. After changing them, run the tests: they
play three one-hour games and fail if raids dry up or a boss becomes unbeatable.

## Drawing

One loop in `world.js`, driven by `requestAnimationFrame`, ticks the city, steps the player and draws
everyone sliding between their last two tiles. Behind an open window the map is drawn only ten times a
second, which keeps raids smooth. During the lesson the city waits.

The ground is painted once per tile size and lighting, then reused, and pictures are kept in a few sizes.
When the whole map does not fit, the camera follows the player.

`drawMapSheet` draws a map with coordinates for `map.png`.

## Saved state

`localStorage` key `blr-raid-v1` holds cards, deck, counters, beaten bosses, daily rewards, an unfinished
raid, tutorial progress, display choices and any custom map. Positions of bots and loot are not saved: a
reload starts a new round on the same map.

## Adding things

- **A card:** add it to `BASIC` in `engine.js`, put its picture in `assets/pictures/` and name it in
  `ui/assets.js`. A test fails until every card has a picture.
- **A boss:** add it to `BOSSES`, give it art, and place it in `maps.js`.
- **A world rule:** put it in `city.js` with a test. Report it to the screens as an event.
- **Shared or multiplayer play** would need a server that owns the state. Today the browser is trusted.

## Tests

| File | Covers |
| --- | --- |
| `raid-engine.test.mjs` | Deck rules, turn order, shields, healing, draws, fusion |
| `city.test.mjs` | Map checks, paths, loot, bosses, bot rules, hour-long seeded games |
| `offline.test.mjs` | No external addresses or tracking APIs, no dependencies, all pictures and models, documented maps, the build |
