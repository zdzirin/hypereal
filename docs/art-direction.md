# Hypereal · A museum without end

![The approach at dusk](../public/architecture/gate-dark-sm.webp)

The first object in the collection is a building. At a distance it looks like one enormous block of stone. Walk up to it and the circle cut out of the middle resolves into the entrance of another building. The line of sight goes on.

## Light and distance

The [Kimbell’s Kahn Building](https://kimbellart.org/content/kahn-building-detail) suggested treating a ceiling as a lighting instrument. Inside Hypereal, a recessed drum gives the floor a pool of light. A second, lower wash picks out the edge of the frames. The [Chichu Art Museum](https://benesse-artsite.jp/en/art/chichu.html) prompted a question about how the same work might feel under a different sky.

| Early stone study                                                             | The approach by day                                                    |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![Study of a circular doorway](../collection/studies/threshold-light-sm.webp) | ![Daylight on the red silk](../public/architecture/gate-light-sm.webp) |

The entrance began as an architectural photograph. The final view is a moving Three.js scene. The masonry casts a long shadow over the causeway. Water catches the light from the rings and a length of red silk marks the way in. The camera passes through the opening. On a reduced-motion display, a view from the same camera stays still. Both versions lead into the same long dusk.

## A short walk in a labyrinth

| The sea-glass room             | The eclipse room                     |
| ------------------------------ | ------------------------------------ |
| ![The Last Tenant](tenant.jpg) | ![How to Carry the Sun](eclipse.jpg) |

A visitor has a choice before seeing a second painting. The east bridge takes them to the newest exhibition. The south bridge takes them to a house that has fallen into the sea. Four bridges form a square, and a visitor who goes all the way round can see where they started. The first time they take a side passage, that certainty vanishes.

Each chamber has two, three or four doors. Six works always fit. A fork brings two smaller paintings close enough to share the same light. The bridges have brass edges and each destination is lettered above the opening. A blue vault, a walnut lattice and the dark disc of an eclipse help a visitor remember a way back.

The [plan](../src/museum/labyrinth.ts) folds one continuous walk into successively larger squares. Further bridges cut across the folds. Each passage exists from either side. The compass and both scales of its map use the very same plan as the buildings.

## The first wall

| The Unmooring                                  | Portrait of a Change in Weather                       | Terms of Descent                                     |
| ---------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------- |
| ![A red sail](../collection/art/air-1-sm.webp) | ![A cloud in a ruff](../collection/art/air-2-sm.webp) | ![A suspended rock](../collection/art/air-3-sm.webp) |

A length of silk, a face, a stone. The first three works ask what air is capable of holding. The opening room shifts between paint and photography to see how quickly an improbable thing can acquire the authority of evidence.

![The other side of The Unmooring](reverse.jpg)

Each work tells two stories. The catalogue speaks first, in measured institutional prose. On the reverse a second voice has left a correction. The museum keeps both. This is where Baudrillard’s question about the status of a copy without an original becomes something you can do with a fingertip.

Seven curators’ slips carry the same red stamp. Each bears a number assigned to two different objects. Follow the number on Venn’s painting and the museum places you in front of an albumen print. The silk now lies across the valley floor. The photograph claims to reproduce a painting made six years later.

| H20261211.01 · Elisabet Venn                      | H20261211.01 · Silas Orre                                        |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| ![The Unmooring](../collection/art/air-1-sm.webp) | ![Three Miles, Laid Flat](../collection/art/second-fold-sm.webp) |

The two edges of [the silk](../src/museum/silk.ts) describe different curves in three dimensions. A gust reaches one before the other. From the middle of the first bridge the silk hangs over the hills, midway between the two contradictory accounts.

![A photograph taken from the first bridge](silk.jpg)

## Two stories told in six parts

_The Last Tenant_ begins with Alda Fial’s red chair. By February it is through a doorway, in March under the stairs. When the chair is gone, a red thread in the bed linen has to carry the eye instead. Between the first painting and the sixth, the landlady collects six months of rent.

| January                                                                  | March                                                           | June                                                              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- | ----------------------------------------------------------------- |
| ![A red chair and an open window](../collection/art/tidehouse-1-sm.webp) | ![The flooded stairwell](../collection/art/tidehouse-3-sm.webp) | ![A square of floor tiles](../collection/art/tidehouse-6-sm.webp) |

In _How to Carry the Sun_ a village prepares for an eclipse. Nela Vey’s four-colour woodcuts show the work of carrying a paper sun, making it cast a shadow, and deciding which part of the sky to leave behind. As you turn the prints over, one of the three circles on the instruction slip goes dark.

| The ascent                                                     | The bridge                                                  | The exchange                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------- |
| ![The suns climb a hill](../collection/art/festival-1-sm.webp) | ![Light in the river](../collection/art/festival-3-sm.webp) | ![A black disc above the snow](../collection/art/festival-6-sm.webp) |

The sixth inscription in each show leads outside. These are in-world photographs of [two sculptures](../src/museum/tides.ts). The chair pitches on a small raft of glazed tiles. Two discs at different distances make an eclipse when viewed from a particular point on the bridge. Walk a little further and the sun comes back. The reflection never quite agrees with the sky.

| Fial’s forwarding address          | The procession                          |
| ---------------------------------- | --------------------------------------- |
| ![The red chair at sea](chair.jpg) | ![Three suns above the water](suns.jpg) |

## Beyond the catalogue

The [Library of Babel’s browsable addresses](https://libraryofbabel.info/browse.cgi) suggested a way to let a visitor give directions to an impossible place. A number directly locates a room. A phrase supplies a number. The browser prints six works from that address, down to the individual pen strokes. A person who knows the address can see the same collection years later without a stored copy of any of its images.

![Eighteen studies from the Hypereal Press](press.jpg)

The press works in families of marks. The curves of a shell are related to the lines of a score, and the changing depth of a river has something in common with the density of a flock. Six families supply one work apiece. Their order, scale and pigments change from room to room.

## The picture index

There is a long run of rooms in which the first work is always a square of indigo cloth. The weavers had sixteen by sixteen decisions to make. They left one cloth for every answer.

| The index                                | The first wall                                                   | In the visitor’s hands                             |
| ---------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| ![A swallow traced in gold](pattern.jpg) | ![A Cloth for the Next Visitor on the gallery wall](weavers.jpg) | ![A postcard from The Weight of Air](postcard.jpg) |

Read the grid from left to right, top to bottom. A gold square is a one, an indigo square a zero. An extra leading one keeps every empty row in place. The resulting integer is the room’s address. The sequence from 2²⁵⁶ to 2²⁵⁷ − 1 holds exactly one of every possible arrangement. Every thread can be recovered from the number alone. In the [studio](../src/plates/loom.ts) each pick of silk varies a little, and the border gets its own band of small lozenges.

The visitor’s camera takes an impression of the space itself. The paper margins, lettering and mark are drawn locally. A postcard can travel with its owner after the browser closes.

## Construction notes

- The four interlocking ellipses of the mark reappear as a brass sculpture at the first bridge. Newsreader sets the titles and the handwritten-style notes. DM Sans sets navigation and labels. Both typefaces are served locally.
- The architectural studies, horizon, scanned-looking surfaces and opening works were made with Nano Banana 3 through OpenRouter. The moving building, water, distant pavilions and sculptures are rendered from code. [The prompt ledger](prompts.json) records each brief, optional reference image name and output path. Entries marked “study” are unused architectural explorations. Each artwork has separate thumbnail, gallery and inspection files.
- Six opening shows and the two permanent solo exhibitions were individually written and directed. _The Breaking Basin_ was produced by the daily curator, reviewed, edited and made part of the portable archive.
- The [daily curator](../server/curator.ts) commissions a sustained cycle on seven of every eight days. It chooses a material process, sets a palette and asks how an object might change across six compositions. The opening image travels with the brief for the other five. On the eighth day, three artists offer pairs of conflicting accounts.
- The sibling projects `hypereal`, `cursor-museum` and `MuseumOfBabel` informed the daily chronology, artist records and artwork view. The spatial design, writing, artwork series, print algorithms and interaction model were made for this edition of Hypereal.
