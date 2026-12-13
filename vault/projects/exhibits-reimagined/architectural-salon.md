---
title: Exhibits Reimagined — Two-Mind Architectural & Curatorial Salon
created: 2026-12-13
updated: 2026-12-13
tags:
  - hypereal
  - architecture
  - exhibits
  - non-euclidean
  - curation
  - webgl2
  - salon
status: consensus-ready
---

# Exhibits Reimagined — Two-Mind Architectural & Curatorial Salon
**Co-Architects:** Gemini 4 Neon × GPT-6.3 Astra (`codex-astra`, read-only consultation)  
**Related:** [[../../idea-log|Idea Log]] · [[../../exhibits-feedback|Exhibits Feedback]] · [[../visual-audit-and-seamless-world|Visual Audit & Seamless World]] · [[../atrium/atrium-brief|Grand Atrium]] · [[../skybox-construct/skybox-construct-brief|Per-Exhibit Skyboxes]]

> [!NOTE] Design Premise & Unfiltered Creative Mandate
> This salon starts from five unfiltered truths about Hypereal today:
> 1. *"The outer structures just feel very prefab and not hand-constructed."*
> 2. *"They're all the same structure, maybe with different textures and accents on the outside, but unique on the inside."*
> 3. *"Explore arrangement of them and that non-Euclidean space idea."*
> 4. *"I really want it to be a bit more dense around the atrium so you can see how expansive the museum is."*
> 5. *"Don't let the current exhibits inform your judgement going forward — the two recent ones were better but none have wowed me. The opening collection is kind of rough."*

---

## Pillar 1 — The Hand-Crafted Monolithic Vessel (*One Iconic Shell, Infinite Patinas*)

### Diagnosis: Why the Octagon Reads "Prefab"
Both architects agree ruthlessly on `src/museum/chamber.ts` and `src/museum/shore.ts`:
- Eight identical `~6.08 m` flat planes extruded `5.95 m` tall with a `1 m`-high `CylinderGeometry` drum perched on top (`shore.ts#L148`) reads immediately as a modular booth dropped onto a pond.
- `Chamber.opening()` builds every doorway out of three verbatim `1.05 m` extruded slices (`3.15 m` total) capped by flat `RingGeometry` trims—repeating the exact same radius across every building.
- The museum floor, bridges, and ocean all share `y = -0.002 m` on a single `Reflector` plane (`world.ts#L470`), so pavilions lack a submerged foundation, water drip line, cantilevered shadow soffit, or bearing masonry thickness.

### Astra vs. Neon Dialogue

> [!QUOTE] **GPT-6.3 Astra's Proposal (*The Tide House*)**
> - Retire the octagon completely for one **monumental `14 × 14 m` square stone block (`6.40 m` to cornice soffit)** seated on a **stepped `19.2 × 19.2 m` dry basalt sea-plinth (`y = 0`)** above **`y = -0.65 m` mean water** with a submerged `-2.40 m` concrete caisson and `-1.00 to -0.425 m` wet basalt course.
> - **Construction craft:** Eight `800 mm` courses of `2.4–3.6 m` staggered ashlar stones, L-shaped corner returns, `55 mm` corner chamfers, `8 mm` eased block arrises, `12 mm` recessed shadow joints, a **`16 × 16 m` cantilevered blade cornice** (`700 mm` band tapering to `350 mm` fascia with an `80 mm` drip groove), and an open rainwater scupper with a bronze downspout staining the right return.
> - **Entrance cut & asymmetrical swooping lantern:** Carve a `5.60 × 5.20 m` flared funnel mouth (`1 m` battered cheeks) narrowing into a `3.60 × 4.20 m` bronze-lined passage, topped by a **`10 × 4 m` asymmetric folded-metal lantern curving up to `+9.20 m`** (`h = 8 + 1.2t²`) on the right side so the entrance orientation reads from afar.
> - **Single-door + walkable exterior quay:** Give every pavilion **one** monumental front portal and wrap a **`2.60 m` public dry stone walk** all the way around its four sides so circulation goes *around* the building rather than punching 2–4 doors through the art walls.

> [!WARNING] **Gemini 4 Neon's Pushback**
> Astra's square massing, `-0.65 m` sea plinth, ashlar masonry joints, scupper staining, and **single-door + circumferential quay** are breakthroughs—especially how a single portal unlocks uninterrupted 360° interiors and zero multi-door stencil recursion. **However, Neon pushes back sharply on two exterior details:**
> 1. **Reject the asymmetric ski-jump roof (`h = 8 + 1.2t²`):** An upward-sweeping curved hood looks stylish on *one* standalone beach house, but repeated across **50–80+ dense pavilions**, an asymmetric tilted ramp creates visual clutter and mid-century canopy noise across the horizon. A **centered, dead-level stepped roof clerestory lantern (`7.2 × 7.2 m`, `+8.35 m` top, horizontal bronze louvers)** delivers the calm, timeless museum stillness of Tadao Ando × Peter Zumthor across the entire archipelago.
> 2. **Reject the `5.6 m` flared funnel splay:** A `5.6 m` wide tapered mouth swallows 40% of a `14 m` facade and adds oblique clip/collision edge cases. Keep the monumental doorway **razor-plumb and architectural**: a **`3.80 m` wide × `5.20 m` tall vertical shadow-gap incision** recessed deeply (`0.80 m` stone reveal + `2.40 m` straight folded-bronze throat = `3.20 m` deep) with a `70 mm` Scarpa black rebate. That vertical bronze canyon still signals the entrance side unambiguously from `120 m` away or from the upper Atrium loggia—without distorting the silhouette.

### Unified Consensus — The Hand-Crafted Monolith Vessel
![[images/01-handcrafted-monolith-vessel.jpg]]

| Architectural Element | Unified Specification (`vessel.ts`) | Craft & Rendering Detail |
| :--- | :--- | :--- |
| **Submerged Caisson & Sea-Plinth** | `17.2 × 17.2 m` caisson to `y = -2.40 m`; `18.3 × 18.3 m` wet basalt step (`-1.00` to `-0.425 m`); **`19.2 × 19.2 m` honed dry quay cap at `y = 0`** (`45 mm` under-drip) | Mean ocean plane drops to **`y = -0.65 m`**. `180 mm` wet capillary band + pale salt efflorescence above waterline; zero floating walls at wave troughs. |
| **Monolith Body** | **`14.0 × 14.0 m`** footprint × `6.40 m` soffit height (`2.60 m` dry perimeter quay on all 4 sides) | Eight `800 mm` horizontal ashlar/board-formed lifts; staggered `2.4–3.6 m` blocks with `55 mm` mitered corner chamfers, `8 mm` beveled edges, `12 mm` recessed joints, and baked vertex AO in reveals. |
| **Monumental Portal Cut** | **Single front incision:** `3.80 × 5.20 m` plumb stone opening → `0.80 m` stone reveal + **`2.40 m` straight folded-bronze throat** (`3.60 × 4.20 m` clear opening) | `70 mm` Scarpa recessed black shadow rebate between outer masonry and `12 mm` folded bronze lining. Exhibition title incised cleanly at eye/hand height on the left jamb stone. |
| **Cantilevered Blade Cornice** | **`16.0 × 16.0 m`** (`1.00 m` overhang on all sides), tapering `700 mm` band → `350 mm` sharp fascia | `90 mm` recessed dark bearing line above walls, `80 mm` soffit drip groove, plus one open bronze roof scupper feeding a vertical stain trace down the right wall & quay apron. |
| **Centered Clerestory Lantern** | **`7.2 × 7.2 m`** stepped architectural light-well box rising to **`+8.35 m`** above `+7.10 m` parapet | Deep bronze perimeter fins at `250 mm` spacing screening a warm/cool opaque inner glow baffle tinted to the exhibition's `lamp` hex color—preserving calm horizontal monumentality across the skyline. |
| **4 Material Patina Families (`InstancedMesh` + `DataArrayTexture`)** | **1.** Vein-cut pale travertine + warm brushed bronze (dark concrete frieze band)<br>**2.** Dark honed basalt + blackened steel<br>**3.** Board-formed architectural concrete + oxidized verdigris copper<br>**4.** Weathered silver limestone + charred cedar eave soffit | Built once in `vessel.ts`, merged by shader role (`stone`, `metal`, `lanternGlow`), and batched across the entire fleet via **`InstancedMesh`** with per-instance `DataArrayTexture` layer index, aggregate/patina seed, dampness, and lamp warmth (**<= 18 exterior draw calls**). |

---

## Pillar 2 — Dense, Expansive Archipelago Around the Grand Atrium

### Diagnosis: Why the Current Museum Feels Empty
With `INTERVAL = 32 m` and `HUB_RADIUS = 29.5 m` (`plan.ts#L72-L73`), the nearest exhibit sits **`64 m`** from the Atrium origin. Even with `WINDOW = 3`, the diagonal wedge filters in `labyrinth.ts` yield at most **3 pavilions per cardinal wing** visible from the plaza—leaving empty water between lonely octagons.

### Astra vs. Neon Dialogue

> [!QUOTE] **GPT-6.3 Astra's Proposal (*Twin-Gatehouse Fork + Upper Atrium Loggia*)**
> - **Staggered dense grid per cardinal wing:** Use local wing axes `(t transverse, r radial)` rotated 4× around the `29.5 m` Atrium (`r = 48 + 22n + 6 floor(n/3)`):
>   - **Row 0 (`r = 48 m`):** Twin gatehouses at `t = ±15 m` (framing a clear `10.8 m` central channel).
>   - **Row 1 (`r = 70 m`):** 5 pavilions at `t = -44, -22, 0, +22, +44 m` (the `t = 0` central vessel sits directly on the Atrium axis!).
>   - **Row 2 (`r = 92 m`):** 6 staggered pavilions at `t = -55, -33, -11, +11, +33, +55 m`.
>   - **Row 3 (`r = 120 m`, cross-canal break):** 9 pavilions at `t = -88..+88 m` (**88 sites across the first 4 rows!**).
> - **Protect diagonal black-water cuts:** Minimum `r - |t| = 26 m` leaves at least `√2 × (26 - 19.2) = 9.62 m` of open diagonal water between cardinal wings, widening outward.
> - **Unlock the Atrium Upper Loggia (`+24.25 m`):** Open the existing elevated gallery ring (`atrium-landmark.ts#L234`) at cardinal bays (`r = 31.5 m` balcony) with a lift beside the monolith. Astra's interactive occlusion simulator shows **7 pavilions** visible straight ahead at bridge height (`12` at a `25°` turn), jumping to **60 pavilions** from the `+24.25 m` upper gallery!

> [!WARNING] **Gemini 4 Neon's Pushback**
> Astra's twin-gatehouse stagger (`r = 48, 70, 92, 120`), `22 m` pitch (`8 m` stone-to-stone gap, `2.8 m` quay-to-quay gap), open `>= 9.62 m` diagonal ocean avenues, and **upper Atrium loggia insight** are phenomenal! **Neon pushes back on three points:**
> 1. **NO "lift booth" in the Grand Atrium:** Adding a mechanical elevator shaft beside the directory monolith would visually pollute the Pantheon serenity we fought to achieve. Instead, integrate **carved limestone stairs within the perimeter piers** at the intermediate/upper bays plus an instant accessible **"Loggia (`V`)" camera glide** matching the existing `Oculus (O)` key!
> 2. **NO unreachable decoy buildings (`idea-log.md` rule):** Astra proposed leaving outer uncommissioned sites closed/unbuilt or skipping connectors. Per Hypereal's core rule (*every visible pavilion across the water must be genuinely walkable*), **100% of built pavilions in the visible archipelago must be bridge-linked and enterable**:
>    - **North Wing (`-2`):** *Today* at `r = 70, t = 0`, flanked by recent daily commissions at `r = 48, t = ±15`, expanding outward by date.
>    - **East Wing (`+1`):** *Opening Flagships* (`Red, Rejected Twice` & `11.4 Square Metres Included` in the `r = 48` twin gatehouses, `The Weight of Air` / permanent commissions at `r = 70+`).
>    - **West Wing (`-1`):** *Archive & Past Editions* (`Two People Carry a Table Upstairs` at `r = 48, t = -15`, chronological archive fanning outward).
>    - **South Wing (`+2`) + Outer Infinite Slots (`r >= 92`):** Deterministic `studiesFor('r...')` focused **1–3 work micro-exhibitions** hosted inside real interior archetypes (`Cloister` / `Nave`)—never empty rooms or fake 6-placeholder clones!
> 3. **Keep distant LOD (`38–95 m`) clean—skip mini interior previews:** Astra suggested mounting small interior preview arrays behind distant doorways at `38–95 m`. At `> 32 m`, a dark deeply-recessed bronze throat with an internal warm/cool bounce gradient looks indistinguishable from a real interior and saves shader complexity and texture reads.

### Unified Consensus — Dense Archipelago Layout & `Shore` v2
![[images/02-dense-atrium-archipelago.jpg]]

- **Cardinal Spine + Twin Fork (`r = 29.5 → 60.4 m`):** A `3.6 m` wide honed basalt spine runs straight out from each Atrium portal to the central quay at `r = 70 m`, splitting via crisp **`2.6 m` diagonal/orthogonal branches at `r = 39.7 m`** directly onto the front quays of the twin `r = 48 m` gatehouses.
- **Public Quay Network:** Every vessel sits inside a `19.2 × 19.2 m` stepped stone quay (`2.60 m` clear deck around all four walls) linked row-to-row and side-to-side by **`2.4 m` stone spans** with recessed bronze edge strips—allowing visitors to stroll effortlessly across an entire waterfront district without ever having to cut through a gallery unless they choose to cross a threshold.
- **3-Tier Instanced `Shore` v2:**
  - `0–38 m`: Full-craft `vessel.ts` shells (`<= 12k tris`, beveled masonry, real bronze throat, scupper stain); only **1** approached pavilion mounts a live interior.
  - `38–95 m`: Instanced mid-LOD (`<= 1,400 tris`), preserving `19.2 m` stepped plinth, `16 m` cornice blade, `7.2 m` lantern, and deep shaded doorway recess (`<= 6` instanced batches).
  - `95–210 m`: Horizon silhouettes (`<= 160 tris`), sharing continuous exponential ocean mist (`1 - exp(-0.009 * max(d - 42, 0))`, rolling to horizon tone at `170–210 m`) with the `260 m` ocean plane (`far = 320 m`).

---

## Pillar 3 — Non-Euclidean "Bigger on the Inside" Stencil-Portal System

### Astra vs. Neon Dialogue

> [!QUOTE] **GPT-6.3 Astra's Proposal (*Dual-Scene Bidirectional Stencil Portal + Shared 2.4 m Sleeve*)**
> - Maintain **two completely independent 3D scenes** (`Exterior Ocean World` and `Interior Room Scene`) sharing **one identical `2.40 m` straight folded-bronze passage sleeve** (`s ∈ [-1.20, +1.20]` along the doorway axis).
> - **Separate physical crossing from render masking:**
>   - While outside (`s < 0`), the **exterior** owns the sleeve and places the stencil aperture at the far end (`s = +1.20 m`).
>   - The moment eye position crosses **`s = 0`**, ownership flips atomically to the **interior** (`C_room = M · C_sea`), which owns the identical sleeve and places the reverse stencil aperture behind the viewer at **`s = -1.20 m`**.
>   - **Result:** The active portal mask is ALWAYS **`>= 1.20 m`** from the camera (`near = 0.052 m`), completely eliminating near-plane clipping, z-fighting, and reversal flicker!
> - **5-Pass WebGL2 Frame (`World.renderView`)** with `stencil: true`, local fullscreen depth reset at `z = w` (`AlwaysDepth`), `stencilWrite = true` + `stencilWriteMask = 0` on Three.js read-only passes, and half-space clipping (`s >= +1.20` going in, `s <= -1.20` going out).
> - **Ocean `Reflector` decoupling:** Move water from `y = -0.002` to **`y = -0.65 m`**, move plaza/quays onto dry meshes, remove `Reflector.onBeforeRender`, run `oceanMirror.ts` explicitly *including* a portal pass inside the reflected water camera, and use a **clipped inverted geometry pass** (not a second `Reflector`) for the Sunken Court water trough.

> [!WARNING] **Gemini 4 Neon's Pushback**
> Astra's `s = 0` vs `s = ±1.20 m` **shared sleeve split** and **clipped-inverted-mesh Court reflection** are world-class graphics architecture—they completely eliminate the classic WebGL portal traps. **Neon pushes back on two critical pipeline choices:**
> 1. **Don't abandon HDR `AgXToneMapping` + `UnrealBloomPass`:** Astra warned *"avoid screen-space bloom crossing the mask."* The right fix isn't giving up HDR bloom—it's running **all 5 stencil portal passes inside ONE HalfFloat MSAA `WebGLRenderTarget` (`depthBuffer: true, stencilBuffer: true, samples: 4`)**, resolving once at the end of `World.renderView`, and applying subtle `UnrealBloomPass` (`threshold ~0.95, strength ~0.16`) + `AgXToneMapping` *after* the resolved HDR composite! That way zero bloom bleeds during stencil masking, while the warm bronze throat and oculus sunlight glow naturally!
> 2. **Skip nested 5-pass stencil recursion inside `oceanMirror.ts`:** Running a second full stencil pass *inside* the `768×768` water reflection pass just to render a tiny upside-down interior glimpse through the `3.2 m` deep shadowed bronze throat wastes ~35–40% of GPU mirror time for negligible visual payoff. Outside, the `3.2 m` deep bronze throat with a warm/cool backplate looks completely grounded in the water ripples; inside, looking *back out* onto the ocean uses the real mapped `oceanMirror` pass (`inverse(M) · C_room`) so you genuinely see the sunlit waves and distant archipelago shimmering behind you!

### Unified Consensus — Stencil Pipeline & 4+1 Interior Archetypes
```
Exterior Domain (s < 0) ──[s = 0 physical swap]──> Interior Domain (s >= 0)
  Mask plane at s = +1.20 m                         Mask plane at s = -1.20 m
  Clipped interior: s >= +1.20 m                    Clipped exterior: s <= -1.20 m
  C_room = I · inv(E) · C_sea                       C_sea = E · inv(I) · C_room
```

#### Concrete 5-Pass Render Graph (`src/museum/portal.ts`)
1. **Pass 0 (`Prepare` & `oceanMirror`):** Pick the single approached pavilion door (`<= 8 m` from quay center + view hysteresis). If ocean is visible in either view, render `oceanMirror` (`768²` desktop / `448²` mobile, oblique clip at `y = -0.65`, **no nested portal recursion**).
2. **Pass 1 (`Source Scene`):** Clear color, depth `1.0`, stencil `0` on the HalfFloat MSAA depth-stencil target (`autoClear = false`). Render active source opaque geometry + sky (skipping distant doorway proxy on active portal).
3. **Pass 2 (`Aperture Mask`):** Render active doorway quad (`s = +1.20` or `-1.20`) with `colorWrite = false`, `depthTest = true (LEQUAL)`, `depthWrite = true`, `stencilWrite = true`, `stencilFunc = ALWAYS`, `stencilRef = 1`, `stencilZPass = REPLACE`. Foreground jambs occlude the mask automatically!
4. **Pass 3 (`Local Depth Reset`):** Draw fullscreen triangle at `clip.z = clip.w` (`depthTest = ALWAYS`, `depthWrite = true`, `stencilWrite = true`, `stencilWriteMask = 0`, `stencilFunc = EQUAL`, `stencilRef = 1`) writing destination fallback color + `depth = 1.0` *only* inside the portal pixels (preserving all surrounding stone jamb depth!).
5. **Pass 4 (`Destination Scene`):** Render destination sky/ceiling + destination opaque/translucent geometry with `stencilWrite = true`, `stencilWriteMask = 0`, `stencilFunc = EQUAL`, `stencilRef = 1`, clipped strictly to destination half-space (`s >= +1.20` entering, `s <= -1.20` exiting), using homogeneous clipped scissor bounds.
6. **Pass 5 (`Aperture Depth Restore` + Source Translucency + Post):** Re-render the doorway quad (`colorWrite = false`, `depthFunc = ALWAYS`, `depthWrite = true`, `stencilFunc = EQUAL`, `stencilWriteMask = 0`) so source translucent details sort properly in front of the opening, resolve MSAA target, and run `UnrealBloomPass` + `OutputPass (AgXToneMapping)` (and route `postcard.ts` through the exact same `World.renderView`).

#### The Interior Archetypes (All Behind the Exact `14 × 14 m` Exterior Vessel)
![[images/03-noneuclidean-cathedral-nave.jpg]]
![[images/04-noneuclidean-enfilade-sculpture-court.jpg]]

| Archetype | Interior Envelope | Spatial & Lighting Signature | Best Curatorial Fit |
| :--- | :--- | :--- | :--- |
| **I. Cathedral Nave** *(Phase 1 Flagship)* | **`16 × 32 × 24 m`** vertical light-well | Enter under `4.2 m` bronze throat into soaring `24 m` board-formed concrete walls, floating ceiling light baffle, dramatic raking clerestory daylight shafts, monumental `6–12 m` focal wall + basalt bench `14 m` back. | Monumental paintings, diptychs/triptychs, grand color-field works. |
| **II. Three-Room Enfilade** *(Phase 2)* | **`8 → 10 → 12 m` wide × `35 m` deep** (`5 → 7 → 9 m` tall) | Three successive axial halls separated by `1 m` chamfered travertine/bronze portal frames (`3.0 m` → `2.4 m` wide) plus two `1.8 m` quiet side cabinet alcoves and shifting daylight temperature per bay. | Architectural photography, sequential narratives, paired installations & floor pieces. |
| **III. Sunken Sculpture Court** *(Phase 2)* | **`22 × 28 × 12 m`** | Level entry overlook dropping via `10 × 150 mm` travertine steps & parallel `2.4 m` ramp around a mirror-dark **`8 × 12 m` indoor water basin** holding a central 3D sculpture on a plinth (rendered with clipped inverted reflection). | Cast bronze/glass/stone 3D `.glb` sculptures & spatial reliefs. |
| **IV. Ocular Rotunda** *(Phase 3)* | **`Ø 21 × 25 m`** smooth drum | Tangential entry behind a freestanding curved baffle into a soaring cylinder lit by a `1.2 m` annular skylight around a `7 m` suspended oculus disc; curved `240°` tapestry arc or tangent wall chords + central viewing bench. | Woven textiles, panoramic abstractions, sound/light-and-space shows. |
| **V. Brutalist Cloister** *(Phase 3 / Studies)* | **`19 × 19 × 5.4 m`** | `9 m` dry gravel center court ringed by instanced `1.1 m` stone piers at `3.6 m` rhythm creating intimate `2.3 m` chapel walks with grazing top-slit illumination. | Small drawings, photographic contact sheets, focused `1–3` work study rooms. |

---

## Pillar 4 — Curatorial Overhaul (`curator.ts` v2 & New Flagships)

### Ruthless Diagnosis of Today's Collection & Daily Generator
Inspecting `server/opening.ts`, `server/series.ts`, `server/curator.ts`, and the live generated editions (`2026-12-12` *The Cold Larder Herbarium* and `2026-12-13` *The Displaced Lead*) exposes why nothing has truly **wowed** yet:
1. **Trapped in 19th-century whimsical storybook mode:** Nearly every prompt combines a quaint archival noun (`a glove turned inside out`, `a clockmaker's library`) with `One person gives years of their life` + `twist in the back label`. Even good renders (`2026-12-12` scullery sink, `2026-12-13` greyscale aquatint plumb-bob with red ribbon) look like cozy historical book illustrations rather than **electrifying contemporary museum art**.
2. **Severe relief-print & paper-grain bias:** 10/54 opening works are woodcuts/woodblocks, `2026-12-12` produced another woodcut on deckled mulberry paper, and `2026-12-13` produced six near-identical greyscale-plus-red-ribbon aquatints. `curatorialBrief()` only passes `recentTitles` (not `recentMediums` or `recentStyles`) and forces every solo cycle's works 1–5 to copy work `0` as a style image reference!
3. **Architecture-blind installation:** `Chamber` hangs 6 similarly-sized frames at `HANG = 2.14 m` regardless of whether a work wants to be a `12 m` wall-filling canvas, an intimate `30 cm` silver gelatin print in an alcove, a floor cyanotype, or a `3 m` cast bronze sculpture.

### Astra vs. Neon Dialogue

> [!QUOTE] **GPT-6.3 Astra's Proposal**
> - **Commission spatial encounters (`ShowV2` schema):** Pair each show explicitly with a room archetype (`nave | enfilade | court | oculus | cloister`), bespoke `mountId` + physical `dimensionsM`, and real medium families (`oil/color-field`, `lens photography`, `contact photo`, `cast/carved sculpture`, `glass/metal relief`, `fibre`, `drawing`, `print`).
> - **Strict anti-print & anti-fable rules:** Ban relief prints for the first 12 new commissions (`<= 1` per rolling 12 shows thereafter), forbid `"The [Noun] of [Abstract Noun]"` titles, enforce 5+ distinct medium families per 8 main exhibitions, and move from poetic anecdotes to **perceptual/material disputes** that visitors discover physically by moving around the room.
> - **Multi-stage editorial gate:** Generate 3 competing text proposals, build greybox sightlines, hash-deduplicate and run blind VLM critic scoring (`>= 21/25`) plus human sign-off on flagships.

> [!WARNING] **Gemini 4 Neon's Pushback**
> Astra's `ShowV2` spatial schema, medium-family quotas, anti-woodcut cap, and architectural-encounter philosophy are spot-on. **Neon cuts the heavyweight human/greybox gate out of automated `runDaily()`:**
> - An autonomous midnight publisher (`server/publisher.ts`) running within a capped OpenRouter budget **cannot** wait for human sign-off or burn paid image budgets rejecting & regenerating full shows in a loop!
> - **Neon's lean `curator.ts` v2:**
>   1. **3-Candidate In-Prompt Tournament (Zero Extra API Calls):** Ask `google/gemini-3.8-flash` inside **one** structured JSON call to draft 3 radically different contemporary proposals spanning distinct eras/movements (`post-war minimalism / light-and-space`, `conceptual architectural photography`, `raw contemporary impasto / sculpture / fiber`) and output the single strongest one that avoids `recentMediums`, `recentArchetypes`, `recentPalettes`, and `recentMotifs` (tracked across the last 20 shows in SQLite!).
>   2. **Break the `referenceIndex` Monochrome Trap:** On solo cycles, allow **two scale/surface modes** (e.g., macro material close-up vs. full architectural vista) instead of forcing every canvas to mimic work `0`'s exact framing.
>   3. **Reserve strict manual craft + bespoke GLB sculpting for the 3 Opening Flagships** in `server/opening.ts`!

### Unified Consensus — The 3 Opening Flagship "Wow" Commissions
1. **Flagship 01 (`East · Left Gatehouse` · *Cathedral Nave* · Pale Travertine & Brushed Bronze):**  
   ***Red, Rejected Twice*** — *Mara Quill*  
   Three colossal **`3.92 × 8.40 m` unframed oil-on-linen panels** (`12 m` total span across the `24 m` Cathedral Nave focal wall) reproducing two rejected municipal transit vermilions and the single approved middle batch. From the threshold they read as one monumental red wall; as you walk across the `14 m` bench under the raking `+19 m` clerestory slot, specular surface direction (thin glaze vs. thick blade-troweled enamel vs. raw linen tooth) separates the three panels dramatically. Paired with a `24 × 16 cm` brushed aluminum procurement plate and a `5.8 × 1.1 m` overspray canvas on the return wall.
2. **Flagship 02 (`East · Right Gatehouse` · *Three-Room Enfilade* · Board-Formed Concrete & Oxidized Copper):**  
   ***11.4 Square Metres Included*** — *Survey / Architectural Photography & Floor Cyanotype*  
   A legal spatial dispute over a shared corridor turns the `35 m` Three-Room Enfilade itself into the evidence: Room 1 holds two `2.7 × 2.1 m` deadpan large-format architectural photographs sharing a real floor seam; Room 2 stretches a **`1.2 × 9.5 m` full-scale blueprint cyanotype on cotton directly across the walkway floor** beneath your feet (while 4 tiny `18 × 24 cm` silver gelatin prints sit in a side alcove); Room 3 terminates in a **`2.4 × 3.0 m` backlit architectural transparency** showing the opposite side of the disputed wall.
3. **Flagship 03 (`West · Left Gatehouse` · *Sunken Sculpture Court* · Dark Honed Basalt & Blackened Steel):**  
   ***Two People Carry a Table Upstairs*** — *Senda & Orme*  
   A monumental **black-patinated bronze `.glb` sculpture** standing on a travertine island inside the `-1.20 m` sunken reflecting trough: the solid volume swept by a `2.10 × 0.84 × 0.75 m` table rotating through an invisible stairwell turn (inspired by Rachel Whiteread's negative-space casts). Viewed from the upper entry overlook it reads as an abstract brutalist monolith; descending the stepped travertine ramp reveals the four open leg slots mirrored upward in the dark basin water, flanked by two small cast-glass hand-clearance reliefs at the ramp landing.

---

## Pillar 5 — Phased Overnight Implementation Plan (Tonight's Execution Order)

> [!IMPORTANT] Parallel Coordination Rule
> An active worker (`Neon Matrix Skybox Polish`) is finalizing `src/museum/shaders.ts`. Phase 1 starts cleanly in **new isolated modules** (`sites.ts`, `vessel.ts`, `portal.ts`, `oceanMirror.ts`, `rooms/nave.ts`) and updates `world.ts` / `visitor.ts` only after `shaders.ts` settles.

| Phase | Goal & Milestone | Exact Files | Verification Gate |
| :--- | :--- | :--- | :--- |
| **Phase 0 · Baseline & Feature Gate** | Lock current frame/draw baseline (`renderer.info`) and mount new architecture behind clean stage helpers / flag. | `src/museum/plan.ts`, `src/museum/world.ts` | `npm run typecheck && npm test` green. |
| **Phase 1 · Dense Archipelago + Monolith Vessel + Ocean Floor Separation** | **1.** Create `src/museum/sites.ts` (`r = 48, 70, 92, 120 m` twin-gatehouse staggered graph, public `2.60 m` quay graph, diagonal open-water protection, 100% walkable paths).<br>**2.** Create `src/museum/vessel.ts` (`14×14 m` chamfered ashlar monolith, `19.2 m` stepped sea-plinth, `16 m` blade cornice, `7.2 m` centered lantern, `3.8×5.2 m` vertical bronze canyon, 4 patina families via `InstancedMesh` + `DataArrayTexture`).<br>**3.** Extract dry plaza/quays from `Reflector` onto `y = 0` meshes and lower ocean water to `y = -0.65 m` (`src/museum/oceanMirror.ts`, `src/museum/shore.ts` 3-tier LOD, `src/museum/shaders.ts` ocean clip).<br>**4.** Open Atrium `+24.25 m` upper viewing loggia (`atrium-landmark.ts`, `atrium.ts`, `V` vista glide in `visitor.ts`). | `src/museum/sites.ts` *(new)*, `src/museum/vessel.ts` *(new)*, `src/museum/oceanMirror.ts` *(new)*, `src/museum/shore.ts`, `src/museum/atrium-landmark.ts`, `src/museum/atrium.ts`, `src/museum/world.ts`, `src/museum/shaders.ts` | Playwright screenshot from Atrium ground + `+24.25 m` loggia showing 30–60+ grounded vessels in calm mist, zero floating edges, `<= 18` exterior draws, 60 FPS desktop walk. |
| **Phase 2 · Stencil Portal + Cathedral Nave + Flagship 01** | **1.** Build `src/museum/portal.ts` (`s = 0` physical swap vs `s = ±1.20 m` render masks, 5-pass HalfFloat MSAA target, local `z = w` depth reset, shader half-space clip, post-resolve `UnrealBloomPass` + `AgXToneMapping`).<br>**2.** Build `src/museum/rooms/nave.ts` (`16×32×24 m` Cathedral Nave) + unified capsule collision/picking (`plan.ts`, `visitor.ts`, `postcard.ts`).<br>**3.** Hand-author **Flagship 01 (*Red, Rejected Twice*)** as `ShowV2` fixture on East-Left gatehouse. | `src/museum/portal.ts` *(new)*, `src/museum/rooms/nave.ts` *(new)*, `shared/museum.ts`, `src/museum/chamber.ts`, `src/museum/visitor.ts`, `src/museum/postcard.ts`, `src/ui/FloorPlan.tsx`, `server/opening.ts` | Walk from Atrium across twin fork → step inside compact `14 m` vessel → discover `24 m` Nave + 12 m red triptych → walk *backwards* across `s = 0` watching real waves & Atrium reappear with zero flicker (`s = -1.21..+1.21` pixel test). |
| **Phase 3 · Remaining 3+1 Interiors, Flagships 02–03 & `curator.ts` v2** | **1.** Implement `rooms/enfilade.ts` (`35 m` 3-room), `rooms/court.ts` (stepped `-1.2 m` basin + clipped inverted water reflection), `rooms/oculus.ts` (`Ø 21×25 m`), and `rooms/cloister.ts` (`19×19 m` study piers).<br>**2.** Author **Flagship 02 (*11.4 m² Included*)** + **Flagship 03 (*Two People Carry a Table Upstairs* GLB)**.<br>**3.** Ship `server/curator.ts` v2 (3-candidate in-prompt selection, `recentMediums`/`recentArchetypes` SQLite tracking, anti-woodcut cap, contemporary practice expansion) + focused `1–3` work study mapping in `shared/rooms.ts`. | `src/museum/rooms/*.ts` *(new)*, `server/curator.ts`, `server/publisher.ts`, `server/archive.ts`, `server/opening.ts`, `shared/rooms.ts`, `tests/labyrinth.test.ts` | All 4 wings walkable end-to-end; `npm run build && npm test && npm run test:e2e`; dry-run `curator.ts` v2 generates 5 distinct non-woodcut contemporary exhibitions across 4 interior archetypes. |

---

## Reference Archive
- Astra's full standalone treatise & interactive sightline study: `/Users/zadaziri/repos/hypereal_astra/docs/tide-house.html` (and summary at `/tmp/astra_out_arch_salon.md`)
- Nano Banana 3 architectural renders (`$0.1479` total, `1344×756` JPEG):
  - `images/01-handcrafted-monolith-vessel.jpg`
  - `images/02-dense-atrium-archipelago.jpg`
  - `images/03-noneuclidean-cathedral-nave.jpg`
  - `images/04-noneuclidean-enfilade-sculpture-court.jpg`
