import type { Archetype, Artifact, Materials } from '../shared/museum'

export const OPENING_ARTIFACTS: Record<string, Artifact> = {
  "2026-12-11": {
    "url": "/art/air-silk.glb",
    "title": "Three Miles, Laid Flat",
    "alt": "A length of scarlet silk billowing in the wind above the dark water.",
    "gate": 1,
    "offset": [
      16,
      0,
      0
    ],
    "yaw": 0.7853981633974483,
    "shader": "fabric",
    "motion": "wind",
    "view": {
      "yaw": -0.7683981633974483,
      "pitch": 0.094
    },
    "reverseView": {
      "yaw": -0.8023981633974483,
      "pitch": 0.094
    }
  },
  "2026-12-04": {
    "url": "/art/tidehouse-chair.glb",
    "title": "14 Rua da Dobra",
    "alt": "A vermilion wooden chair resting on a small raft of broken blue floor tiles at sea.",
    "gate": -2,
    "offset": [
      -4.4,
      0,
      -15.8
    ],
    "yaw": 2.9261944901923447,
    "shader": "painted",
    "motion": "float",
    "view": {
      "yaw": -2.356194490192345,
      "pitch": -0.17,
      "aspectMargin": 0.17,
      "lateralMargin": 4.8
    }
  },
  "2026-12-03": {
    "url": "/art/festival-suns.glb",
    "title": "The Eclipse Procession",
    "alt": "Three yellow paper suns on timber poles aligned with a dark eclipsing disc.",
    "gate": -2,
    "offset": [
      0,
      0,
      -16
    ],
    "yaw": -0.7853981633974483,
    "shader": "painted",
    "view": {
      "yaw": 0.7853981633974483,
      "pitch": 0.105
    }
  }
}

// Populated by `npx tsx scripts/port-exhibits.ts`
export const OPENING_MATERIALS: Record<string, Materials> = {
  "2026-12-11": {
    "wall": {
      "map": "/art/air-wall.webp",
      "normal": "/art/air-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/air-floor.webp",
      "normal": "/art/air-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/air-exterior.webp",
      "normal": "/art/air-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#b8b7b2",
    "lamp": "#e6d3ae",
    "inlay": "#be9d73",
    "trim": "#302921",
    "ceiling": "drum"
  },
  "2026-12-10": {
    "wall": {
      "map": "/art/blue-wall.webp",
      "normal": "/art/blue-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/blue-floor.webp",
      "normal": "/art/blue-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/blue-exterior.webp",
      "normal": "/art/blue-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#343d45",
    "lamp": "#e1ebef",
    "inlay": "#b7cad6",
    "trim": "#2f4b61",
    "ceiling": "radial"
  },
  "2026-12-09": {
    "wall": {
      "map": "/art/rooms-wall.webp",
      "normal": "/art/rooms-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/rooms-floor.webp",
      "normal": "/art/rooms-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/rooms-exterior.webp",
      "normal": "/art/rooms-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#302e2a",
    "lamp": "#ffdcab",
    "inlay": "#d59a64",
    "trim": "#482315",
    "ceiling": "lattice"
  },
  "2026-12-08": {
    "wall": {
      "map": "/art/fruit-wall.webp",
      "normal": "/art/fruit-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/fruit-floor.webp",
      "normal": "/art/fruit-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/fruit-exterior.webp",
      "normal": "/art/fruit-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#95957f",
    "lamp": "#e2f6e3",
    "inlay": "#d7d4b3",
    "trim": "#5b6d66",
    "ceiling": "ribs"
  },
  "2026-12-07": {
    "wall": {
      "map": "/art/map-wall.webp",
      "normal": "/art/map-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/map-floor.webp",
      "normal": "/art/map-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/map-exterior.webp",
      "normal": "/art/map-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#706455",
    "lamp": "#ead7b4",
    "inlay": "#c6a26d",
    "trim": "#4a3a28",
    "ceiling": "drum"
  },
  "2026-12-06": {
    "wall": {
      "map": "/art/machine-wall.webp",
      "normal": "/art/machine-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/machine-floor.webp",
      "normal": "/art/machine-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/machine-exterior.webp",
      "normal": "/art/machine-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#3f3e3c",
    "lamp": "#ffcc44",
    "inlay": "#ecba52",
    "trim": "#3a342c",
    "ceiling": "eclipse"
  },
  "2026-12-05": {
    "wall": {
      "map": "/art/basin-wall.webp",
      "normal": "/art/basin-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/basin-floor.webp",
      "normal": "/art/basin-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/basin-exterior.webp",
      "normal": "/art/basin-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#606161",
    "lamp": "#d8ecea",
    "inlay": "#b5c8c2",
    "trim": "#2c474a",
    "ceiling": "radial"
  },
  "2026-12-04": {
    "wall": {
      "map": "/art/tidehouse-wall.webp",
      "normal": "/art/tidehouse-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/tidehouse-floor.webp",
      "normal": "/art/tidehouse-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/tidehouse-exterior.webp",
      "normal": "/art/tidehouse-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#6c6a61",
    "lamp": "#e2f2ee",
    "inlay": "#c9c2a3",
    "trim": "#36544f",
    "ceiling": "ribs"
  },
  "2026-12-03": {
    "wall": {
      "map": "/art/festival-wall.webp",
      "normal": "/art/festival-wall-normal.webp",
      "repeat": 4.2,
      "strength": 0.72
    },
    "floor": {
      "map": "/art/festival-floor.webp",
      "normal": "/art/festival-floor-normal.webp",
      "repeat": 3.6,
      "strength": 0.58
    },
    "exterior": {
      "map": "/art/festival-exterior.webp",
      "normal": "/art/festival-exterior-normal.webp",
      "repeat": 4.8,
      "strength": 0.85
    },
    "exteriorTint": "#504c47",
    "lamp": "#ffcc44",
    "inlay": "#ecba52",
    "trim": "#4f3d1c",
    "ceiling": "eclipse"
  }
}

export const OPENING_SKIES: Record<string, string> = {
  "2026-12-11": "/art/air-sky.webp",
  "2026-12-10": "/art/blue-sky.webp",
  "2026-12-09": "/art/rooms-sky.webp",
  "2026-12-08": "/art/fruit-sky.webp",
  "2026-12-07": "/art/map-sky.webp",
  "2026-12-06": "/art/machine-sky.webp",
  "2026-12-05": "/art/basin-sky.webp",
  "2026-12-04": "/art/tidehouse-sky.webp",
  "2026-12-03": "/art/festival-sky.webp",
}

export const OPENING_ARCHETYPES: Record<string, Archetype> = {
  "2026-12-11": "nave",
  "2026-12-10": "rotunda",
  "2026-12-09": "enfilade",
  "2026-12-08": "chamber",
  "2026-12-07": "enfilade",
  "2026-12-06": "nave",
  "2026-12-05": "rotunda",
  "2026-12-04": "enfilade",
  "2026-12-03": "rotunda",
}
