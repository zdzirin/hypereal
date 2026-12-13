---
title: Grand Atrium — Round 3 (Colossal Piranesi Scale & Hanging Gardens)
created: 2026-12-12
updated: 2026-12-12
tags:
  - hypereal
  - atrium
  - architecture
  - botanicals
  - holodeck
  - branding
  - landing-page
  - piranesi
status: exploring
---

# Grand Atrium — Round 3: Colossal Verticality & Hanging Botanicals

Back to: [[atrium-brief|Grand Atrium Brief (Round 1)]] · [[round-2-monumental-botanical|Round 2: Monumental Scale, Botanicals & Holodeck]] · [[../../idea-log|Idea Log]] · [[../../exhibits-feedback|Exhibits Feedback]]

## Round 3 Creative Direction
Responding directly to Round 2 feedback, Round 3 makes two decisive architectural leaps while retaining the best elements of Rounds 1 & 2:
1. **Colossal Cathedral Verticality (50–80 m target):** Moving from single-story colonnades into **multi-tiered Piranesi / Pantheon × Tate Turbine Hall × Blade Runner 2049** architecture—three stacked tiers of soaring concrete arches, slender vertical mega-piers, delicate upper gallery balustrades, and an enormous sunlit oculus shrouded in atmospheric haze, anchored at ground level by crisp ~4 m gallery doorways and a sleek ~2 m matte dark-bronze MoMA monolith so the sheer height is unmistakable.
2. **Hanging & Climbing Botanicals (Wide-Open Floor):** Removing ground-level planter islands that clutter the plaza. Instead, lush curtains of living vines, cascading ivy, and creeping fig spill 30–40 m down the upper concrete arches and climb up raw piers through raking shafts of oculus light—keeping the honed-basalt floor completely wide open and monumental (with at most 1–2 restrained sculptural perimeter accent trees).
3. **Retained Core Pillars:** Open brutalist colonnade over mirror-black reflecting water (Round 1 #4) + understated obsidian & razor-thin warm-gold Holodeck wireframe construct beyond the lower arches (Round 1 #3) + razor-clean MoMA Swiss grotesk wayfinding (`TODAY`, `EXHIBITIONS`, `COLLECTION`, `ARCHIVE`).

---

## Concept Renders (Round 3 — Complete)

### 09. Colossal Hanging Rotunda & Holodeck Causeway
![[images/09-colossal-hanging-rotunda-holodeck.jpg]]
- **Concept:** 3-tier colossal circular concrete rotunda (~55–65 m feel, anchored by tiny visitors at ground doorways) with a sunlit circular oculus casting raking shafts of light, lush hanging ivy draping from all 3 gallery tiers and climbing the mega-piers, a wide-open dark basalt floor with **one sculptural accent olive tree** off to the right, a matte dark-bronze MoMA monolith (`TODAY`, `COLLECTION`, `ARCHIVE`) on the left, and a **central basalt causeway** crossing mirror-black water straight into a glowing portal flanked by whisper-thin gold Holodeck wireframes.
- **Critique:** Arguably the single most buildable & complete landing-page hero across all 12 renders! Solves `#12`'s one caveat by giving you an unmistakable straight basalt causeway across the water directly into `TODAY`'s exhibition portal, nails the colossal scale + hanging vines + single restrained accent tree, and keeps 95% of the floor wide open.

### 10. Mega-Cathedral Colonnade Over Reflecting Water
![[images/10-mega-cathedral-colonnade-vines.jpg]]
- **Concept:** Colossal open-sky brutalist colonnade hall (Round 1 `#4` scaled up 4× into Tate Modern Turbine Hall × Piranesi proportions) rising out of calm mirror-black reflecting pools traversed by intersecting dark basalt causeways. Lush cascades of ferns and hanging ivy spill down from the towering upper concrete ledges into raking daylight, dwarfing visitors walking past warm recessed gallery portals.
- **Critique:** Insane sense of architectural grandeur and serenity—the coffered skylight overhead + vast black water pools + tiny human figures immediately read 50–60 m tall. Less circular-rotunda than `#09`/`#12`, more linear cathedral colonnade, with awesome multi-causeway circulation.

### 11. Piranesi × MoMA Pale Limestone Botanical Mega-Atrium
![[images/11-piranesi-moma-botanical-atrium.jpg]]
- **Concept:** 3-tier octagonal pale honed-travertine & charcoal-concrete mega-atrium crowned by a faceted glass skylight dome, with delicate black steel balustrades, slender vertical curtains of hanging ivy, a gleaming wide-open dark stone plaza, Swiss/MoMA wall wayfinding, and a single crimson Japanese maple nestled in a far perimeter alcove.
- **Critique:** Brightest, cleanest, most unmistakably **MoMA** in daylight mood and material polish (pale travertine + charcoal piers + crisp red maple accent). Slightly more museum-classical and less eerie/artificial than `#09` and `#12` (no water or Holodeck horizon), though the pale-stone + hanging-vine + accent-tree balance is gorgeous.

### 12. Abyssal Construct Mega-Arches
![[images/12-abyssal-construct-mega-arches.jpg]]
- **Concept:** Three-tiered brutalist charcoal-concrete mega-rotunda soaring into a sunlit circular oculus, opening at the base onto black mirror-still water and an infinite misty obsidian horizon laced with whisper-thin warm-gold Holodeck wireframe perspective grids. Cushions of emerald ivy and hanging vines spill down the 2nd- and 3rd-tier balconies and climb up the massive board-formed piers; the dark honed-basalt plaza floor stays 100% uncluttered save for subtle moss kissing the water edge, tiny ~4 m glowing gallery doorways recessed into the pier bases, and a crisp ~2 m matte dark-bronze MoMA monolith (`TODAY`, `EXHIBITIONS`, `COLLECTION`, `ARCHIVE`).
- **Critique:** Most atmospheric & dramatic of the 4—deep charcoal concrete, glowing volumetric oculus beams, richest hanging-vine massing, and the cleanest wide-open view out into the misty gold Holodeck void. Pair `#12`'s mood/open Holodeck horizon with `#09`'s central basalt causeway + perimeter olive tree and you've got an iconic 10/10 Grand Atrium!

---

## Pulling Off Colossal 50–70 m Verticality & Hanging Vines Cheaply in Three.js

Rendering a **60–70 m** three-tiered cathedral rotunda with lush 30–40 m hanging vine curtains at a locked 60 FPS (including integrated GPUs / laptops) is surprisingly cheap if built with modular instancing and smart shader tricks rather than brute-force high-poly foliage:

### 1. Colossal Architecture (Under ~8–12 Draw Calls)
- **Modular Radial Instancing:** A 12- or 16-bay circular rotunda is **100% radially symmetric**. Build a single vertical architectural bay slice (pier + 3 stacked arch spandrels + recessed gallery soffit + slender balustrade) or 3 modular tier meshes (`tier1Arch`, `tier2Arch`, `tier3Arch`) and render all 12–16 bays with **`THREE.InstancedMesh`** (3–4 draw calls total for the entire 65 m cathedral!).
- **Recommended 62 m Cathedral Proportions (for real-time 1.7 m eye height):**
  - **Plaza radius:** `20–24 m` (wide open, ~4–5 s walk from center to edge, feels ~50 m across with `52–56°` vertical FOV).
  - **Tier 1 (Ground Colonnade):** `20 m` tall (`1.6 m` slender piers, `4.2 m` warmly lit gallery doorways recessed into pier faces or spanning side bays).
  - **Tier 2 (Mid Gallery Arcade):** `16 m` tall, recessed `2.5 m` back with `1.05 m` wafer-thin steel handrails (critical scale ruler!).
  - **Tier 3 (Upper Clerestory Arcade):** `16 m` tall, recessed another `1.5 m`.
  - **Oculus Drum:** `10 m` tall (`26 m` diameter open sky aperture) → **total height `62 m`** (easily scalable to `70 m` by stretching pier/arch vertical scale).
- **Board-Formed Concrete Detail Without High Poly:** Use one shared `1024×1024` tileable triplanar/world-space board-formed concrete normal + roughness map with subtle height-based ambient occlusion darkening in the vertex colors (or a 4-line `onBeforeCompile` shader injection that adds vertical grime/drip darkening near arch ledges and atmospheric height fog starting gently above `y = 28 m`).
- **Oculus Light Shafts:** Do **not** use expensive raymarched volumetric fog. Place **3–5 concentric / angled open-ended cone meshes** descending from the oculus using a custom additive depth-faded / Fresnel-faded shader (`smoothstep` edge falloff + subtle animated dust-mote noise, `depthWrite: false`). Cost: **1 draw call, < 0.1 ms GPU**.

### 2. Lush Hanging Vines & Climbing Ivy at Negligible Cost
Instead of modeling thousands of individual 3D vine stems and leaves (which explodes triangle count and alpha overdraw), use a **3-layer instanced botanical ribbon system** (total: **2–3 draw calls**, `< 15k` triangles for the entire rotunda):
1. **Cascading Vine Curtains (`InstancedMesh` Curved Ribbon Strips):**
   - Author 3–4 curved, slightly twisted low-poly vertical ribbon strips (`6–10` segments each, `12–20` triangles per strand) mapped to a crisp **high-res alpha-tested (`alphaTest: 0.45`, `DoubleSide`) botanical vine atlas** (4–6 distinct hanging ivy / creeping fig strand variations with normal + roughness + subtle subsurface translucency map).
   - Instance **250–450 strands** draped naturally along the Tier 2 (`y = 20 m`) and Tier 3 (`y = 36 m`) balcony lips and clustered around arch springings, varying length (`4 m` to `28 m`), width, and slight green/olive hue via `setColorAt`.
   - **Why `alphaTest` (cutout) over `transparent: true`:** Zero depth-sorting glitches, crisp shadow casting onto the concrete piers, and dramatically lower GPU overdraw.
2. **Climbing Ivy Mats (Cross-Card Clusters on Piers):**
   - Place low-offset (`0.08–0.18 m`) curved clinging vine cards hugging selected Tier 1 & Tier 2 pier faces (1 shared `InstancedMesh` using the same botanical atlas) so the greenery visibly roots from the water's edge and climbs upward into the hanging curtains.
3. **Cheap GPU Wind Sway & Sunbeam Translucency:**
   - Inject 6 lines into the vine material's vertex shader (`onBeforeCompile`): displace vertices horizontally by `sin(uTime * 1.1 + worldPos.x * 0.3 + worldPos.y * 0.25) * uv.y * uv.y * 0.18` so anchor points on the concrete ledges stay locked while the bottom tips of 25 m vine curtains sway lazily in the cathedral draft.
   - Add cheap fake backlit translucency (`pow(saturate(dot(-viewDir, lightDir)), 3.0) * vec3(0.35, 0.55, 0.15)`) so hanging leaves glow luminous emerald whenever the oculus shafts rake across them.

### 3. Dark Reflecting Water & Distant Holodeck Construct
- **Water Plane:** Single planar mesh at `y = 0` using either Three.js `Reflector` at half-resolution (`0.5×` render target) blended with dark obsidian water tint + subtle animated micro-ripple normal map, **or** an even cheaper environment/PMREM reflection + flipped low-poly proxy reflection of the rotunda ring (sub-millisecond).
- **Holodeck Construct Horizon:** Beyond the `r = 26 m` rotunda ring, render an infinite procedural ground/void wireframe grid in a **single shader quad / large cylinder** (`fwidth` anti-aliased warm-gold lines `#c8a45c` at `0.15–0.35` opacity fading smoothly with distance fog) + a handful of instanced `LineSegments` architectural wireframe frames receding into the mist (`#12` style). Cost: **2 draw calls**.
- **Landing-Page Match-Cut Camera:** Position the Frame-0 opening camera on the South basalt terrace edge at `y = 1.7 m`, pitched **`+14°` to `+16°` upward**, `FOV 54°`—putting the crisp 2 m bronze MoMA monolith (`TODAY / EXHIBITIONS / COLLECTION / ARCHIVE`) at foreground-left, the wide-open dark basalt floor & central causeway straight ahead, and all three vine-draped concrete tiers + glowing oculus towering overhead. When the user clicks *Enter*, smoothly level pitch toward `0°` as WASD + mouse-look hands over!
