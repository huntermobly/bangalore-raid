# Making your own city

1. Open **Settings** in the game and choose **Download map.json**. **Download map.png** gives you the same
   map as a picture, with the column and row of every tile.
2. Edit the file in any text editor.
3. Load it in **Settings**. If something is wrong, the game says what and keeps the current city.

Your map stays in this browser until you choose **Go back to the built-in map**.

## The file

```json
{
  "name": "Park corner",
  "rows": [
    "####=######",
    "#...=.pppp#",
    "#.#.=.pppp#",
    "===========",
    "~~~.=.##..#",
    "~~~.=....##",
    "####=######"
  ],
  "player": { "x": 0, "y": 3 },
  "bots": [
    { "x": 10, "y": 3 },
    { "x": 4, "y": 6 }
  ],
  "loot": [
    { "x": 1, "y": 1, "item": "Pen" },
    { "x": 8, "y": 1, "item": "Filter coffee" },
    { "x": 8, "y": 5, "item": "Umbrella" }
  ],
  "bosses": [
    { "id": "paper", "x": 3, "y": 1 },
    { "id": "mosquito", "x": 3, "y": 5 }
  ],
  "places": [
    { "kind": "office", "name": "Office", "x": 1, "y": 2 },
    { "kind": "tree", "x": 9, "y": 2 }
  ]
}
```

Positions count from 0: `x` is the column from the left, `y` the row from the top.

| Field | Meaning |
| --- | --- |
| `name` | Shown above the map, up to 40 characters |
| `rows` | 5 to 40 rows of 5 to 60 tiles, all the same length |
| `player` | Where you start |
| `bots` | Up to 6 bot raiders. Leave it out to play alone |
| `loot` | Up to 80 items. Each comes back 20 seconds after it is taken |
| `bosses` | At least one, each boss only once, and never two on one tile. A beaten boss comes back after a minute |
| `places` | Up to 80 optional landmarks. Stopping on an `office` opens the office rooms. The others are scenery |

| Tile | Meaning |
| --- | --- |
| `=` | Road |
| `.` | Walkway |
| `p` | Park |
| `#` | Building (blocked) |
| `~` | Water (blocked) |

Everything except `places` must stand on a road, walkway or park that you can reach from the start.

## Names you can use

- **Bosses:** `paper`, `signal`, `mosquito`, `roast` (The Foam Monster) and `blackout` (The Silk Board
  Jam). The Silk Board Jam opens only after the other four are beaten, so include all five if you want
  bots to fight it.
- **Attack items:** Pen, Pencil, Scissors, Keyboard, Stapler, Auto meter, Jackfruit, Tube light
- **Shield items:** Glass, Mug, Notebook, Umbrella, Helmet, Traffic cone, Steel tiffin
- **Heal items:** Water bottle, Banana, Tea bag, Filter coffee, Masala dosa, Kulfi
- **Places:** `office`, `metro`, `shop`, `tea`, `eatery`, `monument`, `park`, `tree`
