---
title: Grand Atrium & Landing Page Concept
created: 2026-12-12
updated: 2026-12-12
tags:
  - hypereal
  - atrium
  - branding
  - architecture
  - landing-page
status: exploring
---

# Grand Atrium — Entrance & Landing Page Exploration

Related: [[round-2-monumental-botanical|Round 2: Monumental Scale, Botanicals & Holodeck]] · [[round-3-colossal-hanging-gardens|Round 3: Colossal Verticality & Hanging Botanicals]] · [[round-4-open-minimal-botanicals|Round 4: Maximum Openness & Restrained Botanicals]] · [[../../idea-log|Idea Log]] · [[../../exhibits-feedback|Exhibits Feedback]]

## Vision
Replace the disconnected 2D threshold landing page with a **monumental Grand Atrium** that serves as both the museum's physical hub and its instant-load homepage:
- **Spatial form:** Soaring circular rotunda (~15–18m tall), big clean arches, very open, radiating portals to the museum's wings.
- **Branding & aesthetic influence:** Bring Hypereal's identity a little closer to **MoMA**—crisp modernist Swiss/grotesk architectural wayfinding, clean brutalist/contemporary geometry, stark clarity, generous negative space, restrained luxury.
- **"Suddenly Comes Alive" match-cut landing experience:**
  1. **Frame 0 (instant, zero WebGL):** Static high-res render captured from the real 3D Grand Atrium at its exact opening camera pose `(x, y, z, yaw, pitch, fov)` + minimal MoMA-inspired typography & *"Enter"* trigger (plus clickable door/wing links for instant navigation or non-WebGL browsers).
  2. **Wake-up moment:** Clicking *"Enter"* (or any portal) boots WebGL behind the still at the exact matching camera pose, softly fades the landing typography, cross-fades the still into the live 3D frame (light shafts, water reflections, ambient sound, optional subtle Holodeck gold drafting pulse), and hands over WASD + mouse-look control right in the Atrium.

## Planned Portals & Signage
- **Today's Exhibition** — Central ceremonial arch, dynamically inscribed with today's exhibit title & date.
- **Opening Collection / Permanent Wing** — Curated opening rooms & narrative series (*The Weight of Air*, *The Last Tenant*, *How to Carry the Sun*).
- **Infinite Archive / Numbered Rooms** — Leads into procedural rooms (`r0…`) and *Find by Drawing*.
- **Backwards Archive** *(future bidirectional daily generation)* — Wing stepping backwards from day one.
- **Catalogue / Saved Works** — Quiet side alcove or modernist directory board.

## Concept Inspiration Renders
*(Generated natively via Nano Banana — open in Obsidian to compare side by side.)*

### 1. Brutalist Rotunda × MoMA
![[images/01-brutalist-rotunda-moma.jpg]]
- Charcoal board-formed concrete + warm limestone, soaring arches, brass floor compass, crisp modernist lintel signs.

### 2. MoMA Daylight Rotunda
![[images/02-moma-daylight-rotunda.jpg]]
- Bright matte white plaster & limestone drum, cantilevered mezzanine, bold black MoMA-style grotesk signage, pale terrazzo.

### 3. Obsidian & Gold Holodeck Rotunda
![[images/03-obsidian-holodeck-rotunda.jpg]]
- Dark obsidian cast stone framing the subtle warm-gold Holodeck drafting construct visible through the soaring arches.

### 4. Brutalist Colonnade Over Water
![[images/04-brutalist-colonnade-water.jpg]]
- Open circular concrete colonnade over dark rippling water with causeways extending to distant pavilions and bronze wayfinding monoliths.

---

## Next Pass (v2 — Post-First-Playtest Priorities)
- [ ] **Scale up the rotunda:** Push height & plaza radius larger for even stronger monumental presence when walking inside.
- [ ] **Upgrade Olive Tree & Hanging Vines:** Author crisp **Nano Banana 3** botanical textures (olive bark albedo/normal, dense botanical olive-leaf alpha atlas, cascading hanging-ivy alpha atlas) and refine trunk/canopy silhouettes.
- [ ] **Richer Atrium Interactivity:** More responsive bronze monolith directory (per-row hover highlights & live exhibition info), subtle portal sound/lighting reactions, and additional interactive architectural details inside the rotunda.
- [ ] **Meld Atrium & Exhibit Worlds (Continuous Space):** Anchor the Grand Atrium physically at the museum's origin coordinates so when you step out into the opening exhibition and turn around across the water, **the colossal Grand Atrium rotunda is visibly towering behind you** and you can seamlessly walk back into it.
- [ ] **No unreachable decoy buildings:** Every distant pavilion visible across the water from the Grand Atrium should be a real, walkable exhibit (part of melding the Atrium & Exhibit worlds into one continuous walkable ocean — no fake background structures you can't reach).
- [ ] **Juicier Atrium wall textures:** Upgrade the Atrium's piers, arches, and coffered dome with bespoke **Nano Banana 3 board-formed architectural concrete + honed basalt PBR albedo & AI normal maps** so the masonry looks rich and tactile up close.

## Open Design Questions
- [ ] **Light vs Dark default for the Atrium?** (e.g. bright crisp MoMA daylight atrium that transitions into moody Holodeck construct galleries, OR dark obsidian brutalist rotunda matching the current dark museum theme—or respecting the visitor's light/dark switch!)
- [ ] **Signage style:** Architectural lintel inscriptions vs freestanding MoMA-style vertical monolith directories vs subtle floor brass inlays?
- [ ] **Logo / Mark refresh:** Should we pair the new MoMA-inspired typography with a cleaner geometric mark (or refine the existing four-ellipse mark)?
- [ ] **Portal count & layout:** 4 cardinal arches (matching the museum's 4-gate grid) or a grander 6-to-8 arch rotunda?
