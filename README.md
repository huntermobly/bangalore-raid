<div align="center">

# BANGALORE RAID

**The city is jammed. Take it back.**

A location-aware, anime-inspired urban card-battler built with **Mappls World**.

<p>
  <a href="#quick-start"><img alt="Play locally" src="https://img.shields.io/badge/PLAY-LOCAL-7D55D8?style=for-the-badge"></a>
  <img alt="Vanilla JavaScript" src="https://img.shields.io/badge/JAVASCRIPT-ES%20MODULES-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="Code license Apache 2.0" src="https://img.shields.io/badge/CODE-Apache%202.0-34A853?style=for-the-badge">
  <img alt="Mappls World" src="https://img.shields.io/badge/MAPPLS-WORLD-3B82F6?style=for-the-badge">
</p>

<img src="dist/art/city-day.webp" alt="Bangalore Raid daytime concept art featuring a raider, the Silk Board Jam boss and glowing collectibles" width="100%">

*Collect everyday objects, fuse stronger cards, and reclaim the streets of Bengaluru.*

[Quick start](#quick-start) · [Gameplay](#gameplay) · [Map modes](#three-ways-to-explore) · [Architecture](#architecture) · [Contributing](#contributing)

</div>

## About the game

Bangalore Raid reimagines the familiar streets of Bengaluru as a colourful
urban adventure. The player explores a virtual Indiranagar district, discovers
everyday items as collectible cards, builds an eight-card deck and challenges
eccentric bosses inspired by the city's traffic, offices and food culture.
Attack, Shield and Heal cards form the basis of turn-based combat. Matching
card types adds a bonus; fusing cards creates stronger or hybrid items.

The first-time tutorial introduces the combat rules, card collection and fusion
before opening the world. The app can run entirely in illustrated or offline
demo mode without an API account. A Mappls World publishable key unlocks the
live 3D world, tilted flat traffic map and optional route-based simulated
vehicles. The game is a single-player, browser-local proof of concept, not a
finished multiplayer or real-world navigation service.

## A city that changes after dark

| Day adventure | Night adventure |
| :---: | :---: |
| <img src="dist/art/city-day.webp" alt="Bright anime city street" width="480"> | <img src="dist/art/city-night.webp" alt="Anime city lit at night" width="480"> |

*Original project artwork from the game's day/night design.*

## Gameplay

<div align="center">
<table>
<tr>
<td align="center"><img width="110" src="dist/assets/pictures/pen.png" alt="Pen attack card"><br><b>Attack</b><br>Deal damage</td>
<td align="center"><img width="110" src="dist/assets/pictures/mug.png" alt="Mug shield card"><br><b>Shield</b><br>Block the next hit</td>
<td align="center"><img width="110" src="dist/assets/pictures/filter_coffee.png" alt="Filter coffee healing card"><br><b>Heal</b><br>Recover health</td>
<td align="center"><img width="110" src="dist/assets/pictures/raider.png" alt="Player raider"><br><b>Raider</b><br>Explore and collect</td>
</tr>
</table>
</div>

### Explore → Collect → Fuse → Raid

1. **Explore** the neighbourhood and tap nearby glowing checkpoints.
2. **Collect** everyday items: pens, scissors, notebooks, coffee, dosa and more.
3. **Build** a deck of exactly eight distinct cards.
4. **Fuse** two different cards of the same level to create a level 2 or 3
   card; some pairs reveal special recipes.
5. **Raid**: draw four cards, choose two, and resolve before the boss acts.
   The boss telegraphs its damage; shields reduce it and heals restore HP.
6. **Reclaim** the district: victory grants rewards and progress toward the
   final boss. Defeat offers a retry and the player retains their collection.

```mermaid
flowchart LR
    A[Explore city] --> B[Discover checkpoint]
    B --> C[Collect card]
    C --> D[Build deck]
    D --> E[Fuse and upgrade]
    E --> F[Challenge boss]
    F --> G{Victory?}
    G -->|Yes| H[Claim reward]
    G -->|No| I[Retry raid]
    H --> A
    I --> D
```

### The boss roster

<table>
<tr>
<td align="center" width="20%"><img src="dist/assets/pictures/boss_paper_jam.png" alt="Paper Jam" width="115"><br><b>Paper Jam</b><br>25 HP</td>
<td align="center" width="20%"><img src="dist/assets/pictures/boss_auto_no.png" alt="The Auto That Said No" width="115"><br><b>The Auto That Said No</b><br>25 HP</td>
<td align="center" width="20%"><img src="dist/assets/pictures/boss_foam_monster.png" alt="The Foam Monster" width="115"><br><b>The Foam Monster</b><br>50 HP</td>
<td align="center" width="20%"><img src="dist/assets/pictures/boss_mosquito_queen.png" alt="The Mosquito Queen" width="115"><br><b>The Mosquito Queen</b><br>25 HP</td>
<td align="center" width="20%"><img src="dist/assets/pictures/boss_silk_board_jam.png" alt="The Silk Board Jam" width="115"><br><b>The Silk Board Jam</b><br>90 HP</td>
</tr>
</table>

| Rule | Implementation |
| --- | --- |
| Deck and hand | 8 distinct cards; draw 4 and play 2 each turn |
| Starting health | 20 HP |
| Matching type | +2 to a type present on both selected cards |
| Damage | Attack first, then boss damage minus Shield |
| Fusion | Levels 1–3, same-level pairs, hybrid types and secret recipes |
| Progress | Local browser save, raid wins, daily reward claim |
| Battle feedback | Stable, non-jumping raid window, turn effects, victory and defeat animations |

## Three ways to explore

| Mode | What to expect |
| --- | --- |
| **Adventure** | Illustrated city with interactive checkpoints and day/night visuals; no key required. |
| **Live 3D** | Mappls World terrain, buildings and streets, colour-correct character overlays, zoom-based glowing markers, Adaptive/High/Ultra graphics options. |
| **Flat map** | Tilted Mappls GL map with traffic layer, the same interactive markers and decluttering. |

The live modes include six simulated NPC raiders and route-based animated city
vehicles when routing is available. Characters displayed on the maps use the
 supplied model renders to preserve their colours and reduce GPU load; the
 battle arena and model gallery use the actual GLB assets when WebGL2 is available.

## Quick start

### Prerequisites

- Node.js **22+** (start script and automated tests)
- A recent browser supporting ES modules; WebGL2 for live 3D and GLB previews
- A Mappls World **publishable** API key only if using live maps

### Run locally

```bash
git clone https://github.com/huntermobly/bangalore-raid.git
cd bangalore-raid
npm run dev
```

Open **http://localhost:8080**. The checked-in `dist/` directory contains the
ready-to-serve game, along with its assets and compiled SDK dependencies. No
build step or npm installation is needed to play the packaged prototype.

Alternatively, serve the static directory using Python:

```bash
python3 -m http.server 8080 --directory dist
```

Do not open `dist/index.html` directly using `file://`; ES modules and asset
requests need an HTTP origin.

### Enable live Mappls maps

1. Obtain a publishable `mpk_…` key from the [Mappls World developer portal](https://developers.mappls.world/).
2. If required by your key's policy, allow the local or deployed website origin
   in the Mappls developer console.
3. Launch Bangalore Raid, open **Settings** (gear icon), enter your publishable
   key and choose **Connect Mappls 3D**.
4. Select **Live 3D** or **Flat map**. Choose Adaptive quality for smoother
   gameplay, or High/Ultra on a capable GPU.

**No API key is committed to this public release.** Never paste a server-side
secret key into the browser. The app stores its configured publishable key and
game progress in browser local storage. If tiles or WebGL are unavailable, use
Adventure or the illustrative offline fallback.

Mappls documentation: [3D SDK](https://developers.mappls.world/docs/sdk/immersive) ·
[Maps GL](https://developers.mappls.world/docs/sdk/maps-gl) ·
[Developer docs](https://developers.mappls.world/docs).

## Architecture

```mermaid
flowchart TD
    UI[Browser interface and tutorial] --> GAME[Game orchestrator app.js]
    GAME --> ENGINE[Card and battle engine engine.js]
    GAME --> SAVE[(Browser localStorage)]
    GAME --> ASSET[Asset catalog assets.js]
    ASSET --> GLB[WebGL2 model renderer]
    ASSET --> PNG[PNG character and item renders]
    GAME --> MAP{World view}
    MAP --> ART[Illustrated adventure and offline canvas]
    MAP --> LIVE[Mappls Immersive SDK]
    MAP --> FLAT[Mappls Maps GL SDK]
    LIVE --> API[Mappls World APIs]
    FLAT --> API
    GAME --> ROUTES[Optional routed vehicle simulation]
    ROUTES --> API
```

### Project structure

```text
bangalore-raid/
├── dist/                       # Complete browser application
│   ├── index.html              # App shell and controls
│   ├── app.js                  # World, interaction, state and battles
│   ├── engine.js               # Pure card, fusion and combat rules
│   ├── tutorial.js             # Interactive onboarding
│   ├── assets.js               # Card/character GLB and image catalog
│   ├── model-renderer.js       # Lightweight glTF/WebGL2 renderer
│   ├── style.css               # Core application UI
│   ├── adventure.css           # Adventure, tutorial and art styles
│   ├── battle-map.css          # Fixed raid, outcomes and map overlays
│   ├── art/                    # Day/night illustrated environments
│   ├── assets/
│   │   ├── models/             # 39 original GLB models
│   │   ├── pictures/           # 39 transparent PNG renders
│   │   └── models.csv           # Model inventory and metadata
│   └── vendor/                 # Compiled Mappls SDK with its licenses
├── scripts/serve.mjs           # Lightweight local static server
├── tests/raid-engine.test.mjs   # Node test runner
├── docs/ARCHITECTURE.md         # Developer notes and roadmap
├── package.json
├── package-lock.json
├── LICENSE
└── THIRD_PARTY_NOTICES.md
```

## Testing

```bash
npm test
```

The six regression tests cover distinct deck cards, the matching-type attack
bonus and action ordering, defeat and duplicate-resolution prevention, shield
and healing caps, draws and invalid selections, and a special fusion recipe.

The deployed prototype was also manually tested in Live 3D and Flat map for
marker overlap, and through a complete victory and reward-collection raid.
Defeat logic is covered by automated tests; a complete visual defeat animation
playthrough is still a recommended manual test.

## Privacy, safety and scope

- Game state is stored locally in the browser; there is no shared database,
  global leaderboard or multiplayer backend.
- Location and camera are optional. Roam by hand without granting precise
  location. Camera data is used for a local demo overlay; it is not uploaded
  by the game.
- Mappls requests use the configured publishable key and map/route context.
- The checkpoint positions, raiders and vehicles are **virtual gameplay
  objects**, not validated public walking or driving destinations.
- Play from a safe stationary location. Do not use the game for road navigation.

## Roadmap

- Connect a backend for accounts, inventories and cooperative raids.
- Expand from the Indiranagar prototype to additional curated Bengaluru districts.
- Add more cards, secret recipes, boss patterns and accessibility improvements.
- Validate and optimize actual 3D models for mobile GPUs.
- Add end-to-end automated tests, including less common victory/defeat states.
- Develop an opt-in safe real-world discovery system with appropriate
  verification, permissions and privacy controls.

## Contributing

Issues, bug reports and pull requests are welcome. Fork this repository, make
a focused branch, run `npm test` and describe your changes, including screenshots
for UI changes. Do not commit working API keys, private user data or unlicensed
assets. Keep the offline mode playable and test the live maps with your own
publishable Mappls key.

## Open-source maintainer support

Bangalore Raid is an early-stage public open-source game project. The programs
below can help eligible maintainers sustain their projects through AI-assisted
development, testing, documentation and code review.

### OpenAI — ChatGPT Pro + Codex (6 months)

- **Offer:** Six months of ChatGPT Pro, including Codex, for selected maintainers.
  Additional API credits and conditional access to Codex Security may be available.
- **Eligibility:** Primary or core maintainers of active OSS projects that can
  demonstrate significant usage, real ecosystem value, or broad adoption.
  Ongoing issue management, pull-request reviews and releases are relevant evidence.
- **Application:** Provide your public GitHub profile, public project repository,
  ChatGPT account email and an accurate description of your maintainer role.
  Explain why the project matters and include verifiable evidence of its impact.
- **Selection:** OpenAI reviews applications on an ongoing basis and contacts
  selected applicants by email.

[**Apply for Codex for Open Source (official OpenAI form)**](https://openai.com/form/codex-for-oss/)

### Anthropic — Claude Ultra (6 months)

- **Offer:** Six months of complimentary Claude Ultra for selected OSS contributors.
- **Eligibility:** Anthropic invites applicants who can demonstrate any of the
  following types of open-source activity:
  - Maintain software with at least 500 dependent repositories, 100 dependent
    packages, or 200,000 combined monthly downloads through package registries.
  - Hold an acknowledged maintainer or committer role in an established foundation
    or programming-language project.
  - Have authored at least 100 PRs that were accepted into repositories belonging
    to others within the preceding 12 months.
  - Maintain a repository where at least 20 different outside contributors had
    their PRs merged in the preceding year.
  - Maintain a repository with an OpenSSF criticality score of 0.4 or higher.
  - Demonstrate other meaningful ecosystem reliance even without meeting the
    listed thresholds.
- **After the offer:** Complimentary access expires after six months. A previous
  paid subscription resumes at its former plan and rate unless canceled;
  otherwise the account moves to the free tier.

[**Apply for Claude for Open Source (official Anthropic form)**](https://claude.com/contact-sales/claude-for-oss)

### Application details for Bangalore Raid

| Field | Details |
| --- | --- |
| Project | Bangalore Raid |
| Public repository | [huntermobly/bangalore-raid](https://github.com/huntermobly/bangalore-raid) |
| Maintainer profile | [huntermobly](https://github.com/huntermobly) |
| Project category | Open-source geospatial gaming and interactive 3D web development |
| Code license | [Apache License 2.0](LICENSE) for new development; see third-party and asset restrictions below |
| Project impact | An educational prototype for location-based card combat, interactive maps and 3D game development |

**Suggested application note:**

> Bangalore Raid explores how developers can combine real-world geospatial
> interfaces with accessible, location-based gameplay. Its public source provides
> a practical starting point for experimenting with 3D maps, offline gameplay,
> collectible cards, turn-based combat and player onboarding. AI-assisted
> maintainer tooling would help us improve automated tests, map performance,
> accessibility, security, documentation and the contributor experience as
> the project develops.

**Evidence to prepare before applying:**

- [ ] Describe your actual maintainer role and link relevant commits and releases.
- [ ] Gather genuine usage or adoption evidence, if available.
- [ ] Document external contributions, merged PRs and issue-triage activity.
- [ ] Check the current program terms and provide accurate application details.

Additional resource: [Free AI plans](https://free-ai-plans.vercel.app/) is an
independent directory of offers, not an official application portal. Use the
provider forms above to submit an application.

> **Status:** These are external programs, not sponsorships or benefits already
> granted to Bangalore Raid. Public repository status alone does not establish
> eligibility. Selection is subject to each provider's current requirements
> and review. Verify the official terms before applying.
> Program information checked December 23, 2026.

## License and acknowledgements

New original application code and project documentation: [Apache License 2.0](LICENSE).
Earlier releases were published under the [Unlicense](https://github.com/huntermobly/bangalore-raid/blob/473044cb921af4109322be922696846c241a7cd1c09db21be2a0d11fe696af45/LICENSE); existing rights in those releases are unaffected.
The supplied visual assets and proprietary Mappls World SDK are **not**
automatically covered by Apache License 2.0. See [third-party notices and asset provenance](THIRD_PARTY_NOTICES.md)
for scope and reuse restrictions. Mappls World supplies the live mapping platform;
the game is an independent prototype and is not an official Mappls product.

<div align="center">

<img src="dist/assets/pictures/raider.png" width="90" alt="Bangalore Raid player character">

**Made for the streets of Bengaluru.**

</div>
