import assert from 'node:assert/strict'
import test from 'node:test'
import { buildData } from './build-data.mjs'

// Same shape as birds.json and meta.json from `pnpm db:dump` in featherBase.
const bird = (serialNumber, extra = {}) => ({
  _id: '6672', __v: 0, hash: 'abc', created_at: '2024-06-18T19:19:09.659Z', updated_at: '2026-12-31T07:05:42.032Z',
  serialNumber, name: `Bird ${serialNumber}`, scientificName: 'Avis avis', order: 'Passeriformes', family: 'Corvidae',
  commonGroup: 'Crows', identification: 'Black.', speciesCode: 'bird1', ...extra,
})
const meta = { serialNumber: 1, ebirdSlug: 'slug1', imageStatusReason: 'x', images: [{ file: 'a.jpg', url: 'https://x', tags: ['adult'] }] }
const photos = new Set(['a.jpg'])

test('combines birds with their photos and drops database fields', () => {
  const { birds, catalog, problems } = buildData([bird(2), bird(1)], [meta], photos)
  assert.deepEqual(problems, [])
  assert.deepEqual(birds.map(entry => entry.serialNumber), [1, 2])
  assert.deepEqual(birds[0].meta, { ebirdSlug: 'slug1', imageStatus: 'complete', images: [{ file: 'a.jpg', tags: ['adult'] }] })
  assert.deepEqual(birds[1].meta, { ebirdSlug: 'bird1', images: [] })
  for (const field of ['_id', '__v', 'hash', 'created_at'])
    assert.ok(!(field in birds[0]))
  assert.equal(catalog[0].image, 'a.jpg')
  assert.ok(!('identification' in catalog[0]))
})

test('reports mistakes that would break the app', () => {
  const { problems } = buildData([bird(1), bird(1), bird(0), bird(3, { name: '' })], [{ ...meta, images: [{ file: 'gone.jpg' }] }], photos)
  const text = problems.join('\n')
  for (const expected of ['used twice', '#0 Bird 0: the serial number is not valid', '#3: name is missing', 'gone.jpg is not in this repository'])
    assert.match(text, new RegExp(expected))
  assert.match(buildData([], [], photos).problems.join(), /no birds/)
})

test('notices birds that disappeared since the last time', () => {
  assert.deepEqual(buildData([bird(1)], [], photos, [1, 2]).removed, [2])
})
