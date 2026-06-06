# SimpleEngine

An interactive 3D outdoor scene built with **Vue 3**, **Three.js**, and **VRM** character support. The experience includes a walkable grass platform, mountain ring, shed with basement and ladder, a drivable car, day/night cycle, and a branded loading screen.

The project can run locally with Vite for development, or be built and deployed as static assets to the [Internet Computer](https://internetcomputer.org/) via DFX.

---

## Minimum requirements

### Development machine

| Requirement | Minimum | Recommended |
|---|---|---|
| **Node.js** | 18.x | 20 LTS or newer |
| **npm** | 8.x | 10.x or newer |
| **Disk space** | ~500 MB (including `node_modules`) | 1 GB+ |
| **DFX** (IC deploy only) | 0.9.x | 0.9.3 (matches `dfx.json`) |

### Browser / client

| Requirement | Details |
|---|---|
| **Browser** | Recent Chrome, Firefox, Safari, or Edge with **WebGL 2** |
| **GPU** | Any GPU with working WebGL2 drivers (integrated graphics are fine) |
| **RAM** | 4 GB system RAM minimum; **8 GB+** recommended |
| **Display** | 1280×720 or larger; the renderer caps pixel ratio at 2× for performance |

### Network

- **Local dev:** no special network requirements beyond npm install.
- **Character model:** loaded at runtime from a remote VRM URL (see [Configuration](#configuration)).
- **IC deployment:** outbound access to the IC network for `dfx deploy`.

If WebGL is unavailable or the GPU driver is outdated, the scene will fail during the loading screen with a console error.

---

## Quick start (local development)

```bash
npm install
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`).

### First-time Internet Computer setup (optional)

If Vite warns that canister IDs are missing, run the one-time DFX bootstrap from the repo root:

```bash
dfx start --clean --background
dfx deploy
dfx stop
```

Then run `npm run dev` again. This step is **only required** for IC canister integration or deployment—not for everyday local development if `.dfx/local/canister_ids.json` already exists.

---

## Controls

| Input | Action |
|---|---|
| **W / A / S / D** | Walk |
| **Shift** | Run |
| **Space** | Jump |
| **Arrow keys** | Turn camera (third-person orbit) |
| **V** | Toggle first-person / third-person |
| **Mouse drag** | Orbit camera |
| **E** | Open / close shed door (when nearby) |
| **F** | Enter / exit car (when nearby) |
| **W / A / S / D** (in car) | Drive / steer |
| **Day/night button** (top-left) | Toggle time of day |
| **Respawn button** (top-left) | Return character to spawn |

Additional context hints appear on screen when near the shed door, car, hatch, or ladder.

**Compass:** +Z is **North**.

---

## Project structure

```
viewer/
├── frontend/
│   ├── App.vue                 # SimpleEngine runtime (scene, systems, UI)
│   ├── main.js                 # Vue entry point
│   ├── loadMixamoAnimation.js  # Mixamo FBX → VRM animation retargeting
│   └── mixamoVRMRigMap.js      # Bone name mapping for Mixamo rigs
├── models/
│   ├── shed/4mShed.glb         # Shed geometry (loaded at runtime)
│   └── cars/2105bk.glb         # Vehicle model
├── public/animations/        # FBX / VRMA animation files
├── index.html
├── vite.config.ts              # Vite + DFX canister aliases
├── dfx.json                    # Internet Computer assets canister config
├── package.json
└── docs/
    └── ENGINE.md               # Engine architecture and systems overview
```

---

## Configuration

### Character VRM URL

The player character is fetched from a remote URL inside `loadCharacterAsync()` in `frontend/App.vue`. To use a different avatar, change the `modelUrl` constant in that function.

### Local models

Shed and car models are bundled from `models/` via Vite `?url` imports. Replace the `.glb` files or update the import paths in `App.vue` to swap assets.

### Animations

Locomotion uses Mixamo FBX files (`public/animations/`) retargeted to the VRM skeleton. VRMA clips (`Jump.vrma`, `Walk.vrma`) are also supported for VRM-native animation playback.

---

## Deployment (Internet Computer)

Build static assets, then deploy with DFX:

```bash
npm run build
dfx deploy
```

The `assets` canister serves the contents of `dist/` as defined in `dfx.json`.

---

## Tech stack

| Layer | Technology |
|---|---|
| UI framework | Vue 3 |
| Bundler | Vite 2 |
| 3D engine | Three.js r176 |
| Character format | VRM via `@pixiv/three-vrm` |
| Animation | `@pixiv/three-vrm-animation`, Mixamo FBX retargeting |
| Post-processing | SSAO, Unreal Bloom (Three.js examples) |
| IC hosting | DFX assets canister |

---

## Engine overview

**SimpleEngine** is not a separate npm package—it is the runtime living primarily in `frontend/App.vue`. It orchestrates rendering, input, loading, world simulation, and UI overlays.

Major systems include:

- **Procedural environment** — custom sky shader (day/night, aurora, stars, clouds), grass platform, instanced grass blades, volumetric-style mountain ring
- **Lighting** — sun/moon directional lights with shadow swapping, hemisphere fill, shed interior/basement/outdoor lights on isolated render layers
- **Character** — VRM avatar with locomotion, jumping, ladder climb, basement fall, first/third-person camera
- **Interactables** — shed door, basement hatch & ladder, drivable car with first-person driver camera
- **Post-processing** — SSAO + bloom composited through `EffectComposer`
- **Bootstrap** — sequential loading screen with GPU warmup (`compileAsync` + multi-angle pre-render)

See **[docs/ENGINE.md](docs/ENGINE.md)** for a detailed breakdown of how these pieces fit together, the bootstrap pipeline, and extension points.

---

## License / authorship

Originally scaffolded as a Three.js model viewer for the Internet Computer by **cp-daniel-mccoy**. The scene has since grown into the SimpleEngine interactive experience described above.
