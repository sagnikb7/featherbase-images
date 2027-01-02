# FeatherBase Bird Images (`featherbase-images`)

Static asset and catalog-data repository backing [FeatherBase](https://featherbase.netlify.app), the Indian subcontinent bird field guide. Published via GitHub Pages (`sagnikb7.github.io/featherbase-images`) to serve static bird JSON data, optimized species photographs, and `144px` WebP list thumbnails.

`featherBase` is a code-only repository and never stores bird photos or thumbnails; all media and exported static JSON live here.

## Repository Contents

```text
birdImages/
├── .gitignore
├── README.md
├── assets/
│   └── images/
│       ├── optimised_birds/    # Web-optimized JPEG photographs (up to 4 per species)
│       └── thumbs/             # 144px WebP list thumbnails (<serialNumber>.webp)
├── data/
│   ├── birds.json              # Full records for all species (saved offline by SW)
│   ├── birds/                  # One JSON file per species (<serial>.json) for fast first visits
│   └── catalog.json            # Compact index for search, Discover, and list views
└── scripts/
    └── build-data.mjs          # Generates data/ from a featherBase local DB dump
```

### Current Catalog Snapshot (`#1`–`#800`)

| Metric | Value |
| --- | --- |
| Total species in `data/` | `800` (`catalog.json`: `546.2 KB` / `86.2 KB` gz · `birds.json`: `2.08 MB` / `378.1 KB` gz · `birds/*.json`: `2.7 KB` avg) |
| Optimized photo JPEGs | `3,159` files (`175.9 MB` total, `57.0 KB` avg) |
| WebP list thumbnails | `797` files (`1.5 MB` total, `1.9 KB` avg, `144px` wide) |
| Species with photos | `797` (`#1`–`#800`, minus `#33`, `#64`, `#65`) |
| Target images per species | Up to `4` |
| Hosted CDN base URL | `https://sagnikb7.github.io/featherbase-images/` |

### Filename Conventions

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

Every file in `assets/images/thumbs/` is keyed directly by catalog serial number: `{serialNumber}.webp` (generated via `pnpm thumbs:generate` in `featherBase` using `cwebp`).

## How FeatherBase Consumes This Repository

Configured via `web/src/config/imageSources.json` and a single env var **`VITE_IMAGE_SOURCE`** in `featherBase`:

| `VITE_IMAGE_SOURCE` | Where used | JSON data (`data/`) | Photos | Thumbnails |
| --- | --- | --- | --- | --- |
| `local` | `pnpm dev`, Docker | `/data/` (bind-mounted from `../birdImages/data`) | `/images/birds/` (from `optimised_birds/`) | `/images/thumbs/` (from `thumbs/`) |
| `github` | Default fallback, Render | `https://sagnikb7.github.io/featherbase-images/data/` | `.../assets/images/optimised_birds/` | `.../assets/images/thumbs/` |
| `avicommons` | Netlify | `https://sagnikb7.github.io/featherbase-images/data/` | `https://static.avicommons.org/` (`480px`) | `https://static.avicommons.org/` (`160px`) |

The backend API (`GET /v1.0/birds/image-proxy`) allowlists only HTTPS URLs under `assets/images/optimised_birds/` and `static.avicommons.org/` for canvas trading-card rendering.

## Updating the Bird Data

The FeatherBase frontend reads the files in `data/` directly, so search and species pages need no database in production. Never edit them by hand. After changing birds in MongoDB and committing any new photos/thumbnails here:

```sh
# In featherBase: writes birds.json and meta.json to data/local-dump/latest
pnpm db:dump

# In this repository
node scripts/build-data.mjs ../featherBase/data/local-dump/latest
git diff --stat data
```

In `birds.json` and `catalog.json` each species is on its own line, so the diff shows exactly which ones changed. Nothing is written if a required field is missing, a serial number repeats, a photo is not in this repository, or a species has disappeared (pass `--allow-removals` if that is intended). Database-only fields such as `_id`, `hash`, and source `url` are left out.

Run the script's tests with `node --test scripts/*.test.mjs`.

## Adding New Species Images & Thumbnails

From `featherBase`, run the automated collector (`pnpm pipeline:collect-images "<serials>"`), or run the steps manually:

### 1. Collect source images and record `meta` entries

From `/Users/sagnikbetal/Desktop/myProjects/birdsImgCollector`:

```sh
pnpm start 801-810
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

> **Important:** Keep filenames unchanged after `birdsImgCollector` writes to MongoDB `meta`. Clear `birdsImgCollector/images/` after verifying a batch has been compressed and committed.

### 3. Generate `144px` WebP thumbnails & refresh `data/`

From `featherBase`:

```sh
pnpm thumbs:generate -- --serials "801-810"
pnpm avicommons:generate
```

### 4. Verify and push

Confirm no stray or hidden files are staged, commit `assets/images/optimised_birds`, `assets/images/thumbs`, and `data/` here first, and push to `origin/main` so GitHub Pages publishes the new assets before updating `featherBase`.
