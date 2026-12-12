---
title: Exhibits Feedback
created: 2026-12-12
updated: 2026-12-12
tags:
  - hypereal
  - feedback
  - curation
  - exhibits
---

# Hypereal — Exhibits Feedback

Running log of curatorial, aesthetic, and generation observations from walking the galleries. Related roadmap notes live in [[idea-log]].

---

## Medium Balance & Curation Bias

### Woodcut / Relief Prints Overrepresented
- **Observed:** Dec 12, 2026
- **Tags:** `#curation` `#mediums` `#bias`
- **Feedback:** Like the woodcut aesthetic, but there are too many woodcut/printmaking works relative to other mediums—feels like the generation pipeline is biased toward them.
- **Root-cause audit:**
  1. **Opening collection (`server/opening.ts`, `server/series.ts`):** 10 of the 54 opening works are woodcuts/woodblocks (a full 6-work woodcut series in *How to Carry the Sun* right near the entrance, plus 4 more across *A History of Blue*, *Rooms for an Echo*, *The Cartographer’s Error*, and *The Breaking Basin*), alongside engravings/etchings.
  2. **Survey-day curation (`server/curator.ts`):** On survey days (like `2026-12-12`, which also generated a *"Two-colour woodcut on mulberry paper"*), `curatorialBrief()` doesn't constrain mediums, and the archival/historical prompt tone nudges Gemini toward woodcuts on mulberry paper.
  3. **No medium-recency guard:** `curatorialBrief()` currently avoids repeating recent exhibition **titles** (`recentTitles`), but does not track or penalize recently used **mediums**.
  4. **Studio pool (`server/curator.ts` `studios`):** Print/paper/photo processes make up a large share (~7/17) of the rotating solo-cycle studio list.
- **Ideas to fix:**
  - [ ] Pass `recentMediums` into `curatorialBrief()` so the curator actively avoids repeating mediums from recent shows (especially woodcut/linocut/relief prints).
  - [ ] On survey days, explicitly assign 3 distinct medium families (e.g., painting/pigment, sculptural/object/textile, photography/drawing/mixed media) instead of leaving all 3 open-ended.
  - [ ] Expand `studios` in `server/curator.ts` with richer contemporary, sculptural, impasto oil, encaustic, ceramic/glaze, stained glass, metalwork, and atmospheric painting traditions.

---

## Exhibit-Specific Notes

*(Add notes on individual rooms, materials, or works here in Obsidian.)*
