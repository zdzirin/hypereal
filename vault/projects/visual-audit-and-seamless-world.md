---
title: Visual Audit & Seamless Atrium-to-Exhibit Architecture
created: 2026-12-12
updated: 2026-12-12
tags:
  - hypereal
  - art-direction
  - architecture
  - rendering
  - atrium
  - spatial-layout
status: ready-for-review
---

# Hypereal — Visual Audit & Seamless World Blueprint

Related: [[../idea-log|Idea Log]] · [[atrium/atrium-brief|Grand Atrium]] · [[skybox-construct/skybox-construct-brief|Per-Exhibit Skyboxes & ASCII Construct]]

> [!NOTE] Audit Basis
> Every finding below comes directly from a live headless-Chrome WebGL walkthrough (`1440×900`, SwiftShader ANGLE) across 12 visitor views (`/tmp/audit-01` through `/tmp/audit-12`) paired with line-level inspection of `src/museum/shaders.ts`, `src/museum/atrium-materials.ts`, `src/museum/atrium-landmark.ts`, `src/museum/atrium.ts`, `src/museum/chamber.ts`, `src/museum/world.ts`, `src/museum/shore.ts`, `src/museum/visitor.ts`, `src/museum/labyrinth.ts`, `src/views/Threshold.tsx`, and `src/views/Gallery.tsx`.

---

## Executive Summary — Top 6 "De-Amateurize" Priorities

Hypereal already has remarkable bones: the coffered concrete rotunda, the real-vs-artificial ASCII sky construct, curated paintings with custom floor/wall normal maps, and genuine spatial acoustics. What still reads **"procedural / indie"** falls into six surgical gaps—most of them cheap to fix relative to their massive visual leap:

1. **Five visible grey cylinder pipes inside the Atrium oculus** (`audit-01`, `audit-02`, `audit-04`): `atrium-landmark.ts` builds oculus sunbeams out of open-top `CylinderGeometry` tubes (`y = 0..56`) whose shader reaches `alpha = 1.0` at the top rim (`st.y = 1`). Looking up reveals five stacked grey PVC pipe rims floating in the sky.
2. **Everything structural except walls uses unlit `MeshBasicMaterial` + sharp 90° boxes + flat `dFdx/dFdy` face normals** (`audit-03`, `audit-05`, `audit-08`, `audit-10`): Every wood ceiling beam, corner pilaster, picture frame, brass doorway ring, plaque, and Atrium door kiosk ignores lighting, fresnel, and specular entirely, while curved arches/tunnels compute flat-triangle normals via `cross(dFdx(p), dFdy(p))`.
3. **Distant pavilions literally float in midair past 63m** (`audit-10`): Through the left portal of *Rooms for an Echo*, a diagonal pavilion hovers above bright sky because `floorShader` replaces ocean water with `skyDome()` between `31m` and `63m` (`shaders.ts`), erasing the sea underneath far buildings.
4. **No tone mapping, zero selective bloom, and zero atmospheric distance fog** (`audit-02`, `audit-05`, `audit-07`): Both `WebGLRenderer` instances render in default `NoToneMapping` and clamp colors manually in display space (`clamp(0..1)`). Bright oculus rims, light-mode cutouts, and warm gallery track pools hard-clip flat instead of rolling off with `AgXToneMapping` + subtle HDR bloom and aerial haze.
5. **Standalone Atrium "door boxes", a broken lookback bridge, and a `TODAY` plaque mismatch** (`audit-03`, `audit-06`, `audit-09`, `audit-11`): Four Atrium doors are boxy concrete kiosks dropped inside the colonnade with fake geometric interiors; the `TODAY` lintel reads *The Cold Larder Herbarium* while leading into *The Weight of Air*; and walking out of *The Weight of Air* hits four giant brass hoops (`World.vista()`) blocking the doorway into an un-pooled `AtriumLandmark`.
6. **Hard-edged rectangular ASCII cutouts overlapping the horizon & zenith smear** (`audit-01`, `audit-02`, `audit-07`, `audit-12`): `aperture()` slices boxy black/white tiles straight down near the waterline and behind the scarlet silk, while `atmosphere()` smears the top 30% of every skybox (`uv.y > 0.71`) into a flat monochrome disc right inside the Atrium oculus.

---

## Part 1 — Brutally Honest Visual & Architectural Audit

### Views Captured & Inspected (`1440×900`)

| Shot | Route / State | Key Observations |
| :--- | :--- | :--- |
| `/tmp/audit-01-atrium-landing-dark.png` | `/` Dark Landing | Strong composition & scale; **oculus pipe caps**, boxy left door kiosks, horizon seam behind north arch, `TODAY` plaque vs *Weight of Air* exterior mismatch. |
| `/tmp/audit-02-atrium-landing-light.png` | `/` Light Landing | **Top nav contrast failure** (`Exhibitions`, `Collection` dark ink over mid-grey coffers); blinding `#fff` cutout squares in oculus; clipped oculus rim. |
| `/tmp/audit-03-atrium-closeup-arch-pool.png` | `/` Explore near monolith & pool | **Mirror-flat glass pool** with sharp 1px aliased rim; monolith contact shadow circular vs rectangular plinth; `COLLECTION` box looks like a free-standing kiosk. |
| `/tmp/audit-04-atrium-look-up-oculus.png` | `/` Explore `O` (Oculus) | **Smoking gun:** 5 nested grey cylinder edges inside oculus; flat zenith sky blur (`uv.y > 0.71`); slight polygonal stepping on coffer curves (`dFdx/dFdy`). |
| `/tmp/audit-05-weight-of-air-interior.png` | `/museum/2026-12-11` | Strong paintings & floor reflection; **unlit `MeshBasicMaterial` frames, track cans, ceiling rings, and vertical corner black lines**; empty center floor. |
| `/tmp/audit-06-bridge-lookback-atrium.png` | `/museum/2026-12-11` (`-1` tunnel) | **Giant 4 brass hoops (`World.vista()`) block the bridge**, missing in `/`! `AtriumLandmark` interior pool is unreflective matte dark slate; 4 flat yellow squares in north soffit. |
| `/tmp/audit-07-bridge-sky-transition.png` | `/museum/2026-12-11?view=bridge` | Scarlet silk shader is lovely, **but** floats with zero tether/depth anchor; boxy black ASCII cutouts cut right across horizon & mirror heavily in flat sea; bright seam on right horizon. |
| `/tmp/audit-08-other-exhibit-interior.png` | `/museum/2026-12-12` (*Cold Larder*) | Beautiful stone relief & art; **ceiling wood lattice beams & vertical corner trims are flat unlit MS-Paint brown boxes** (`MeshBasicMaterial`); wall plaques unreadable; floor-wall seam lacks skirt shadow. |
| `/tmp/audit-09-atrium-doorway-closeup.png` | `/` Explore facing NW doors | `ARCHIVE & ROOMS` + `EXHIBITIONS` + `COLLECTION` read like 3 boxy concrete bus shelters inside the colonnade with fake glowing orange interior blocks. |
| `/tmp/audit-10-rooms-for-an-echo.png` | `/museum/2026-12-09` (*Rooms for an Echo*) | **Smoking gun:** distant pavilion through left arch **floats in midair** above sky; dark horizontal gap above *The Last Orchard* portal; flat unlit lattice beams; baseboard tabs clip doorway base. |
| `/tmp/audit-11-atrium-door-box-closeup.png` | `/?explore=1` facing East box | `OPENING GALLERY` kiosk sits isolated in an open arch with sea behind both flanks; hard sky-to-water horizon line; no pool shoreline softness. |
| `/tmp/audit-12-bridge-kitty-corner-view.png` | `/museum/2026-12-11?view=bridge` panned | Clear view of ocean wave normal cutoff around 31–53m turning into flat sky-reflection band; sharp dark ASCII blocks reflected in water. |

---

### Deep-Dive Technical Diagnosis

#### A. Post-Processing, Tone Mapping & Color Grading
* **Current code (`src/museum/atrium.ts#L260`, `src/museum/visitor.ts#L127`, `src/museum/shaders.ts#L3-L5`, `src/museum/atrium-materials.ts#L2-L5`):**
  * Neither `WebGLRenderer` configures `toneMapping` (defaults to `THREE.NoToneMapping`).
  * Every fragment shader manually works in display sRGB, applies `clamp(result, 0., 1.)`, and converts back with `sRGBTransferEOTF(...)` + `#include <colorspace_fragment>`.
  * **Visual result:** Zero highlight roll-off (`audit-02`, `audit-04`), zero natural light bloom/halation around warm doorway reveals (`audit-09`) or gold inlays, and zero separation between "bright surface" and "true light emitter" (the track-light lenses in `chamber.ts` and the ceiling oculus ring both clip at `1.0`).
* **Upgrade Path:**
  * Render into a `THREE.HalfFloatType` `EffectComposer` target (`WebGLRenderTarget` with `samples: 4` MSAA in WebGL2!) and run shaders in **true HDR linear space** (removing manual `clamp(..., 0., 1.)` on emissive lamps, oculus sky, sun specular glints, and ASCII gleam).
  * Add `UnrealBloomPass` (high threshold `~0.95`, soft radius `0.45`, restrained museum strength `0.14–0.22`) followed by `OutputPass` with **`THREE.AgXToneMapping`** (`toneMappingExposure = 1.0`). *AgX* preserves hue saturation on warm tungsten stone and scarlet silk without turning highlights chalky yellow.
  * Add subtle screen-edge **radial vignette + micro film grain** in the final composite pass (replacing per-shader `fleck(gl_FragCoord.xy)` screen-space dither noise).

#### B. Oculus Light Shafts, Smooth Normals & Architectural Silhouettes
1. **Fix the 5 Visible Oculus Cylinder Caps (`src/museum/atrium-landmark.ts#L592-L606`, `src/museum/atrium-materials.ts#L263-L285`):**
   * *Root cause:* `new T.CylinderGeometry(1, 1.22, 56, 48, 1, true)` centered at `y = 28` terminates at `y = 56` (right inside the `y = 58` oculus!), and `beamFragment` computes `soft = smoothstep(0., .26, st.y) * (.19 + .81 * st.y)`, which is **`1.0` at the top edge (`st.y = 1`)**! Five additive cylinders (`0.19` each) viewed from beneath pile up into opaque grey tubes with sharp circular openings.
   * *Fix:* Extend the shaft origin **above** the oculus (`y = 62`), taper alpha cleanly to `0.0` at **both** ends (`smoothstep(0.0, 0.25, st.y) * (1.0 - smoothstep(0.55, 0.96, st.y))`), sharpen the Fresnel edge falloff (`pow(abs(dot(normalize(v.xz), normalize(n.xz))), 3.2)`), lower opacity (`0.045` per cone with soft noise modulation), or switch to **camera-aligned volumetric god-ray sheets** that cross-fade with view angle so you never see circular tube openings when looking straight up (`O` key).
2. **Replace `dFdx/dFdy` Flat Face Normals (`src/museum/atrium-materials.ts#L63`, `src/museum/shaders.ts#L315`):**
   * *Root cause:* `vec3 n = normalize(cross(dFdx(p), dFdy(p)));` ignores vertex normals completely and forces flat-shaded polygon facets on every arch, coffer ring, and circular portal tunnel.
   * *Fix:* Call `geometry.computeVertexNormals()` (using split vertices only across intentional sharp architectural creases via `toCreasedNormals(geometry, Math.PI / 6)` from Three's `BufferGeometryUtils`!) and pass smooth `varying vec3 worldN` from the vertex shader. Instant curved concrete smoothness on every arch and rotunda ring!
3. **Eliminate Knife-Edge 90° Box Geometry:**
   * *Root cause:* `Batch.box(...)` (`atrium-landmark.ts`), `chamber.ts` trim/frames/lintels/plinths, and `directory` monolith all emit raw 6-quad `BoxGeometry` with zero edge catchlight.
   * *Fix:* Add a tiny `chamferBox(w, h, d, bevel = 0.014)` helper (or `RoundedBoxGeometry` with `segments: 2`) for hero foreground geometry: the bronze monolith, door jambs, gallery benches/plinths, and picture frame moldings. Even a **1.2–1.8 cm chamfer** catches specular edge highlights (`spec` from sun/track lights) that scream physical milled stone & bronze instead of CG primitives.
4. **Upgrade Atrium Doorways from "Free-Standing Kiosks" to Integrated Pier Portals (`audit-09`, `audit-11`):**
   * *Root cause:* Currently, non-north doors (`EXHIBITIONS`, `COLLECTION`, `ARCHIVE & ROOMS`, `OPENING GALLERY`) are rectangular `Batch.box` booths standing awkwardly inside/across the circular colonnade bays, with 3 glowing inner boxes pretending to be an interior hallway.
   * *Fix:* Under the **Seamless 4-Wing Hub** architecture (Part 4), **eliminate all fake boxy door kiosks**! Every cardinal bay becomes a genuine deepened architectural portal pier integrated flush into the colonnade ring, opening directly onto a real ocean causeway leading to real pavilions across the water.

#### C. Eliminating `MeshBasicMaterial` in Gallery Interiors (`audit-05`, `audit-08`, `audit-10`)
* **Root cause (`src/museum/chamber.ts#L173`, `#L618`, `#L633`):**
  * `this.trim` merges **every** picture frame, corner vertical pilaster, dado rail, baseboard, ceiling wood beam/lattice, oculus bronze ring, doorway reveal ring, and track-light fixture into `new T.MeshBasicMaterial({ color })`!
  * Paintings (`this.panels`) and plaques (`this.mesh(..., new T.MeshBasicMaterial({ map: label }))`) also use `MeshBasicMaterial`.
* **Visual damage:** In `audit-08` and `audit-10`, the dark walnut walls and normal-mapped stone look tactile and dramatic, while the **ceiling lattice beams and vertical corner strips look like flat unlit brown stickers** (`#28150e`, `#482315`) pasted on top! And the doorway rings look like flat pastel-yellow 2D arcs (`#deb177`).
* **Fix:** Replace `MeshBasicMaterial` across `Chamber` with two lightweight custom shaders (or `MeshStandardMaterial` / lightweight unified `trimFragment` + `paintingFragment`):
  * **`trimFragment`:** Reads per-vertex `kind` (`0 = painted wood/metal trim`, `1 = brushed bronze/gold inlay`, `2 = warm lamp lens`), computes `dot(N, trackLight)` + `dot(N, skylightDown)` + Fresnel edge sheen + subtle procedural wood/brushed-metal grain + vertical floor/ceiling AO! Zero extra draw calls (still batched into 1 merged mesh per room!).
  * **`paintingFragment`:** Models realistic canvas/paper micro-tooth (`fibre` / `linen` normal perturbation from `lacing.webp` / `photopaper.webp` already in `public/architecture/`!), subtle **top-down track-light falloff** (brightening the upper-center slightly while preserving color fidelity), **inner rabbet frame shadow** (`2 cm` border darkening), and subtle **angle-dependent varnish / museum-glass specular reflection** (`pow(1.0 - max(dot(N, V), 0.), 4.0)`) so paintings feel physically hung inside the room!
  * **Mitered 3-Step Frame + Matboard + Plaque Polish:** Give frames a sloped chamfer profile (`lip -> rabbet -> recessed matboard -> canvas`), render wall plaques onto a satin-anodized dark bronze shader with higher DPI (`1024×546`) and crisp museum typography (`DM Sans` + `Newsreader` matching the web UI instead of system `Arial`/`Georgia`!).

#### D. Solving Gallery Empty-Center & Doorway Seam Bugs (`audit-05`, `audit-08`, `audit-10`)
1. **Doorway Exterior Black Gap & Baseboard Clipping (`audit-10`):**
   * *Root cause:* In `chamber.ts#L745`, the exterior doorway casing `this.box(wall, casing, SPAN, 0.06, 3.15, 0, HEIGHT - 0.022, -1.575)` sits slightly below `HEIGHT + 0.045`, while the neighboring `exteriorShell()` / `Shore` wall ends at `HEIGHT`, leaving a thin dark gap above the outer portal ring (`audit-10` right doorway). Meanwhile, the interior baseboard (`chamber.ts#L569-L591`) splits at `base = sqrt(PORTAL^2 - LINTEL^2)` and butts harshly against the curved portal reveal without a stone threshold sill!
   * *Fix:* Add a **chamfered stone threshold plinth & portal sill** spanning the doorway width (`y = 0..0.03m`), terminate baseboards cleanly into **vertical stone jamb blocks** flanking the portal circle, and overlap the outer casing parapet cap (`+0.08m`) with the exterior frieze!
2. **Gallery Architectural Grounding & Center Props:**
   * Add a **low monolithic gallery bench** (`2.6m × 0.72m × 0.44m`, dark honed basalt/walnut with soft baked floor contact shadow) positioned off-center or beneath the circular oculus brass floor ring—giving instant human scale inside every room! (Keep collision-free or slim collision circle `0.45m` so `1`–`6` camera framing never intersects it.)
   * Add a subtle **skylight volumetric cone + floating gallery dust motes** beneath the `HEIGHT + 1.5m` ceiling drum (reusing `Atrium`'s tiny additive dust shader at 15% density) to tie the sunlit floor pool (`pool`) visually to the skylight above!
   * **Wall Corner Ambient Occlusion:** Notice the harsh black vertical line at every octant corner (`chamber.ts#L567`: `seam = '#171515'`). Replace that black stripe with a smooth **recessed architectural shadow gap** (`3cm` inset joint shaded by wall gradient) and increase corner shader AO spread (`smoothstep(0., 1.85, side)`).

#### E. Ocean, Floating Distant Pavilions & Skybox Cutouts (`audit-07`, `audit-10`, `audit-12`)
1. **Fix the Floating Distant Pavilions (`src/museum/shaders.ts#L551-L556`):**
   * *Root cause:* In `floorShader`, at distance `d > 31m`, `water` blends into `skyDome(normalize(ray))` and hits **100% sky dome color by `d = 63m`**. Any pavilion sitting at `u=±2, v=±2` (`d = 64m..90m`) sits **on top of sky-colored water**, making it appear to float mid-air in front of the horizon (`audit-10`, left arch!).
   * *Fix:* **Never replace water with raw `skyDome()` at `63m`!** Keep the ocean surface physically water-colored (`deep + fresnel * skyReflection`) all the way to the `172m` plane edge (`fade` to atmospheric **horizon fog** only at `120m..170m` — matching `atrium-materials.ts`!), and apply the **exact same exponential distance fog (`exp(-dist * fogDensity)`)** to `Shore`, `Chamber` exteriors, and `Installation`s so distant pavilions sit firmly *in* dark reflective water while softly receding into horizon mist!
2. **Fix Water-Building Shoreline Seams (`audit-07`, `audit-11`, `audit-12`):**
   * Add a **`-0.8m` submerged dark stone plinth apron** beneath every `Chamber`, bridge edge, and `Atrium` foundation (so wave troughs never expose underside air), increase shoreline AO darkening (`water *= 0.45 + 0.55 * smoothstep(0., 1.8, shade)`), and break up the synthetic uniform sine-wave foam ring (`foam`) with multi-octave noise (`stone` / `slate` texture lookup).
   * In the **Atrium Reflecting Pool** (`atrium-materials.ts#L181-L200`), soften the mirror-glass look with subtle micro-ripple refraction (`0.008`), deeper teal-slate subsurface absorption (`deep`), and a chamfered bronze curb with anti-aliased edge AO so the pool reads as **still architectural water**, not a black obsidian glass pane.
3. **Elevate the 2D Skybox Cutouts & Zenith (`src/museum/shaders.ts#L126-L220`):**
   * *Root cause:* `aperture()` cuts hard, uniform-contrast rectangular voids right down to `d.y = 0.03` (creating giant jagged black silhouettes behind the scarlet silk in `audit-07`, reflected as black Tetris chunks in the water, and blinding `#fff` squares inside the light-mode oculus in `audit-02`). Also `atmosphere()` averages `uv.y > 0.71` to a single flat color, blurring the zenith inside the oculus (`audit-04`).
   * *Fixes:*
     * Keep cutouts primarily in the **upper sky band (`d.y > 0.18`)** during steady-state room viewing (only descending toward the horizon along the active `bridgeMix` rift during bridge crossings!), so pavilions and outdoor sculptures like the scarlet silk read cleanly against atmospheric clouds instead of fighting giant black blocks.
     * In **Light Mode (`voidLight = 1`)**, lower cutout glare from clipped `#fff` (`244/255`) to soft luminous alabaster (`#dde2e0`) with crisp dark-graphite glyph shimmer (`#5e6864`) so light-mode oculus cutouts look intentional and poetic, not like unloaded white boxes (`audit-02`).
     * Remove or raise the `uv.y > 0.71` cap blur (`0.88..0.99` gentle pole feathering instead of `0.71`) so real zenith clouds & stars appear crisp inside the Atrium oculus (`audit-04`).
     * Add subtle **per-skybox color-matched horizon mist** (`skyHorizonTint`) so the `blue-sky` / `air-sky` horizon band doesn't glow blinding white against dark water on one side (`audit-07` right edge).
4. **Light-Mode Atrium Top Navigation Contrast (`audit-02`, `src/views/threshold.css#L60`):**
   * Strengthen the top-edge `--veil` gradient scrim in `[data-theme='light']` (`linear-gradient(rgb(var(--veil) / 0.88), rgb(var(--veil) / 0.42) 10%, transparent 24%)`) or add a subtle pill backdrop on `.top-links` in light mode so `Exhibitions`, `Collection`, and `About` remain razor-legible over the dome coffers.

---

## Part 2 — Prioritized Upgrade Matrix (Visual Leap vs. Effort)

| # | Upgrade | Visual Leap | Effort | GPU Impact | Primary Touchpoints |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **1** | **Fix Oculus Light-Beam Cylinder Caps** (taper top & bottom alpha, raise origin above `y = 60`, softer Fresnel) | **10 / 10** | **Small** (1 hr) | Neutral / Faster | `src/museum/atrium-landmark.ts#L592-L606`, `src/museum/atrium-materials.ts#L263-L285` |
| **2** | **Fix Floating Distant Pavilions** (remove `31..63m` `skyDome` water wipeout; add matching distance horizon fog to water + `Shore` + exteriors) | **9 / 10** | **Small** (2 hrs) | Neutral | `src/museum/shaders.ts#L551-L556`, `src/museum/shore.ts` |
| **3** | **Smooth Vertex Normals (`toCreasedNormals`)** replacing `cross(dFdx(p), dFdy(p))` on arches, coffers, and portals | **9 / 10** | **Small** (2 hrs) | Negligible | `src/museum/atrium-landmark.ts`, `src/museum/atrium-materials.ts#L63`, `src/museum/shaders.ts#L315` |
| **4** | **Replace `MeshBasicMaterial` Trim, Ceiling Beams & Frames** with lightweight lit `trimFragment` (diffuse + Fresnel + metallic sheen + AO) | **9 / 10** | **Medium** (4–6 hrs) | +1–2% frag | `src/museum/chamber.ts#L170-L174`, `src/museum/shaders.ts` |
| **5** | **HDR Pipeline (`AgXToneMapping` + HalfFloat `EffectComposer` + Subtle `UnrealBloomPass`)** | **9 / 10** | **Medium** (4 hrs) | +8–12% (desktop; skip bloom on `compact`) | `src/museum/atrium.ts`, `src/museum/visitor.ts`, shaders |
| **6** | **Lit Canvas / Paper Texture + Varnish Glint on Paintings** + mitered beveled frame molding & recessed matboard | **8 / 10** | **Medium** (4 hrs) | +1–2% frag | `src/museum/chamber.ts#L614-L639`, `src/museum/shaders.ts` |
| **7** | **Refine 2D Skybox Cutout Band & Light-Mode Contrast** (keep steady-state cutouts above `d.y > 0.18`; fix `uv.y > 0.71` zenith smear; fix light-mode `#fff` clip + header veil) | **8 / 10** | **Small** (2 hrs) | Neutral | `src/museum/shaders.ts#L126-L220`, `src/views/threshold.css#L60` |
| **8** | **Fix Doorway Baseboard Clipping, Exterior Portal Cap Gap & Corner Seam AO** | **8 / 10** | **Small** (2–3 hrs) | Neutral | `src/museum/chamber.ts#L566-L593`, `#L691-L773` |
| **9** | **Gallery Centerpiece Bench + Skylight Volumetric Shafts + Dust Motes** | **8 / 10** | **Medium** (4 hrs) | +2% | `src/museum/chamber.ts`, `src/museum/plan.ts` |
| **10** | **Chamfered Foreground Geometry (`RoundedBoxGeometry` / beveled plinths)** on monolith, portals, pedestals & frames | **7 / 10** | **Small–Medium** (3 hrs) | +2k verts (tiny) | `src/museum/atrium-landmark.ts`, `src/museum/chamber.ts` |
| **11** | **Water Shoreline Plinths, Pool Micro-Ripple & Contact AO** (submerged `-0.8m` apron, pool water tuning, monolith rectangular floor AO) | **7 / 10** | **Medium** (3–4 hrs) | +1% | `src/museum/atrium-materials.ts`, `src/museum/shaders.ts`, `src/museum/shore.ts` |
| **12** | **High-DPI Editorial Wall Plaques** (match `DM Sans` / `Newsreader` + dark anodized plaque shader) | **6 / 10** | **Small** (1–2 hrs) | Neutral | `src/museum/chamber.ts#L80-L92`, `#L627-L638` |
| **13** | **Full Unified Seamless World + Elimination of Boxy Door Kiosks** *(Architectural Blueprint below)* | **10 / 10** | **Large** (2–3 days) | **Net Faster** (1 renderer, 1 reflector!) | `App.tsx`, `Atrium`, `World`, `Visitor`, `labyrinth.ts` |

---

## Part 3 — Architectural Blueprint: 100% Seamless Atrium ↔ Exhibits

### Root Causes of Today's Split & Discontinuity

Today Hypereal maintains **two completely separate 3D engines** and **two conflicting geometric truths**:

| Aspect | `/` (`Threshold.tsx` + `Atrium`) | `/museum/:id` (`Gallery.tsx` + `Visitor` + `World`) | Resulting Friction |
| :--- | :--- | :--- | :--- |
| **Renderer & Canvas** | Creates `WebGLRenderer #1` + `Reflector` (`390×390`) | Destroys `#1`, creates `WebGLRenderer #2` + `Reflector` (`172×172`) | Brief black/veil transition flash, shader recompile, lost GPU cache, reloaded GLBs |
| **Rotunda Mesh** | `Rotunda(..., interior=true)` with live reflective basin pool | `AtriumLandmark` (`interior=false`) with **dead matte black floor** (`kind=10`, no pool reflection!) | Lookback (`audit-06`) shows a flat dark floor inside the Atrium instead of water |
| **North Pavilion** | Fake static `openingPavilion()` hardcoded to `2026-12-11` stone + fake `"The Weight of Air"` lintel while Atrium sign says **`TODAY: The Cold Larder Herbarium`**! | Real `Chamber` + `World` loaded at `rank 0` | Plaque lies (`TODAY` leads to `2026-12-11`), and `World.vista()` spawns **4 giant brass hoops blocking the bridge** (`audit-06`) that don't exist in `/`! |
| **Coordinate Axes** | Straight world axes (`North = -Z`) | `45°`-rotated diagonal `onAxis(u, v)` (`+u = NE`, `-v = NW`), forcing `atrium.root.rotation.y = -OCTANT` | Awkward coordinate translations and duplicated shaders (`paving` vs `floorShader`) |

---

### Target Architecture: One Persistent `MuseumStage` Across All Routes

Lift **one persistent WebGL `<canvas>` and `MuseumStage` controller** into `src/App.tsx` (mounted once for the entire session, sitting permanently behind React Router's UI overlays). Route changes **never unmount the canvas or destroy the `World`**.

```mermaid
flowchart TB
    App["App.tsx (Persistent Root)"] --> Stage["Persistent Canvas + MuseumStage (Single WebGLRenderer + EffectComposer)"]
    App --> UI["React Router HUD / Editorial Layer"]

    Stage --> World["Unified World Scene (Single Reflector + VoidSky + Shore + Chambers)"]
    Stage --> Rig["CameraRig State Machine"]

    World --> Hub["Hub Node (0,0): Single Rotunda (Real Reflecting Pool + 4 Open Wing Portals + Olive Tree + Interactive Monolith)"]
    World --> Wings["Dynamic 5×5 Tile Window (Real Chambers + Installations + Shore LOD)"]

    Rig -- "route: /" --> Hero["Mode: HERO (Static match-cut still → instant cross-fade to live Hero pose)"]
    Rig -- "Explore atrium" --> AtriumWalk["Mode: ATRIUM_WALK (Walk entire rotunda + all 4 bridges freely)"]
    Rig -- "Walk onto Wing Bridge (|axis| > 46m)" --> SeamlessCross["Seamless Rebase + history.replaceState('/museum/:id')"]
    SeamlessCross --> GalleryWalk["Mode: GALLERY_WALK (Zero reload, continuous velocity & sky transition)"]
    Rig -- "route: /exhibitions, /collection, /rooms, /about" --> Paused["Mode: PAUSED (rAF halted at 0% GPU behind editorial sheet; instant <16ms resume)"]
```

### Concrete Implementation Plan (5 Clean Steps)

1. **Mount One Persistent Canvas at App Root (`src/App.tsx`):**
   * Move `<canvas>` out of `Threshold.tsx` and `Gallery.tsx` into a singleton `<MuseumViewport />` inside `src/App.tsx`.
   * Expose a lightweight `useMuseumStage()` React context/ref so `Threshold` (hero/explore HUD), `Gallery` (work focus/compass/floorplan HUD), and `Viewer`/`Rooms` (pause/teleport) all drive the **exact same `MuseumStage` instance**.
   * When visiting non-3D routes (`/exhibitions`, `/collection`, `/about`, `/rooms`), set `stage.setPaused(true)` and fade opacity via CSS—keeping WebGL context, compiled shaders, skyboxes, and `Reflector` warm in VRAM for instant `<16ms` return.

2. **Make `Rotunda` a True Node Inside `World` (One `Reflector`, Zero `AtriumLandmark` / `openingPavilion`):**
   * Delete `AtriumLandmark` and `openingPavilion()` entirely. Whenever `(0, 0)` (the Hub) is within the active tile window (`Math.abs(u) <= 3 && Math.abs(v) <= 3`), `World` mounts the **single real `Rotunda` geometry** (minus its separate floor plane!) at `(0, 0)`—so `World`'s single unified `Reflector` + `floorShader` renders:
     * the **ocean** everywhere outside `r > 29.5m`,
     * the **Atrium wet basalt plaza & reflecting pool** inside `r <= 29.5m` (simply adding a `hub` mask flag to `floorShader` when Hub is centered!), and
     * the **custom exhibit floors** inside every surrounding `Chamber`!
   * **Immediate payoff:** From inside *any* Wing Gate Pavilion looking back toward the Atrium (`audit-06`), you see the **real reflective water pool, real olive tree, real bronze monolith, and real sky cutouts**—and vice versa, from inside the Atrium looking down any bridge, you see the **real `Chamber`** (complete with its real exterior texture, real `TODAY` inscription, and real outdoor sculpture!).

3. **Coordinate Unification & `32m` Rebase Invariance Around a `29.5m` Hub:**
   * Keep `Visitor`/`World`'s floating-point rebasing invariant (**camera always stays within `±16m` of `(0, 0)` while inside galleries**, or inside `±32m` while walking the Atrium!).
   * Align the Atrium cleanly with `World`'s axes (`-OCTANT` rotation or cardinal alignment) and space the **4 Atrium Wing Gate Pavilions at distance `2 × INTERVAL = 64m` from the Hub center `(0, 0)`**:
     * Atrium outer colonnade rim: `r = 29.5m`
     * First Wing Pavilion outer casing: `64.0m - 10.5m = 53.5m`
     * Resulting Ceremonial Causeway length over open water: **`53.5 - 29.5 = 24.0m`** (a dramatic `24m` ocean bridge—more than double the `11m` inter-room bridges—giving room for outdoor installations like the Scarlet Silk right alongside the bridge!).
   * **Seamless Crossing Math:**
     * Standing in the Atrium (`hub` active at local `(0, 0)`), walking along any of the 4 causeways crosses the bridge midpoint (`distance = 29.5 + 12.0 = 41.5m`)—**without reloading!**
     * At `41.5m`, `MuseumStage` **rebases local world coordinates by `64m`** toward that Wing Gate Pavilion (so the Wing Gate Pavilion becomes `(0, 0)` and the Hub shifts to `-64m`), calls `navigate('/museum/' + gateExhibit.id, { replace: false })` (or `history.pushState` synced to React Router), cross-fades the HUD from `atrium-hud` to `walk-head`/`walk-foot` (`300ms` CSS opacity fade), and preserves exact camera `position`, `yaw`, `pitch`, `fov`, and `velocity`!
     * Walking *back* across that `24m` bridge from the Wing Gate Pavilion toward the Hub reverses the rebase at the `22.5m` bridge midpoint and smoothly restores `/?explore=1` HUD—**zero camera jump, zero frame hitch!**

4. **Resolve the `World.vista()` Brass Hoops & `TODAY` Plaque Lies:**
   * **Fix the hoops (`audit-06`):** Relocate the 4 monumental Hypereal brass ellipses (`World.vista()`) out of the walkable path onto a **dedicated floating basalt sea plinth in the NE water quadrant (`~14m` beside the North Causeway)** or suspend them high inside the Atrium rotunda below the oculus as a kinetic brass mobile—so they serve as an unmistakable sculptural landmark without physically ghost-clipping through visitors!
   * **Fix the `TODAY` plaque:** With real `Chamber` loading straight across the North Bridge, the North Wing Gate Pavilion *actually is* `today` (`2026-12-12` *The Cold Larder Herbarium*), wearing its true exterior texture and gilded title—while *The Weight of Air* sits gracefully on its own East Opening Wing causeway!

5. **Instant Frame-0 Landing Match-Cut (`/`):**
   * On initial load of `/`, `<Threshold />` still displays the crisp static high-res match-cut still (or solid dark/light CSS veil matching the exact `Hero` camera pose) until `MuseumStage` finishes compiling shaders and loading `Rotunda` + the 4 immediate Wing Gate `Chamber` exteriors (`~400ms`), then cross-fades smoothly into live WebGL. Clicking **"Enter museum"** triggers a smooth `1.8s` continuous dolly flight *straight out the North Arch across the 24m ocean bridge directly into Today's Exhibition*—zero page reload!

---

## Part 4 — Rethinking the Exhibit Spatial Layout Around the Grand Atrium

### Why `src/museum/labyrinth.ts` Needs a Hub-Native Topology

Today `locate(rank)` packs every exhibition (`2026-12-11`, `2026-12-12`, `2026-12-10`, …, `r0…∞`) into a single 1D square spiral starting at `rank 0`. That creates four structural problems:
1. Only **1 bridge (`rank 0`, `-1` gate)** ever connects to the Grand Atrium; the Atrium's other 4 portals are dead-end UI teleports (`audit-09`, `audit-11`).
2. `walkOrder()` splices *Today's* daily show (`2026-12-12`) into `rank 1`, shifting existing opening commissions (`2026-12-10` *A History of Blue*, etc.) to different coordinates whenever a new day arrives.
3. There is no clean home for **bidirectional daily generation** (stepping *backwards* in time from `2026-12-03` alongside daily forward generation, as outlined in [[../idea-log|Idea Log]]).
4. Numbered infinite rooms (`r0…∞`) are buried behind all daily/opening rooms instead of forming an immediately reachable infinite wing.

---

### Three Compelling Spatial Topologies Compared

```mermaid
flowchart LR
    subgraph OptA["Option A: 4-Wing Cardinal Cruciform Hub (RECOMMENDED)"]
        direction TB
        N["North Wing (v <= -2)<br/>TODAY + Forward Daily Sector"]
        W["West Wing (u <= -2)<br/>CHRONOLOGICAL ARCHIVE<br/>(Past + Backwards Daily)"]
        H["GRAND ATRIUM (0,0)<br/>4 Real 24m Causeways"]
        E["East Wing (u >= 2)<br/>OPENING / PERMANENT<br/>(9 Commissions + Silk/Chair/Suns)"]
        S["South Wing (v >= 2)<br/>INFINITE ARCHIVE (r0…∞)<br/>+ Pattern Room"]
        N ---|24m| H
        W ---|24m| H
        H ---|24m| E
        H ---|24m| S
    end

    subgraph OptB["Option B: 6-Bay Radial Harbor"]
        direction TB
        H6["GRAND ATRIUM<br/>(6 radial 60° piers)"] --> P1["Pier 1: Today"]
        H6 --> P2["Pier 2: Opening"]
        H6 --> P3["Pier 3: Past Daily"]
        H6 --> P4["Pier 4: Backwards"]
        H6 --> P5["Pier 5: Infinite r0…"]
        H6 --> P6["Pier 6: Saved / Curated"]
    end

    subgraph OptC["Option C: Axial Spine + Lagoon Islands"]
        direction TB
        HS["ATRIUM (South Headland)"] -->|36m Grand Pier| TD["TODAY Island"]
        TD --> DL["Forward Daily Chain"]
        TD -->|East Bridge| OP["Opening Archipelago"]
        TD -->|West Bridge| INF["r0…∞ Labyrinth"]
    end
```

#### Option A — 4-Wing Cardinal Cruciform Hub & Disjoint Sector Lagoons *(Recommended)*
* **Geometry & Symmetry:** Aligns with **4 orthogonal bays** (`0°, +90°, 180°, -90°`) of the Atrium's existing `12`-bay (`30°`) colonnade! All 4 arches sit dead-center on existing bay intervals (`0, +3·bay, 6·bay, -3·bay`), opening onto **four `24m` ocean causeways** radiating straight to 4 distinct architectural wings:
  1. **North Arch (`0°`, dead ahead on Landing `/`):** **`TODAY` / Forward Daily Wing (`v <= -2`, `|u| < -v`)**
     * Gate Pavilion `(0, -2)` is **always Today's Exhibition** (`today`, e.g., `2026-12-12` *The Cold Larder Herbarium*), or Today's Pavilion sits at the head while previous forward dailies step outward/backward cleanly (`2026-12-12 → 2026-12-13 …`). *Important design choice:* Either (a) keep `(0, -2)` pinned to `today` so the Atrium's North vista always showcases today's show, moving yesterday's show into the West Archive, OR (b) append new daily rooms chronologically along a clean North boulevard `(0, -2) → (0, -3) → …` (with a direct Atrium `TODAY` placard/fast-walk AND bridge connection to the latest room!). Option (a) makes the North Arch **always** lead physically into Today's room with zero detour.
  2. **East Arch (`+90°`, right of Landing `/` next to Olive Tree):** **Opening / Permanent Collection (`u >= 2`, `|v| < u`)**
     * Gate Pavilion `(2, 0)` is *The Weight of Air* (`2026-12-11`), with its **Scarlet Silk** (`Three Miles, Laid Flat`) billowing over the NE ocean lagoon right between the North and East causeways—visible simultaneously from inside the Atrium's NE arches (`audit-01`), from Today's bridge, and from *The Weight of Air*!
     * Flows organically through the 9 permanent opening commissions (*A History of Blue*, *Rooms for an Echo*, *The Last Orchard*, *Soft Machines*, *The Last Tenant* + floating chair, *How to Carry the Sun* + eclipse suns), giving them **permanent, stable coordinates** that never shift when new daily shows generate!
  3. **West Arch (`-90°`, left of Landing `/`):** **Chronological Archive / Backwards-in-Time Wing (`u <= -2`, `|v| < -u`)**
     * Gate Pavilion `(-2, 0)` anchors the historical archive—ideal home for **yesterday's daily shows** plus **Backwards-in-Time daily exhibitions** (`2026-12-02`, `2026-12-01`, …) expanding outward indefinitely into the western sea.
  4. **South Arch (`180°`, behind Landing camera):** **Infinite Numbered Wing (`v >= 2`, `|u| < v`)**
     * Gate Pavilion `(0, 2)` is **`r0`**, opening directly into the infinite deterministic `r0 → r1 → r2 …` labyrinth and *The Pattern Room*—turning `/rooms` into an actual walkable southern wing right off the Atrium!
* **Why Disjoint Sector Cones (`|lateral| < |primary|`) Are Mathematically Bulletproof:**
  * Every wing owns an expanding triangular wedge (`1` pavilion at distance `2`, `3` wide at distance `3`, `5` wide at distance `4`, …, `2k - 1` wide at distance `k`!).
  * Leaving all 4 diagonal axes (`|u| == |v|`) strictly empty creates **permanent `32m`-wide open ocean lagoons** separating all 4 wings visually from the Atrium all the way to infinity!
  * Compatible **100% unchanged** with Hypereal's `Chamber` octagons (`4` gates `[1, -1, 2, -2]`), `Shore` instancing, `floorShader` `5×5` tile lookup, and `32m` local rebasing!
  * **Catalogue / Saved / Search (`Exhibitions`, `Collection`, `About`)** remain crisp interactive drawers triggered from the Atrium's **Bronze Directory Monolith** + subtle side ambulatory plinths (never fake concrete door boxes!).

#### Option B — 6-Bay Radial Harbor (60° Piers)
* Uses 6 alternating bays of the 12-bay rotunda (`0°, 60°, 120°, 180°, 240°, 300°`) to spawn 6 bridges (`Today`, `Opening`, `Forward Archive`, `Backwards Archive`, `Infinite r0…`, `Curated / Pattern`).
* **Pros:** Maximum radial drama around the circular rotunda; gives every sub-collection its own dedicated radial pier.
* **Cons:** Breaks the `90°` orthogonal `32m` grid (`labyrinth.ts`, `floorShader` `passages[25]`, `Chamber` 4-gate orientation). Connecting a `60°` pier cleanly to an octagonal `Chamber` (`45°` walls) requires custom angled bridges and breaks `INTERVAL`-aligned `32m` rebasing. **Verdict:** High architectural complexity for modest gain over 4 wings.

#### Option C — Asymmetric Axial Spine + Lagoon Archipelago
* Grand Atrium sits on the southern terminus; only **one** grand `36m` axial pier leaves North into Today's Exhibition, which then acts as a junction island branching East (Opening) and West (Archive / `r0…`).
* **Pros:** Keeps the Landing Page `/` hero framing completely unobstructed (no side bridges visible in the peripheral arches if you prefer empty ocean horizon on left/right).
* **Cons:** Leaves 3 of the Atrium's 4 quadrants as passive glass/arches again—defeating the core promise that **every major door in the Grand Atrium physically walks somewhere real across the water**.

---

### Recommended Rollout Roadmap

| Phase | Scope | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 1 — Quick Visual Polish** *(1–2 days)* | High-leverage shader & geometry fixes on current architecture | Kill oculus PVC pipe caps (`atrium-landmark.ts`); fix floating distant pavilions (`shaders.ts`); switch to smooth `toCreasedNormals`; upgrade `Chamber` trim/beams/frames off `MeshBasicMaterial`; add `AgXToneMapping` + subtle bloom; fix `audit-10` doorway/baseboard seams & `audit-02` light-mode nav veil. |
| **Phase 2 — Unified `MuseumStage`** *(2–3 days)* | Merge `Atrium` and `Visitor`/`World` into one persistent WebGL canvas | Lift persistent `<canvas>` to `App.tsx`; remove `AtriumLandmark` & `openingPavilion()`; render `Rotunda` inside `World`'s single `Reflector`; relocate `World.vista()` brass hoops off the causeway; sync route URL cleanly at bridge midpoints with zero reload. |
| **Phase 3 — 4-Wing Cruciform Layout** *(1–2 days)* | Upgrade `labyrinth.ts` & Atrium portals to 4 real walkable ocean wings | Remove fake boxy Atrium door booths; open North/East/West/South `24m` causeways to **Today**, **Opening Collection** (`2026-12-11`..`2026-12-03`), **Past/Backwards Archive**, and **Infinite `r0…∞`** using strict sector cones (`\|lateral\| < \|primary\|`) so wings grow forever across open water lagoons. |
