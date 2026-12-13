---
title: Per-Exhibit Skyboxes & Matrix/ASCII Construct Glitches
created: 2026-12-12
updated: 2026-12-12
tags:
  - hypereal
  - exterior
  - skybox
  - shaders
  - real-vs-artificial
status: refining
---

# Per-Exhibit Skyboxes & Matrix / ASCII Construct Void

Related: [[../../idea-log|Idea Log]] · [[../atrium/atrium-brief|Grand Atrium]]

## What We Learned from Prototype 1 (Reverted)
- **Do NOT dissolve or fade the exhibit pavilions themselves:** Visitors rely on seeing distinct, solid pavilions across the water for wayfinding and spatial grounding. Standing mid-bridge with neither room fully solid feels disorienting and breaks navigation.
- **Plain repeating geometric grid dome feels flat & repetitive:** A simple uniform gold wireframe grid lacks energy, depth, and visual intrigue, and didn't read as a monumental enclosing dome.

---

## Refined Direction — Real vs. Artificial Skybox Architecture

### 1. Solid Pavilions, Transforming Sky & Atmosphere
- **All exhibit pavilions stay 100% solid and recognizable from a distance** (each with its own exterior material/normal map & silhouette so you can orient across the water).
- **Each exhibit has its own distinct skybox / atmospheric world** (generated per-exhibit via Nano Banana 3—e.g. *The Weight of Air*: brooding amber-cloud fjord; *A History of Blue*: deep indigo twilight / overcast sea mist; *The Last Orchard*: pale golden winter twilight; *The Cartographer's Error*: hazy desert dusk; *How to Carry the Sun*: eclipse-ringed low amber sky).
- **Stored on the same R2 / `/editions/<day>/sky.webp` pipeline** (zero redeploy per exhibit!).

### 2. Walking Between Exhibits — Matrix / ASCII Clean Digital Chaos Transition
- Instead of a plain cross-fade between Exhibit A's skybox and Exhibit B's skybox:
  - As you walk across the bridge from Exhibit A toward Exhibit B, **Exhibit A's skybox fractures / unravels into a clean, sharp Matrix-inspired ASCII / typographic digital construct void**—falling/shifting crisp monospace glyph columns, coordinate telemetry, address digits (drawn from the museum's own room addresses / accession numbers!), clean negative space, razor-sharp digital noise—and then **re-renders / snaps into Exhibit B's skybox** as you approach the far doorway!
  - Still **pose-driven / rebase-invariant** on the skybox transition (zero flicker at the 16m bridge midpoint!), while **both physical pavilions stay completely solid**.

### 3. Persistent Architectural Cutouts (Real vs. Artificial Tension) — Confirmed Direction
- **Confirmed:** Bold, crisp **geometric cutouts** cleanly sliced out of the photorealistic per-exhibit skybox, exposing the **Matrix / ASCII typographic construct dome** running underneath.
- Cutout shapes: razor-sharp architectural rectangles, stepped apertures, vertical monolith slits, and subtle dome-aligned bands (NOT blurry chromatic-aberration glitch spam).
- **Water reflection tie-in:** The dark animated ocean mirrors both the realistic skybox and the glowing ASCII construct visible through the cutouts (`skyFragment` + `floorShader` horizon reflection).

---

## Concept Renders (Round 1 — OpenRouter Nano Banana 3, `$0.1544`)

### 01. Ivory / Silver Monochrome Swiss-ASCII Cutouts
![[images/01-ivory-monochrome-cutouts.jpg]]
- **Sky & Cutouts:** Brooding Nordic twilight fjord skybox punctured by sharp stepped geometric cutouts exposing a soaring curved geodesic obsidian dome lined with crisp ivory-white & silver falling ASCII glyph columns.
- **Why it works:** Maximum **Real vs. Artificial** restraint. The monochrome obsidian-and-ivory construct looks like an architectural blueprint / simulation shell lurking behind realistic clouds, while the dark cantilevered brutalist pavilions stay 100% solid and unmistakable across the water.

### 02. Restrained Phosphor Sage-Emerald Matrix Cutouts
![[images/02-sage-emerald-matrix-cutouts.jpg]]
- **Sky & Cutouts:** Overcast silver-grey sea-mist skybox sliced by tall vertical architectural slit & window cutouts revealing a deep curved dark-emerald/sage Matrix dome whose bottom edges dissolve subtly into low horizon mist.
- **Why it works:** Classic *Matrix* DNA translated into refined museum minimalism (muted sage-emerald instead of loud neon). Vertical portal-shaped cutouts echo the proportions of gallery doorways and concrete piers.

### 03. Warm Museum Gold / Amber Construct Cutouts
![[images/03-warm-gold-amber-cutouts.jpg]]
- **Sky & Cutouts:** Dramatic stormy indigo-and-amber coastal dusk skybox with bold overlapping geometric cutout panels overhead exposing curved matte-obsidian dome coffers glowing with warm brushed-gold ASCII telemetry.
- **Why it works:** Ties directly into Hypereal's existing museum gold/brass accent palette (`#c8a45c`) and looks extraordinary above mixed-material pavilions (charred timber/basalt + warm pale travertine).

### 04. Mid-Bridge Dual-Skybox Transition Through Exhibit-Tinted ASCII Cutouts
![[images/04-dual-skybox-bridge-transition.jpg]]
- **Sky & Cutouts:** Standing dead-center on a dark stone bridge between two 100% solid pavilions (cool slate on the left under a blue twilight skybox; warm travertine on the right under an amber dusk skybox). A massive stepped geometric cutout splits the two skies open overhead to reveal the enclosing curved obsidian Matrix/ASCII dome—seamlessly shifting tint from cool ice-silver ASCII on the left to warm amber-gold ASCII on the right.
- **Critique (Round 1 Takeaway):** Round 1 (`01`–`04`) proved the solid-pavilion + cutout concept, **but** felt too physically structured (rigid geodesic metal dome ribs) and too 3D (cutouts read like solid beveled slabs hovering above the buildings rather than flat missing tiles in a 2D skybox projection).

---

## Concept Renders — Round 2: Flat 2D Skybox Cutouts & Abstract Voids (`$0.1557`)
Pivoting directly on Round 1 feedback: **zero 3D floating slabs, zero rigid geodesic dome ribs**. Every cutout sits strictly at sky infinity—flat, paper-thin, cleanly occluded behind the solid pavilions—revealing an unstructured, abstract simulation void behind the sky projection.

### 05. White-on-White Construct Void (*Matrix White Room × Robert Ryman*)
![[images/05-white-on-white-construct-void.jpg]]
- **Sky & Cutouts:** Brooding grey overcast skybox with completely flat, stepped white missing skybox tiles cleanly occluded behind solid octagonal dark-concrete pavilions and mirrored in the dark water.
- **Why it works:** Stark, surreal contemporary-art restraint (Magritte / Baldessari / *Matrix* Construct white void). In real-time WebGL, layering ultra-subtle low-contrast **white-on-white** (`#eef0f2` / `#dfe2e6`) drifting ASCII glyph fields inside the bright white void adds eerie alive motion without breaking the blinding cleanliness.

### 06. Black-on-Black Abyssal Void (*Pierre Soulages × Unrendered Skybox*)
![[images/06-black-on-black-obsidian-void.jpg]]
- **Sky & Cutouts:** Warm coastal dusk skybox punctured by crisp, completely flat pitch-black rectangular cutouts passing cleanly behind solid travertine and cast-concrete pavilions.
- **Why it works:** Feels genuinely unsettling and gallery-grade—like chunks of the sky renderer simply dropped out to pure unrendered blackness. In WebGL, ultra-subtle **black-on-black** (`#141519` / `#1f2128`) drifting monospace glyphs shimmering softly inside the pitch-black cutout give it depth when moving the camera.

### 07. Abstract Atmospheric Mist & Drifting ASCII Void *(Standout)*
![[images/07-abstract-void-mist-ascii-cutouts.jpg]]
- **Sky & Cutouts:** Moody indigo-grey ocean skybox with flat, paper-thin stepped 2D cutout tiles behind solid limestone & dark-basalt pavilions, revealing an unstructured dark-mist void filled with loose, nebulous clouds of crisp tiny silver-white ASCII glyphs fading into quiet emptiness.
- **Why it works:** Hits the exact sweet spot—zero rigid metal grid, zero floating 3D roof panels, unmistakably a **missing patch of skybox projection** exposing organic-meets-digital abstract ASCII chaos behind the sky.

### 08. Flat Skybox Seam Bridge Transition (White Void Rift)
![[images/08-flat-skybox-seam-bridge-transition.jpg]]
- **Sky & Cutouts:** Standing dead-center on a wet stone causeway between a cool dark-concrete pavilion (blue twilight skybox) and a warm travertine pavilion (golden dusk skybox). Flat stepped skybox tiles drop away right down to the horizon along the seam between the two skies, exposing a boundless luminous white void reflected cleanly down the water.
- **Why it works:** Shows how walking across a bridge can peel open the flat skybox projection seam into pure abstract void before sealing cleanly into the next exhibit's skybox—while both physical pavilions stay 100% solid.

---

## Concept Renders — Round 3: Pure Digital Void Skyboxes (No Clouds, No Cutouts — `$0.1524`)
Stepping back to nail the **underlying abstract digital void itself** in isolation—making white-on-white and black-on-black genuinely legible and atmospheric, with zero rigid dome cages and zero cloud cutouts.

### 09. Pure Void — White-on-White ASCII Construct *(Legible)*
![[images/09-pure-void-white-on-white-ascii.jpg]]
- **Void:** Boundless luminous alabaster-white Construct sky filled with clearly visible, sparse-to-dense pale-silver & cool-grey monospace ASCII symbol fields dissolving softly into white fog near the horizon.
- **Why it works:** Finally makes "white-on-white" truly readable and poetic—pure *Matrix* white loading room × Swiss typographic minimalism, stark against dark brutalist `HYPEREAL` concrete pavilions.

### 10. Pure Void — Black-on-Black Obsidian ASCII *(Legible)*
![[images/10-pure-void-black-on-black-ascii.jpg]]
- **Void:** Pitch-dark matte-black skybox where legible dark-graphite & muted-pewter ASCII data drifts emerge softly out of abyssal darkness (zero neon, zero metal grid), contrasting starkly against softly lit travertine & raw concrete pavilions.
- **Why it works:** Eerie, gallery-grade dark-on-dark texture (*Pierre Soulages* meets raw simulation substrate) that you can genuinely perceive without losing the deep abyssal void feel.

### 11. Pure Void — Abstract ASCII Mist Nebula
![[images/11-pure-void-abstract-ascii-mist.jpg]]
- **Void:** Unstructured dark slate-obsidian void filled with atmospheric mist and billowing, galaxy-like clouds of tiny crisp silver-white ASCII glyphs drifting across deep quiet negative space.
- **Why it works:** Maximum organic-meets-digital beauty—reads like living weather made of code rather than a rigid geometric cage.

### 12. Pure Void — Whisper-Sparse Ink on Alabaster
![[images/12-pure-void-ink-on-alabaster.jpg]]
- **Void:** Serene fog-softened off-white alabaster sky with huge tranquil negative space and delicate, ultra-minimal vertical/horizontal wisps of fine graphite & silver ASCII micro-typography floating high above clean cantilevered pavilions.
- **Why it works:** Peak MoMA editorial restraint—calm, airy, and hauntingly minimal even as a full-screen 360° void skybox.

---

## Shader Implementation Note (Zero Extra Draw Calls)
All Round 2 concepts map directly onto Hypereal's existing `skyFragment` (`src/museum/shaders.ts`) + `floorShader` water reflection — keeping cutouts **strictly flat at sky infinity** (naturally occluded behind all solid pavilions, zero floating 3D panels):
- **Flat 2D Skybox Tile Cutout Mask:** Evaluate stepped rectangular tile clusters directly in equirectangular/spherical sky UV space `(azimuth, elevation)` so cutouts lie 100% flush on the sky dome projection itself — never protruding as 3D slabs.
- **Unstructured Abstract Void Substrate (Zero Rigid Grid):** Replace any geodesic dome cage with an open atmospheric void shader inside the cutout mask:
  - **Mode A (`#07` Abstract Mist ASCII):** Layered 2-scale fbm dark mist clouds (`#090c11` → `#1b222c`) driving sparse/dense nebulous clusters of crisp animated monospace ASCII glyphs.
  - **Mode B (`#05` White-on-White Construct):** Luminous alabaster void (`#f6f7f9`) with whisper-subtle low-contrast `#dfe3e8` / `#e8ebf0` drifting ASCII fields (only ~6–12% contrast so it reads pure stark white until your eye catches the live shifting code).
  - **Mode C (`#06` Black-on-Black Obsidian):** Pitch-black void (`#040507`) with ultra-subtle `#13161c` / `#1d212a` low-contrast dark-on-dark ASCII shimmer emerging from the abyss.
- **Rebase-Invariant Bridge Seam Transition (`#08`):** Standing on a bridge smoothly opens a vertical stepped skybox cutout seam between Exhibit A's sky and Exhibit B's sky — exposing the chosen abstract void substrate across the boundary before sealing cleanly into Exhibit B's skybox, while both pavilions stay 100% solid.

---

## Locked-In Prototype Direction (Dec 12, 2026 — Building Now with GPT-6.3 Astra)
- **Visual anchor:** Render **`#10`** (deep obsidian ASCII void) + matching **Light** alabaster counterpart (`#09` tone), switchable live in the gallery (`Sun/Moon` button, `L` shortcut, or `?sky=light` / `?sky=dark`).
- **Full-dome coverage:** Crisp monospace ASCII glyphs across the **entire enclosing dome** from horizon to zenith (not isolated patches), scaled cleanly by latitude band so there is zero polar pinching.
- **Subtle background gradient:** Smoky near-black-slate horizon to abyssal obsidian zenith in Dark mode; soft cool misty alabaster horizon to luminous off-white zenith in Light mode.
- **Color-changing shimmer + very slight green tint:** Subtle, museum-grade muted sage/phosphor-green base tint on the letters with slow, organic iridescent color-shifting shimmer waves drifting across the dome.
- **100% solid pavilions + seamless water reflections:** Shared procedural void sky shader sampled in both `skyFragment` and `floorShader`.
## Next Pass (v2 — Layering Per-Exhibit Skyboxes & Cutouts onto the Live Void Dome)
- [x] Full-dome shimmering Dark/Light ASCII void substrate live in `src/museum/voidSky.ts` + `src/museum/shaders.ts`.
- [ ] **Per-exhibit bespoke skyboxes + Atrium skybox:** Generate unique atmospheric equirectangular skyboxes (`/editions/<day>/sky.webp` + opening exhibits + Grand Atrium) via Nano Banana 3 on R2.
- [ ] **Procedural flat 2D cutouts & glitches:** Slice clean, razor-sharp 2D cutouts/glitch apertures directly into each exhibit's realistic skybox revealing the live shimmering ASCII void dome underneath.
- [ ] **Bridge skybox transition:** Rebase-invariant procedural cutout expansion/unraveling across the shimmering ASCII void as you cross between exhibits (all pavilions stay 100% solid, plus upgraded kitty-corner exterior texture LOD!).
