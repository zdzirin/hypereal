---
title: Hypereal Idea Log
created: 2026-12-12
updated: 2026-12-12
tags:
  - hypereal
  - roadmap
  - ideas
---

# Hypereal — Idea Log

Working backlog for future explorations, experiments, and upgrades. Open this `./vault` folder directly in Obsidian to split ideas into linked notes (`[[...]]`), tag, or prioritize.

---

## Active Research & Open Questions

### Visual Polish Audit + Seamless Atrium ↔ Exhibits World Blueprint
- **Status:** Audited & Planned (Dec 12, 2026)
- **Tags:** `#art-direction` `#rendering` `#architecture` `#atrium` `#spatial-layout`
- **Project note:** [[projects/visual-audit-and-seamless-world|Visual Audit & Seamless Atrium-to-Exhibit Architecture]]
- **Key findings from live 12-view Chrome walkthrough:**
  - Fix the 5 visible grey cylinder caps inside the Atrium oculus (`atrium-landmark.ts` / `atrium-materials.ts`), floating distant pavilions past `63m` (`shaders.ts`), flat `dFdx/dFdy` normals, and unlit `MeshBasicMaterial` trim/ceiling beams/frames (`chamber.ts`).
  - Add HDR `AgXToneMapping` + subtle selective `UnrealBloomPass` + horizon distance haze + doorway/baseboard/light-mode header contrast fixes.
  - Unify `Atrium` and `Visitor`/`World` into one persistent WebGL `<canvas>` (`MuseumStage`) at `App.tsx` root and replace the 1D spiral (`labyrinth.ts`) with a **4-Wing Cardinal Cruciform Hub** (North: Today/Forward Daily · East: Opening/Permanent · West: Past/Backwards Archive · South: Infinite `r0…∞`).

### Image Model Comparison: Midjourney 9 vs Nano Banana 3
- **Status:** Closed (sticking with `google/gemini-nano-banana-3`)
- **Tags:** `#generation` `#art-direction` `#models` `#decided`
- **Decision (Dec 12, 2026):**
  - Midjourney (including V9) is not available on OpenRouter and has no official public REST API.
  - Sticking with **Nano Banana 3** (`google/gemini-nano-banana-3` in `server/openrouter.ts`), which natively integrates with OpenRouter + style-reference coherence across all 6 works.

### Extensible 3D Outdoor Artifacts (No Redeploy Per Exhibit)
- **Status:** Researching
- **Tags:** `#3d` `#generation` `#architecture`
- **Goal:** Generate a 3D outdoor artifact representing an iconic object from each future exhibit—without needing code changes or redeploys.
- **Current State:**
  - The 3 existing installations—floating scarlet silk (`src/museum/silk.ts`), floating chair + tile floor, and paper suns/eclipse (`src/museum/tides.ts`)—are hand-coded procedural Three.js meshes + custom GLSL shaders hardcoded to opening ranks `0–3` in `src/museum/labyrinth.ts` and `src/museum/world.ts`.
- **How `.glb` fits the existing R2 pipeline (almost 1:1 with paintings):**
  - Stage `/editions/<day>/artifact.glb` in local `data/images/<day>/` right next to `0..5.webp`.
  - Allow `.glb` (`model/gltf-binary`) alongside `.webp` in `server/r2.ts` and `server/media.ts` (`dayOf`, `filesFor`, `serveArt`).
  - `server/publisher.ts` + `npm run storage` then automatically handle atomic R2 upload, retry, midnight embargo (`day <= today()`), and immutable caching.
  - Add optional `artifact` metadata (`model`, `scale`, `elevation`, `motion`) on `Exhibition` (`shared/museum.ts`) and load/dispose dynamically in `World` (`src/museum/world.ts`) via Three.js's built-in `GLTFLoader`.
- **Candidate Generation Approaches (all emit the same static `.glb` → R2 contract, zero browser `eval`, zero redeploy):**
  - [ ] **Preferred — Agentic Procedural Code-to-GLB (e.g., GPT-6.3 Astra / Codex Cloud agent):** Reads the exhibition plan + paintings, writes a bespoke procedural Three.js (or Blender Python) sculpture script like `tides.ts`, runs it in a sandboxed job to export a crisp `.glb` (with vertex colors / textures), and uploads `/editions/<day>/artifact.glb` to R2. Preserves the exact poetic, architectural craft of the opening installations!
  - [ ] **Optional — Image-to-3D API (`fal.ai` / Tripo / Meshy):** Feed a Nano Banana study image into an Image-to-3D endpoint → `.glb` → R2.
  - [ ] **Fallback — Declarative Sculpture DSL:** Curator outputs a validated JSON spec rendered client-side when offline.

---

## Parked Ideas (On the Table)

### Indoor 3D Sculptures & Objects on Plinths (Phase 2)
- **Tags:** `#3d` `#architecture` `#curation` `#glb`
- **Idea:** Several exhibits already describe physical 3D objects/sculptures (*A Globe of Local Weather*, *Left to Their Own Devices*, *Domestic Current*, *Reliquary for a Crested Meadow*, *Cenote Plaster Cast*), currently shown as flat framed photographs on the wall. Render works that carry `work.model` (`.glb`) as actual 3D sculptures on custom-material plinths or glass vitrines in the gallery, with focus/orbit inspection.
- **Prerequisites (included in Phase 1):** Unified `.glb` pipeline (`server/r2.ts`, `server/media.ts`, `GLTFLoader`) and optional `Work.model` schema field in `shared/museum.ts`.
- [ ] Design plinth/vitrine geometry & lighting in `src/museum/chamber.ts` (replacing the wall frame when `work.model` is present).
- [ ] Add 3D orbit/turntable inspection mode inside `src/ui/Viewer.tsx` alongside the 2D magnifier.
- [ ] Generate/author `.glb` models for existing sculptural works in `server/opening.ts`.

### Water Quality Upgrade
- **Tags:** `#rendering` `#shaders` `#visuals`
- **Observation:** The surrounding ocean/water feels very flat right now.
- **Code touchpoints:** `src/museum/world.ts` (`pavement()` using `Reflector`), `src/museum/shaders.ts` (`floorShader`).
- [ ] Explore normal-mapped ripples, depth/Fresnel falloff, shoreline foam/caustics around chamber foundations and bridges, and subtle swell reflections while keeping WebGL performance smooth on desktop & mobile.

### Improving 3D Models & Textures (Blender Pipeline + Per-Exhibit Nano Banana Materials)
- **Tags:** `#3d` `#visuals` `#tooling` `#materials` `#generation`
- **Observation:** Currently every gallery picks from just 5 hardcoded finishes in `src/museum/chamber.ts` (`cast stone`, `blue plaster`, `walnut`, `sea glass`, `eclipse`) sharing `concrete.webp` / `stone.webp`.
- **Per-Exhibit Generated Wall Materials (Nano Banana 3 + Normal Maps):**
  - Curator specifies an architectural surface + `lamp`/`inlay` accent colors tailored to the show (e.g., *charred cedar*, *fluted travertine*, *ochre limewash*, *raw shikkui plaster*, *verdigris bronze*).
  - Generate one `1:1` (`1K`) flat, evenly-lit, tileable albedo texture via Nano Banana 3 (stored as `/editions/<day>/wall.webp` on the same R2 pipeline—zero redeploy).
  - Generate a matching **normal + roughness map** either deterministically via `sharp` (Sobel/height-to-normal, zero extra API cost & guaranteed pixel alignment) or via Nano Banana image-to-image for deeper reliefs, plus seamless edge-blending / stochastic tiling in `wallFragment`.
  - Plug directly into `wallFragment` (`src/museum/shaders.ts`) so existing spotlight pools, grazing skylight, portal sunbeams, and painting contact shadows catch the real surface relief while keeping artworks cleanly lit.
- **Blender Pipeline Question:** Should we also give agents **Blender access** (headless Blender CLI / Blender MCP) to sculpt higher-craft architectural geometry, bake AO/normal maps, and export optimized `.glb` assets?
- [ ] Prototype 1 per-exhibit Nano Banana wall albedo + normal map inside `wallFragment`.
- [ ] Evaluate headless Blender scripting / MCP integration for architectural details and props.
- [ ] Audit existing textures in `public/architecture/` (`concrete`, `stone`, `slate`, `matboard`, etc.) for PBR / normal / roughness upgrades.

### Bidirectional Daily Exhibit Generation (Forward + Backwards in Time)
- **Tags:** `#generation` `#curation` `#archive`
- **Idea:** Each day, generate the new daily exhibit going forward **and** also generate an exhibit stepping backwards in date from the very first daily exhibit—growing the archive in both directions.
- **Code touchpoints:** `server/publisher.ts` (`dueDate`, `runDaily`), `server/archive.ts`, `shared/rooms.ts`, `src/museum/labyrinth.ts`.
- [ ] Decide how backward-dated exhibits slot into the labyrinth spatial layout and budget cap (`HYPEREAL_BUDGET_USD`).

### Logo, Branding & Homepage Refresh → Grand Atrium Project
- **Tags:** `#branding` `#design` `#ui` `#atrium`
- **Project folder:** [[projects/atrium/atrium-brief|Grand Atrium & Landing Page Concept]] (v1 live in `src/museum/atrium.ts` + `src/views/Threshold.tsx`)
- **Next Pass (Queued for 9:06 PM Astra Reset):**
  - [ ] **Scale up the Atrium further:** Push monumental proportions even taller/wider so the rotunda feels truly colossal when walking inside.
  - [ ] **Upgrade olive tree & hanging vines:** Generate bespoke high-craft **Nano Banana 3 botanical textures** (olive bark, crisp olive-leaf alpha atlas, hanging ivy curtain alpha atlas + normal maps) and refine branching/foliage silhouette.
  - [ ] **Make the Atrium more interactive:** Interactive bronze monolith rows (hover/click each destination with live preview/highlight), subtle sound/light feedback on doors, interactive exhibition showcase/placards or seating/overlooks inside the rotunda.
  - [ ] **Meld the Atrium & Exhibit Worlds (Continuous World):** Place the Grand Atrium physically at the origin of the museum ocean so when you walk out into the opening exhibition (`The Weight of Air`) and turn around across the water, **you can literally look back and see the colossal Grand Atrium rotunda rising in the distance** (and walk seamlessly back and forth between the Atrium and the exhibits!).
  - [ ] **No unreachable decoy buildings:** Every distant pavilion visible across the water from the Grand Atrium should be a real, walkable exhibit (part of melding the Atrium & Exhibit worlds into one continuous walkable ocean — no fake background structures you can't reach).
  - [ ] **Juicier Atrium wall textures:** Upgrade the Atrium's piers, arches, and coffered dome with bespoke **Nano Banana 3 board-formed architectural concrete + honed basalt PBR albedo & AI normal maps** so the masonry looks rich and tactile up close.

### Per-Exhibit Skyboxes + Matrix/ASCII Construct Cutouts & Transitions
- **Tags:** `#rendering` `#shaders` `#architecture` `#experiment` `#atmosphere`
- **Project folder:** [[projects/skybox-construct/skybox-construct-brief|Per-Exhibit Skyboxes & Matrix/ASCII Construct]] (Full-dome shimmering Dark/Light ASCII void live in `src/museum/voidSky.ts` + `src/museum/shaders.ts`)
- **Next Pass (Queued for 9:06 PM Astra Reset):**
  - [ ] **Per-exhibit bespoke skyboxes (`/editions/<day>/sky.webp` + Atrium skybox):** Generate a distinct atmospheric skybox for every exhibit (and the Grand Atrium) on the existing R2 pipeline.
  - [ ] **Procedural flat 2D skybox cutouts / glitches:** Carve clean procedural 2D cutout windows/glitches directly into each exhibit's realistic skybox revealing the live shimmering ASCII void dome underneath.
  - [ ] **Cool bridge transitions between exhibit skyboxes:** Rebase-invariant procedural cutout/unraveling transition across the ASCII void dome as you walk between exhibits (keeping pavilions 100% solid!).

### Further LOD for Exterior Exhibit Side Textures (Kitty-Corner Visibility)
- **Tags:** `#rendering` `#lod` `#materials` `#exterior`
- **Observation (Dec 12, 2026):** Exhibits kitty-corner to you (`|u|=1, |v|=1`, ~45 m across the water) currently render only as flat untextured `Shore` color facades (`src/museum/world.ts` only mounts full `Chamber` meshes for center + direct 1-hop gated neighbors, and `detailFade` in `src/museum/shaders.ts` tapers off by `52 m`).
- [ ] Extend exterior material LOD (`exterior.map` + `exterior.normal`) to cover the full surrounding `3×3` / diagonal kitty-corner ring (`hypot(u, v) <= 2.2`) via lightweight exterior-only facade shells or a `DataArrayTexture` on `Shore`, and extend `detailFade` range so kitty-corner pavilions show their real textures crisply across the water.

### Per-Exhibit Atmospheric Conditions
- **Tags:** `#rendering` `#atmosphere` `#curation`
- **Idea:** Allow different atmospheric conditions when entering an exhibit (fog density, sky palette, time of day, mist/rain/snow/wind intensity, lighting mood, ambient soundscape).
- **Code touchpoints:** `src/museum/world.ts` (`sky`), `src/museum/shaders.ts`, `src/museum/chamber.ts`, `src/sound.ts`, `server/curator.ts`.
- [ ] Design smooth cross-fade transitions as the visitor walks across a bridge from one exhibit's atmosphere into the next.

### "Non-Euclidean Space" Experiment (Bigger on the Inside)
- **Tags:** `#architecture` `#3d` `#experiment`
- **Idea:** Every exhibit shares the same uniform exterior architectural container when viewed from outside / across the water, but once you step inside, the interior can unfold into multiple rooms—bigger on the inside like the TARDIS.
- **Code touchpoints:** `src/museum/chamber.ts`, `src/museum/world.ts`, `src/museum/plan.ts`, `src/museum/visitor.ts`.
- [ ] Prototype stencil-buffer portals or seamless threshold scene swaps so exterior silhouette stays compact while interior layouts expand freely.

### Monumental Verticality
- **Tags:** `#architecture` `#3d` `#visuals`
- **Idea:** Add significantly more verticality (soaring walls, tall light wells / clerestories, towering outdoor structures or vertical scale cues) to give the museum a stronger sense of monumentality and awe.
- **Code touchpoints:** `src/museum/chamber.ts`, `src/museum/plan.ts`, `src/museum/visitor.ts` (pitch limits & vertical framing).
- [ ] Test taller chamber proportions and camera FOV/pitch comfort (pairs nicely with the new first-person mouse mode!).
