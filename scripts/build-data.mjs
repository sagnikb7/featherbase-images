// Turns a FeatherBase database dump into the data files the app loads:
//   data/catalog.json  short fields and the first photo of every bird, for search and the home page
//   data/birds.json    everything shown on a bird's page
//   data/birds/1.json  the same for one bird, so a first visit does not wait for all of them
// The first two hold one bird per line, so git shows exactly which birds changed.
//
// Usage: node scripts/build-data.mjs <folder with birds.json and meta.json> [--allow-removals]
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const DATABASE_FIELDS = ['_id', '__v', 'hash', 'created_at']
const CATALOG_FIELDS = [
  'serialNumber', 'name', 'scientificName', 'order', 'family', 'commonGroup', 'colors', 'diet',
  'habitat', 'bestSeenAt', 'migrationStatus', 'iucnStatus', 'rarity', 'size', 'lengthCm',
]
const REQUIRED_FIELDS = ['name', 'scientificName', 'order', 'family', 'commonGroup']

const without = (record, fields) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => !fields.includes(key)))

const pick = (record, fields) =>
  Object.fromEntries(fields.filter(key => record[key] !== undefined).map(key => [key, record[key]]))

function combine(bird, meta) {
  const images = (meta?.images ?? []).map(({ file, tags }) => ({ file, tags: tags ?? [] }))
  const ebirdSlug = meta?.ebirdSlug || bird.ebirdSlug || bird.speciesCode
  const imageStatus = meta?.imageStatus || (images.length ? 'complete' : undefined)
  return {
    ...without(bird, DATABASE_FIELDS),
    meta: { ...(ebirdSlug && { ebirdSlug }), ...(imageStatus && { imageStatus }), images },
  }
}

const toCatalogEntry = bird => ({
  ...pick(bird, CATALOG_FIELDS),
  imageStatus: bird.meta.imageStatus,
  image: bird.meta.images[0]?.file,
})

/** Combines both collections and lists every problem that would break the app. */
export function buildData(birdDocs, metaDocs, photos, previousSerials = []) {
  const problems = []
  const metaBySerial = new Map(metaDocs.map(meta => [meta.serialNumber, meta]))
  const birds = birdDocs
    .map(bird => combine(bird, metaBySerial.get(bird.serialNumber)))
    .sort((a, b) => a.serialNumber - b.serialNumber)

  const serials = new Set()
  for (const bird of birds) {
    const label = `#${bird.serialNumber} ${bird.name ?? ''}`.trim()
    if (!Number.isInteger(bird.serialNumber) || bird.serialNumber < 1)
      problems.push(`${label}: the serial number is not valid`)
    if (serials.has(bird.serialNumber))
      problems.push(`${label}: the serial number is used twice`)
    serials.add(bird.serialNumber)
    for (const field of REQUIRED_FIELDS) {
      if (!bird[field])
        problems.push(`${label}: ${field} is missing`)
    }
    for (const { file } of bird.meta.images) {
      if (!photos.has(file))
        problems.push(`${label}: photo ${file} is not in this repository`)
    }
  }
  if (!birds.length)
    problems.push('The dump has no birds')

  const removed = previousSerials.filter(serial => !serials.has(serial))
  return { birds, catalog: birds.map(toCatalogEntry), problems, removed }
}

const toLines = records => `[\n${records.map(record => JSON.stringify(record)).join(',\n')}\n]\n`
const readJson = file => JSON.parse(readFileSync(file, 'utf8'))

function main(args) {
  const dump = args.find(arg => !arg.startsWith('--'))
  if (!dump)
    throw new Error('Usage: node scripts/build-data.mjs <folder with birds.json and meta.json> [--allow-removals]')

  const photos = new Set(readdirSync(path.join(ROOT, 'assets/images/optimised_birds')))
  const birdsFile = path.join(ROOT, 'data/birds.json')
  const previous = existsSync(birdsFile) ? readJson(birdsFile).map(bird => bird.serialNumber) : []
  const { birds, catalog, problems, removed } = buildData(
    readJson(path.join(dump, 'birds.json')),
    readJson(path.join(dump, 'meta.json')),
    photos,
    previous,
  )
  if (removed.length && !args.includes('--allow-removals'))
    problems.push(`Birds missing from this dump: ${removed.join(', ')}. Use --allow-removals if that is intended`)
  if (problems.length)
    throw new Error(`Nothing was written:\n${problems.map(problem => `  ${problem}`).join('\n')}`)

  const singles = path.join(ROOT, 'data/birds')
  rmSync(singles, { recursive: true, force: true })
  mkdirSync(singles, { recursive: true })
  for (const bird of birds)
    writeFileSync(path.join(singles, `${bird.serialNumber}.json`), `${JSON.stringify(bird)}\n`)
  writeFileSync(birdsFile, toLines(birds))
  writeFileSync(path.join(ROOT, 'data/catalog.json'), toLines(catalog))
  console.log(`Wrote ${birds.length} birds to data/`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2))
  }
  catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
