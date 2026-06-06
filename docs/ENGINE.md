# SimpleEngine architecture

SimpleEngine is the real-time 3D runtime embedded in `frontend/App.vue`. It is a single-scene WebGL application—not a general-purpose game engine—but it is organized into distinct systems that together form a small, self-contained engine loop.

---

## High-level diagram

```
┌─────────────────────────────────────────────────────────────┐
│  Vue 3 shell (App.vue template)                             │
│  · Loading screen overlay                                   │
│  · HUD: compass, controls hint, day/night + respawn buttons │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────┐
│  Bootstrap & game loop (App.vue script)                     │
│  bootstrap() → animate() @ requestAnimationFrame            │
└──────────────────────────┬──────────────────────────────────┘
                           │
     ┌─────────────────────┼─────────────────────┐
     │                     │                     │
     ▼                     ▼                     ▼
┌─────────┐        ┌─────────────┐       ┌──────────────┐
│ Three.js│        │ @pixiv/     │       │ Post-process │
│ core    │        │ three-vrm   │       │ SSAO + Bloom │
│ scene   │        │ character   │       │ EffectComposer│
└─────────┘        └─────────────┘       └──────────────┘
```

---

## Core dependencies

| Package | Role |
|---|---|
| `three` | Scene graph, WebGL renderer, lights, loaders, math, shaders |
| `three/examples/jsm/*` | OrbitControls, GLTFLoader, FBXLoader, post-processing passes |
| `@pixiv/three-vrm` | VRM model parsing, humanoid rig, spring bones |
| `@pixiv/three-vrm-animation` | VRMA animation clip creation |
| `vue` | Reactive UI overlay and loading screen state |

There is no physics engine (no Cannon.js, Rapier, etc.). Movement, collision, and grounding are handled with custom logic against box colliders and sampled ground height.

---

## Bootstrap pipeline

On mount, `main.js` creates the Vue app and calls `bootstrap()`:

| Step | Label | What happens |
|---|---|---|
| 0 | Initializing renderer | Create scene, camera (with shed light layers enabled), fog |
| 1 | Generating terrain | Procedural sky dome, grass cylinder platform, instanced grass blades, mountain ring |
| 2 | Building atmosphere | (Reserved / folded into terrain & sky setup) |
| 3 | Setting up lighting | Sun, moon, ambient, hemisphere, fill lights; scene environment map (PMREM) |
| — | *(renderer init)* | WebGLRenderer, post-processing composer, material environment pass |
| 4 | Loading shed | GLTF load `models/shed/4mShed.glb`, place, door/basement/driveway setup |
| 5 | Loading vehicle | Car parked in driveway (part of shed setup) |
| 6 | Loading character | Remote VRM fetch, scene insertion, shadow setup |
| 7 | Preparing animations | Mixamo FBX + VRMA clips loaded and bound to VRM skeleton |
| 8 | Warming up graphics | `renderer.compileAsync`, multi-angle pre-render to avoid first-frame hitches |
| — | Ready | Loading screen exit animation, `animate()` loop starts |

Progress weights and status text are driven by `LOADING_STEPS` and exposed to the Vue loading overlay.

---

## Rendering pipeline

Each frame in `animate()`:

1. Update simulation (movement, car, door, time of day, animations)
2. Update camera follow / orbit / driving modes
3. Render through **EffectComposer**:
   - `RenderPass` — main scene
   - `SSAOPass` — screen-space ambient occlusion
   - `UnrealBloomPass` — subtle bloom (strength varies with day/night)
   - `OutputPass` — tone-mapped output

The renderer uses **ACES filmic tone mapping**, **PCF soft shadows**, and **sRGB** output color space.

---

## Environment systems

### Sky (`createSky`)

A large inverted sphere with a custom fragment shader:

- Blended day/night gradient skies
- Sun disk and halo
- Moon with maria, limb darkening, and cloud occlusion
- Multi-layer stars, galactic band, galaxy patches
- Animated aurora (north-biased)
- Procedural night clouds with wind drift

Time of day is controlled by `timeOfDayState` and blended via `applyTimeOfDayBlend()`, which also adjusts sun/moon intensities, fog, exposure, and bloom.

### Terrain (`createGrassPlatform`, `createSurroundingRocks`)

- **Grass platform** — cylindrical mesh with canvas-generated color/normal/roughness maps and a custom fragment shader (wind-adjacent wetness hook, shed interior mask)
- **Grass blades** — `InstancedMesh` with thousands of billboards, wind animation in vertex shader
- **Mountain ring** — procedural radial height function with layered noise; forms a walkable boundary collider

### Scene environment

`setupSceneEnvironment()` builds a PMREM radiance map from `RoomEnvironment` for image-based lighting on standard/physical materials. Grass and asphalt materials opt out via `userData.noEnvMap`.

---

## Lighting

### World lights

| Light | Purpose |
|---|---|
| `AmbientLight` | Base fill; dims at night |
| `HemisphereLight` | Sky/ground color bounce |
| `DirectionalLight` (sun) | Primary daylight + shadows |
| `DirectionalLight` (moon) | Night key light + shadow swap |
| `DirectionalLight` (fill) | Soft blue fill from northwest |
| `PointLight` (bounce) | Warm ground bounce near origin |
| `HemisphereLight` (moon fill) | Night ambient tint |

### Shed lights (layer-isolated)

Shed artificial lights use **Three.js light layers** so they do not pass through opaque walls:

| Layer | ID | Lights | Receivers |
|---|---|---|---|
| Basement | 1 | Downward directional | Basement interior meshes, character (when in basement) |
| Interior | 2 | Main + fill directionals | Interior floor/ceiling meshes, character (when on main floor) |
| Outdoor | 3 | Door directional | Driveway, ground pad strips, grass platform |

The shed **shell** meshes (`Cube004`, etc.) stay on the default layer only—they receive sun/moon/ambient but not shed fixture lights, preventing exterior wall glow.

---

## Character system

### VRM loading

- Loaded via `GLTFLoader` + `VRMLoaderPlugin`
- Optimized with `VRMUtils` (vertex merge, skeleton/morph combine)
- Remote URL configurable in `loadCharacterAsync()`

### Animation

| Source | Files | Usage |
|---|---|---|
| Mixamo FBX | `public/animations/*.fbx` | Walk, run, idle, jump — retargeted via `loadMixamoAnimation.js` |
| VRMA | `public/animations/*.vrma` | VRM-native clips via `VRMAnimationLoaderPlugin` |

`mixamoVRMRigMap.js` maps Mixamo bone names to VRM humanoid bone names.

### Movement & collision

- **Ground sampling** — `sampleGroundHeight()` with special cases for shed interior, hatch, basement, and ladder
- **Colliders** — static box colliders for shed walls, mountains, car hull; character pushed out with `resolveCharacterCollisions()`
- **Elevation** — vertical velocity + gravity; ceiling resolution in basement and main floor
- **Ladder** — hold W to climb; mantle + south dismount at top
- **Camera** — third-person orbit (OrbitControls + offset), first-person eye height, driving cameras for car

---

## Interactable systems

### Shed (`setupShedDoor`, `setupShedBasement`)

- Door pivot animation (E to toggle)
- Interior floor slabs with hatch opening to basement
- Basement colliders, ladder zone, layered lighting
- Indoor/outdoor light fixtures (visual meshes + directional lights)

### Car (`parkCarInDriveway`, `updateCarDriving`)

- GLTF load `models/cars/2105bk.glb`
- Wheel spin, acceleration/brake/steer physics-lite model
- Driver seat resolved from mesh bounding boxes (`resolveDriverSeatLocal`)
- First-person and third-person driving cameras

---

## UI overlay (Vue template)

Managed by Vue reactive state in the `export default` component options:

- `showLoader`, `progress`, `statusText`, `exiting` — loading screen
- `isNight` — synced with `setTimeOfDay()`
- Compass DOM element rotated in `updateCompass()` from camera forward projected to XZ

The Three.js canvas is injected into a `.scene-container` div appended to `document.body` (not inside the Vue template tree).

---

## Coordinate conventions

| Axis | Direction |
|---|---|
| +X | East |
| +Z | **North** |
| +Y | Up |

Key world positions (defaults):

- Character spawn: `(5.5, 0, -5.5)` facing the shed
- Shed: `(-5.5, 0, 5.5)`
- Platform radius: ~19 m

---

## Extension points

Common places to modify behavior:

| Goal | Where to look |
|---|---|
| Change spawn / shed position | `CHARACTER_SPAWN`, `SHED_POSITION` constants |
| Swap local models | `shedGlbUrl`, `carGlbUrl` imports; files in `models/` |
| Change character avatar | `modelUrl` in `loadCharacterAsync()` |
| Add animations | Drop files in `public/animations/`, load in character setup |
| Tune day/night | `applyTimeOfDayBlend()`, sky shader uniforms |
| Adjust post-processing | `createPostProcessing()`, bloom strengths in time-of-day blend |
| New interactable | Follow `shedState` / `carState` patterns; add collider + update loop hook |

---

## Performance notes

- Pixel ratio capped at **2×** to limit fill cost on high-DPI displays
- Grass uses **instancing** rather than individual meshes
- Shadow maps: 4096² (sun), 2048² (moon), 512² (outdoor door spot when enabled)
- GPU warmup during load reduces stutter on first camera movement
- `frustumCulled = false` on VRM meshes to avoid skinning cull issues

On low-end hardware, the heaviest costs are typically SSAO, instanced grass count, and shadow map resolution.

---

## What SimpleEngine is not

- **Not a reusable npm library** — it is an application-level runtime, not published as a package
- **Not networked multiplayer** — single-client, local simulation only
- **Not a full ECS or scene editor** — state is held in module-level variables and plain objects (`shedState`, `carState`, etc.)
- **Not IC-canister logic** — the canister only serves static files; all simulation runs in the browser

For local development, only Node.js and a WebGL-capable browser are required. DFX is relevant only when deploying to the Internet Computer.
