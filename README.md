# Hypereal

An infinite museum of imagined art. Its galleries stand in a labyrinth of bridges on the water. Return by another route and you might see an object from a painting waiting outside. A new exhibition opens every day.

![The approach to Hypereal](public/architecture/gate-dark-sm.webp)

## Run locally

Use Node.js 24 or later with npm. The server uses Node’s built-in SQLite. Nine permanent exhibitions, their 54 works, seven related works and all the architecture ship with the project. They can be visited offline. With no key configured, the daily print studio runs locally.

```sh
npm ci
npm run dev
```

Open [the museum](http://127.0.0.1:4173). For production, run `npm run build` followed by `npm start`. The Node server serves both the built site and its catalogue. Serving the contents of `dist` alone omits the API.

On a machine connected to Tailscale, run the production build and bind the server to the machine’s private address.

```sh
HOST="$(tailscale ip -4)" PORT=4173 npm start
```

Open the address printed by the server on a phone connected to the same tailnet. Leave the terminal open. The preview on this Mac runs in the **Hypereal · Tailscale** Rex tab. The computer must be awake for visitors to connect. This project installs no background services.

## A visit

- **Enter museum** or tap the arch. Walk the causeway to _The Weight of Air_. Drag to look, tap the ground to move, or use the touch pad. On desktop use WASD and the arrow keys. Select a work twice to read its label. The artwork strip and keys 1–6 position the camera.
- Each gold dot on the compass is a bridge. Look through a door to see its destination, then tap the opening. **Next room** follows a continuous route through the collection. Open **Rooms** with the compass or M. The plan lets you face a numbered work, take any open bridge or copy a link to this room. **Surrounding rooms** shows the neighbouring bridges.
- For a short circuit, go south to _The Last Tenant_, east to _How to Carry the Sun_, north to the latest exhibition and west to the entrance. Take **Artworks → Begin the series** in either permanent solo show. Look at the backs in order. The last one offers a way outside.
- **Find a room** accepts words, phrases and numbers. The same spelling always locates the same room. **Find by drawing** opens [the picture index](shared/picture.ts). Every pattern on the grid has a room where it hangs as woven silk. Draw with a finger or mouse, or use the arrow keys and Space. Turn the textile over to recover the pattern.
- **Exhibitions** and **Collection** provide a complete alternative to the 3D walk. Search names, subjects or accession numbers, filter by medium, save locally, or copy a link to either face of an artwork. A browser without WebGL 2 can open the works through the catalogue.
- Seven accession numbers in the first week are stamped **Duplicate**. Start with _The Unmooring_ in _The Weight of Air_ and turn it over. Follow the number or type it into **Find a room**.
- In an artwork view, use the arrows or swipe, F to flip, Z to enlarge, a pinch or the mouse wheel to zoom, and Escape to step back. In the walk press ? for help.
- Open **How to explore** and choose **Make a postcard**, or press C. Drag to frame the scene, press the shutter and save a JPEG. Only the virtual camera is used.
- The entrance and catalogue have light and dark modes. The 3D walk stays at dusk. Your chosen theme returns when you leave. Theme and bookmarks stay in local storage for that browser and origin. Sound is opt-in. The browser synthesizes a score that changes with the room, the distance to the water and the work you approach.

## Daily exhibitions

The application checks the New York calendar on startup and every 30 seconds while running. It begins the next exhibition at 11:30 pm local museum time and makes it visible at midnight. An open browser checks for changes every minute and when it becomes visible. If the host slept through a date, it prepares the current day when it wakes. It skips missed days to avoid a burst of charges. A previous exhibition stays available while the new one is being made.

For AI commissions put an OpenRouter key in the server’s ignored `.env` file, following [.env.example](.env.example). Both `OPENROUTER_API_KEY` and the existing lowercase `openrouter` are recognized. Use a dedicated key with a non-resetting provider spending limit. The key stays on the server. Visitors have no endpoint that places orders.

1. The curator uses a date, a situation and the last 28 titles to commission six pieces. A schema validates the [plan](server/curator.ts). Seven days in eight are solo exhibitions, with a single medium, a common palette and a motif that changes across six works. The remaining day brings three pairs of works by three invented artists. Six notes on the backs form a second story.
2. The image client orders six 2K works in sequence through [Nano Banana 3 on OpenRouter](https://openrouter.ai/google/gemini-nano-banana-3), using its [image generation interface](https://openrouter.ai/docs/guides/overview/multimodal/image-generation). The first finished work in each series or pair becomes a visual reference for its companions. Sharp writes an archival WebP, a gallery texture and a thumbnail for each.
3. SQLite leases protect against duplicate jobs. The server saves the plan and each finished image, resumes partial jobs and only publishes a complete exhibition. After three failed attempts spaced five minutes apart, the local print studio supplies that date.
4. Without a key, in offline mode, or when the limit is reached, the same calendar produces an original local print edition using deterministic browser drawings. Numbered rooms also use the local studio, with seven exceptions for the works filed under duplicate numbers. Visiting any room, tracing a pattern and making a postcard are free. Once published, an edition is fixed.

The server checks [key usage and remaining credit](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key) before each order. It reserves $0.50 locally per request and settles at reported cost. Ambiguous failures retain the reservation. The application ceiling is $100, and `HYPEREAL_BUDGET_USD` can lower it. The provider counter includes the opening images and any other activity on the key. The SQLite ledger covers this installation’s daily orders only. The provider’s own credit limit is the final spending control.

| Setting                  | Effect                                            |
| ------------------------ | ------------------------------------------------- |
| `HYPEREAL_OFFLINE=1`     | Only generate local prints for new dates          |
| `HYPEREAL_SCHEDULER=off` | Disable automatic publishing                      |
| `HYPEREAL_DATA`          | Override the persistent directory, default `data` |
| `HOST`, `PORT`           | Override the loopback address and port 4173       |

Back up `data/` including SQLite and the editions directory together while the server is stopped. Keep that directory across deployments. A fresh directory begins with the nine permanent exhibitions.

```sh
npm run publish:day -- --status
npm run publish:day
```

The first command reads the balance. The second publishes today if absent and may incur charges. To explicitly prepare a missing date, append `-- YYYY-MM-DD` to the second command. An early publication stays hidden until its date.

## Artwork storage

The site uses stable same-origin paths under `/art/` and `/editions/`. The server checks them against the catalogue and the New York date before reading any bytes. A commission prepared tonight stays private until tomorrow. The browser can use the same URLs in the catalogue, WebGL textures, magnifier and postcards.

By default, [the opening collection](collection/art) lives outside the public build. New images go into `data/editions/`. No artwork files are bundled into Vite. The building textures, sky and fallback views ship with the interface.

### Switch to a private Cloudflare R2 bucket

1. Create a private bucket. Create a [Cloudflare R2 Object Read & Write token](https://developers.cloudflare.com/r2/api/tokens/) scoped to that bucket. Save the S3 **Access Key ID** and **Secret Access Key** from the creation screen. Each field has a different value. The separate token value is unused.
2. Set `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in the server’s ignored `.env` file. The alias `R2_SECRET_ACCESS_KEY_ID` also works. The optional `R2_ENDPOINT` is the jurisdiction-specific S3 origin shown in Cloudflare, without the bucket name. `R2_PREFIX` defaults to `hypereal/v1`. Keep the bucket private and leave `HYPEREAL_STORAGE=local` during the move.
3. Inventory, copy and verify the files using the same data directory as the running server.

```sh
npm run storage
npm run storage -- --copy
npm run storage -- --verify
```

The first command is local. Copy uses [conditional writes](https://developers.cloudflare.com/r2/api/s3/api/) to avoid overwriting any object and reads back every file for a byte comparison. The commands include the seven duplicate accessions and complete editions waiting for midnight. A different object at the same key stops the transfer. It is safe to repeat the copy after an interruption. Verify compares all files again without writing.

4. After verification, set `HYPEREAL_STORAGE=r2` and restart the Node server. The server reads from the private bucket, with local files as a fallback. It uploads and verifies the 18 files for each new commission before publishing it. Storage failures retry after one minute using the saved images. Switching back to `local` and restarting uses the original files.

Keep `data/archive.sqlite` on persistent storage. It holds the catalogue, job leases and spending ledger. R2 holds the artwork bytes. The Mac or another Node host still needs to be awake to serve the museum and run its publisher. Keep local backups of the collection and daily editions.

## Verification

```sh
npm test
npm run build
npx playwright install webkit
npm run test:e2e
```

The browser suite uses installed Google Chrome and Playwright WebKit with an iPhone viewport. It starts an isolated, offline process on port 4187. Set `HYPEREAL_TEST_URL` to exercise a running instance. Unit tests use temporary databases and simulated image and storage services. They never call OpenRouter or Cloudflare. The browser tests exercise the moving entrance, four-bridge circuit, hidden installations, artwork viewer, drawings, postcards and midnight handoff.

[Design notes and moodboard](docs/art-direction.md) · [Image prompts](docs/prompts.json)
