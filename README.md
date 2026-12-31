# FeatherBase Bird Images (`featherbase-images`)

Static image asset repository backing [FeatherBase](https://featherbase.netlify.app), the Indian subcontinent bird field guide. Published via GitHub Pages (`sagnikb7.github.io/featherbase-images`) to serve optimized species photographs for the gallery and shareable trading cards.

## Repository Contents

```text
birdImages/
├── .gitignore
├── README.md
└── assets/
    └── images/
        └── optimised_birds/    # Web-optimized JPEG photographs served to FeatherBase
```

### Current Catalog Snapshot

| Metric | Value |
| --- | --- |
| Optimized image files | `2,417` JPEGs |
| Species covered | `607` unique binomials (catalog serials `#1`–`#610`, minus `#33`, `#64`, `#65`) |
| Total directory size | `~157.5 MB` (`~67.9 KB` average per image) |
| Target images per species | Up to `4` |
| Hosted CDN base URL | `https://sagnikb7.github.io/featherbase-images/assets/images/optimised_birds` |

### Filename Convention

Every file in `assets/images/optimised_birds/` follows the naming pattern produced by `birdsImgCollector`:

```text
{Genus_species}-{plumage_or_stage_tag}-{timestamp_ms}-{random_4_digits}.jpg
```

Examples:

- `Asarcornis_scutulata-default-1723572304445-5937.jpg`
- `Harpactes_fasciatus-female-1776938133237-5480.jpg`
- `Calidris_temminckii-juvenile-1750657826344-5563.jpg`
- `Stercorarius_parasiticus-immature_light_morph-1750660522186-1104.jpg`

Common tag segments include `default`, `adult`, `male`, `female`, `adult_male`, `adult_female`, `juvenile`, `immature`, `breeding_adult`, and `nonbreeding_adult`.

## How FeatherBase Consumes This Repository

1. **MongoDB `meta` collection**: Each species document in `meta` (keyed by `serialNumber`) stores an `images` array whose `file` property matches the exact filename in `assets/images/optimised_birds/` and whose `tags` array drives the plumage/stage chips in the species gallery.
2. **Backend API (`featherBase/src/constants/common.js` & `birdService.js`)**: `GET /v1.0/birds/:id` and `GET /v1.0/birds/daily` join `meta.images` and resolve each filename to `${IMAGES_BASE}/${file}`. `GET /v1.0/birds/image-proxy` allowlists only HTTPS URLs under this exact directory for HTML5 Canvas trading-card rendering.
3. **Offline local mode**: When `VITE_IMG_DELIVERY_MODE=offline` in `featherBase`, files can be copied or symlinked into `featherBase/public/images/birds/` for local offline development.

## Adding New Species Images

Images move through a three-stage offline/CLI pipeline so raw downloads are never committed directly and filenames remain 1:1 with MongoDB `meta.images`:

### 1. Collect source images and record `meta` entries

From `/Users/sagnikbetal/Desktop/myProjects/birdsImgCollector`:

```sh
pnpm start 601-615
```

This downloads raw JPEGs into `birdsImgCollector/images/` and writes the matching `{ file, url, tags }` entries to the MongoDB `meta` collection.

### 2. Bulk-compress and strip metadata with `imagebench-cli`

Use the headless CLI from `/Users/sagnikbetal/Desktop/myProjects/imagebench` (`mozjpeg` progressive web preset, metadata stripped, exact filenames preserved):

```sh
IMAGEBENCH_CLI="/Users/sagnikbetal/Desktop/myProjects/imagebench/dist/ImageBench.app/Contents/MacOS/imagebench-cli"

# Verify mozjpeg (cjpeg) and exiftool are ready
"$IMAGEBENCH_CLI" doctor --json

# Dry-run first to confirm discovered count
"$IMAGEBENCH_CLI" compress \
  /Users/sagnikbetal/Desktop/myProjects/birdsImgCollector/images \
  --output /Users/sagnikbetal/Desktop/myProjects/birdImages/assets/images/optimised_birds \
  --preset web \
  --metadata remove-all \
  --dry-run \
  --json

# Run compression directly into optimised_birds
"$IMAGEBENCH_CLI" compress \
  /Users/sagnikbetal/Desktop/myProjects/birdsImgCollector/images \
  --output /Users/sagnikbetal/Desktop/myProjects/birdImages/assets/images/optimised_birds \
  --preset web \
  --metadata remove-all \
  --json
```

> **Important:** Keep filenames unchanged after `birdsImgCollector` writes to MongoDB `meta`. Do not run compression into a folder where identical filenames already exist, as `imagebench-cli` is collision-safe and never overwrites existing files in place. Clear `birdsImgCollector/images/` after verifying a batch has been compressed and committed.

### 3. Verify and commit

Check that the compressed count matches the collected batch and no temporary or hidden files were staged, then commit and (with explicit approval) push to `origin/main` so GitHub Pages publishes the new assets.
