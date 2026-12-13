---
title: Grand Atrium — Round 2 (Monumental Scale, Botanicals & Holodeck)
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
status: exploring
---

# Grand Atrium — Round 2: Monumental Scale, Living Botanicals & Holodeck Fusion

Back to: [[atrium-brief|Grand Atrium Brief (Round 1)]] · [[../../idea-log|Idea Log]] · [[../../exhibits-feedback|Exhibits Feedback]]

## Round 2 Creative Direction
Responding to Round 1 feedback, Round 2 pushes four shifts simultaneously:
1. **True monumental scale (45–60 m span, 25–35 m vertical volume):** Replacing intimate 12–15 m pavilions with breathtaking negative space, slender towering colonnades, long radiating stone causeways, and human-height (~2.1 m) wayfinding monoliths that make the architecture feel genuinely colossal.
2. **Fusion of Round 1 #3 + #4:** Open raw cast-concrete / dark-basalt circular colonnade standing over black mirror-still water (from #4), opening directly into the infinite pitch-black obsidian Holodeck construct etched with razor-thin warm-gold drafting grid lines and submerged water grids (from #3).
3. **Living Botanicals (Real vs. Artificial tension):** Sculptural living trees (gnarled ancient olive trees, Japanese maples, pines, architectural reeds, velvet moss, ferns) placed with austere museum restraint—amplifying the poetic friction between organic life and synthetic digital space.
4. **MoMA Architectural Wayfinding:** Crisp matte dark-bronze / blackened-steel monolith directories in understated Swiss grotesk uppercase (`TODAY'S EXHIBITION`, `EXHIBITIONS`, `COLLECTION`, `ROOMS`, `ARCHIVE`) with zero visual clutter, framed at eye-level 16:9 for an instant static-to-3D match-cut landing experience.

---

## Concept Renders

### 5. Monumental Holodeck Colonnade & Sculptural Trees
![[images/05-monumental-holodeck-colonnade-trees.jpg]]
- **Concept:** A 50 m honed-basalt circular plaza surrounded by a towering dark board-formed concrete colonnade and massive open oculus, floating over submerged warm-gold gridded black water with long stone causeways stretching toward tiny glowing distant gallery doorways. Three solitary sculptural trees (two ancient gnarled olives, one Japanese maple) sit in low circular basalt-and-moss planters; a matte dark-bronze MoMA monolith (`↑ TODAY`, `← EXHIBITIONS`, `→ COLLECTION`, `↓ ARCHIVE`) anchors human scale in the foreground.
- **Critique:** **Strongest overall spatial hub & direct #3 + #4 fusion.** The long causeways receding to miniature glowing portals immediately prove the vast scale, the central sightline cleanly frames `TODAY` straight ahead between the sculptural trees, and the composition translates almost 1:1 into real-time Three.js geometry without requiring dense high-poly foliage. In 3D, pushing the colonnade height slightly taller (~26–28 m) will heighten the cathedral awe even further.

### 6. Vast Botanical Pantheon × Holodeck Construct
![[images/06-vast-botanical-pantheon-construct.jpg]]
- **Concept:** Coffered dark-concrete brutalist vault with a dramatic circular oculus pouring a crisp column of daylight onto a lush sunken botanical sanctuary island (stepped mossy concrete rings, shallow moat with reeds, ferns, birch/maple/palm grove), ringed by dark open arches looking out into an infinite gold-gridded obsidian Holodeck void and white floating causeways.
- **Critique:** **Strongest poetic Real-vs-Artificial contrast.** Putting sunlit, humid, overflowing organic life directly beneath the oculus inside a pitch-black mathematical void feels immediately emotional and memorable. Tradeoff: the coffered ceiling and heavier piers make the interior read tighter (~30–34 m) than #5 or #7, and the lush center island splits the straight-ahead walk line into a circumambulation path (great for meditative exploration, slightly less direct for a first-time visitor aiming straight at Today's Exhibition).

### 7. MoMA Daylight Brutalist Water Conservatory
![[images/07-moma-brutalist-water-conservatory.jpg]]
- **Concept:** Ultra-wide Tadao Ando / Peter Zumthor open-sky pale-grey board-formed concrete circular colonnade (~30 m tall, ~55–60 m wide) over a black reflecting lagoon with subtle submerged warm-gold Holodeck grid lines, cross-axial stone causeways, geometric concrete water planters (bonsai pine, ancient olive, bamboo, horsetail reeds, moss), ghosted gold architectural wireframes along the side pavilions, and an iconic MoMA bronze wayfinding monolith (`↑ TODAY'S EXHIBITION`, `← COLLECTION`, `→ ROOMS`, `↓ ARCHIVE`).
- **Critique:** **Best architectural scale and MoMA prestige — and the ideal Light Mode counterpart.** The colossal open-sky colonnade feels authentically museum-grade, and the uncanny subtlety of discovering gold drafting lines *underneath* the water and wireframe edges on distant concrete walls is extraordinarily sophisticated. On its own, it leans bright daylight rather than obsidian Holodeck, making it either an incredible Light-Mode twin to #5 or a compelling daytime state if the Atrium shifts mood with theme/time.

### 8. Monumental Void-Garden Atrium (Extreme Verticality & Openness)
![[images/08-monumental-void-garden-atrium.jpg]]
- **Concept:** Radical structural minimalism—only four massive slender basalt-and-concrete mega-arches rising beneath an open oculus, enclosing a single iconic gnarled specimen tree on a mossy island inside a dark reflection pool. Beyond the mega-arches arcs a colossal curved obsidian Holodeck dome etched with fine warm-gold latitude/longitude drafting grids, with distant gallery monoliths half-solid stone and half-deconstructed into warm-gold architectural wireframes.
- **Critique:** **Most iconic single-frame landing poster.** The solitary sunlit tree framed by four mega-arches against the sweeping curved Holodeck dome and half-wireframe distant galleries is instantly unforgettable. Tradeoff: the walkable circular terrace itself reads slightly smaller (~24–28 m) than #5 or #7, though combining #8's sweeping Holodeck dome + half-wireframe distant pavilions with #5's 50 m colonnade and radiating causeways would be extraordinary.

---

## Proposed Three.js Architectural Proportions
Getting monumental scale right in first-person WebGL (where walking speed is ~4.5–6 m/s) requires balancing **visual vastness** against **snappy traversal** so portals feel grand without becoming a tedious hike:

| Architectural Element | Proposed Dimensions | Notes for 3D & Match-Cut Camera |
|---|---|---|
| **Central Basalt Plaza** | **36–44 m diameter** (radius `18–22 m`), raised `0.35 m` above water | Visually reads ~50 m with a `48–52°` vertical FOV while staying a ~4–6 s walk from center to any causeway threshold. |
| **Colonnade Ring** | **Radius `21–24 m`**, **Height `26–30 m`** (`16`–`20` slender piers, `1.1 m` width, tall semicircular arches springing at `19–22 m`) | Tall slender pier aspect ratio (~`1:20`) is what unlocks genuine cathedral monumentality without bulky walls blocking the void. |
| **Open Oculus** | **Diameter `22–28 m`** at `28–30 m` elevation | Generous sky aperture lets cool zenith daylight carve crisp shadows across basalt slabs and living foliage. |
| **Water Plane & Submerged Grid** | Infinite dark mirror-water at `y = 0`, submerged warm-gold grid at `y = -0.35 m` (`4 m` major / `1 m` minor cells) | Subtle depth parallax between water specular reflection and submerged gold grid creates immediate physical presence. |
| **Radiating Causeways & Distant Portals** | `4.5 m` wide stone bridges extending **`22–28 m`** outward to portal thresholds (plus distant visual wings `60–110 m` out) | Visitors only need to walk ~20 m (or click/fast-travel on the monolith) while distant wireframe pavilions supply vast horizon depth. |
| **MoMA Wayfinding Monolith** | `0.85 m × 0.14 m × 2.15 m` (eye-level type at `1.35–1.85 m`), matte anodized bronze (`#2b241d`, metalness `0.65`, roughness `0.42`) | Placed ~`4.5–6 m` ahead-left of spawn so it acts as both an interactive clickable directory and the critical human-scale ruler. |
| **Match-Cut Opening Camera** | Eye height `1.70 m`, standing on South approach causeway (`z = +26 m`, looking toward `z = 0`, slight `+3°` upward tilt, `FOV 50°`) | Frames monolith (foreground-left), sculptural trees + basalt plaza (midground), soaring colonnade + oculus (upper frame), and glowing `TODAY` portal down the central causeway. |

---

## Real vs. Artificial: Botanical × Holodeck Interaction Ideas
Rather than treating plants as static props, the botanicals can become the **emotional anchor** of Hypereal's thesis (what is enduring and organic vs. what is constructed and mutable):

1. **The Reality-Radius Falloff (Organic Core → Wireframe Horizon):**
   - At the center of the Atrium under the oculus, stone, water ripples, moss, bark, and wind-swaying leaves render with full physically based materiality and natural daylight.
   - Beyond the colonnade ring, distant gallery wings and causeway edges gradually transition from solid cast concrete into crisp warm-gold Holodeck wireframes (as seen in #7 and #8). As you walk down a causeway toward a wing, its stone **materializes solid ahead of your footsteps** out of the gold grid—while the living trees behind you never dissolve.
2. **Holodeck Diagnostic Pulse vs. Unperturbed Nature:**
   - During the landing-page **wake-up match-cut** (and whenever switching rooms or pressing a subtle "construct" toggle), a quiet golden drafting scan-wave sweeps outward across the basalt plaza, colonnade piers, and water—briefly revealing their underlying architectural wireframe measurements—while **flowing right past the living trees, moss, and reeds without turning them into geometry**, underscoring that only the plants are stubbornly "real."
3. **Botanicals Growing Out of the Grid:**
   - At the outer edges of the circular basalt terrace or inside sunken water planters, tufts of architectural reeds and velvety moss subtly breach the seams where raw concrete meets the glowing submerged gold drafting grid—as if living nature is quietly reclaiming the simulation.
4. **Daylight / Obsidian Theme Morph (#7 ↔ #5):**
   - Tying Hypereal's existing Light/Dark museum toggle directly to the Atrium architecture:
     - **Dark Mode (Default — `#5` × `#8`):** Charcoal basalt colonnade, pitch-black obsidian Holodeck dome & void, razor-thin warm-gold drafting grid, dramatic oculus daylight beam solely illuminating the living trees.
     - **Light Mode (`#7`):** Pale board-formed concrete conservatory under luminous overcast daylight, mirror-black lagoon with subtle submerged gold grid, crisp MoMA gallery atmosphere.
5. **Living Seasonal / Daily State:**
   - The specimen trees (e.g., Japanese maple / olive) can subtly reflect the real calendar season or time of day—soft spring leaf-light, autumn crimson maple leaves drifting onto the dark water (and disappearing gently where they cross the outer Holodeck boundary), or quiet overcast mist—making the Atrium feel genuinely alive every time a visitor returns for Today's Exhibition.
