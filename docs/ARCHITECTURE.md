# Bangalore Raid developer guide

## Runtime and state

The browser loads static ES modules from `dist/index.html`. No application server
or build tool is required. `app.js` binds the DOM controls and integrates
`engine.js`, `tutorial.js`, `assets.js` and the local GLB renderer.

Game progress is serialized to `localStorage` under `blr-raid-v1`.
This includes deck IDs, collected virtual items, fusions, wins, reward state,
tutorial progress, world mode, graphics preference and the user's publishable
Mappls key. Active raid state survives reloads. This data is browser-local,
not synchronized or authoritative. Clearing site data resets it.

## Combat engine

The engine exports card metadata, boss definitions, card creation, fusion, deck
eligibility, shuffled battle creation and turn resolution. The core rules are
deliberately independent of the DOM; test the rules with Node's built-in test
runner. The UI updates stable health meters and card selections in place, and
disables duplicate/invalid turn resolution.

```mermaid
sequenceDiagram
    participant P as Player
    participant U as Raid UI
    participant E as Combat engine
    P->>U: Select any two of four cards
    U->>E: Resolve selected unique IDs
    E->>E: Calculate effects and match bonus
    E->>E: Heal, attack, then mitigate boss hit
    E-->>U: Health, turn log and outcome
    U->>U: Persist and animate
    alt Boss defeated
        U-->>P: Victory / claim reward
    else Player defeated
        U-->>P: Defeat / retry
    else Still in combat
        U-->>P: New hand and next intent
    end
```

## Mapping integration

- Offline/illustrated mode is the fallback and works without Mappls credentials.
- ImmersiveView creates the true WebGL 3D scene. Maps GL supplies the flat/tilted
  view and traffic layer. Both use a single collision-aware screen-space marker
  compositor driven by projected virtual coordinates.
- A token invalidates stale asynchronous map connections when modes change.
- Vehicle agents follow available Mappls route geometry and are explicitly
  simulated, not representations of tracked real-world vehicles.
- Do not commit API keys or use secret server credentials in the client.
- The vendor files are compiled, third-party dependencies; preserve their
  accompanying notices. See the repository's third-party notices.

## Art and model rendering

The supplied model inventory consists of 39 textured glTF binary models and their
matching transparent 512px PNG renders. The lightweight renderer is used in
model previews and battles. Correctly shaded PNGs are used in the map overlay
to avoid overloading the Mappls renderer or creating overlapping WebGL contexts.
See `dist/assets/README.txt` for axis/scale, texture filters and animation notes.

## Extending the project

1. Add card metadata in the combat engine and map its visual assets in
   `assets.js`.
2. Keep boss patterns and combat state deterministic enough for regression tests.
3. Treat map markers as virtual game objects; introduce real-world location
   verification and consent separately.
4. Use a server-authoritative backend before introducing shared inventories,
   account sync or multiplayer raids.
5. Check both illustrated and live map modes, desktop and mobile, before PRs.
