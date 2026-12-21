import test from 'node:test'
import assert from 'node:assert/strict'
import { ILLUSTRATIONS, CATEGORY_LABELS, isIllustrationId, illustrationSrc } from './illustrations.js'

test('isIllustrationId kjenner katalogen', () => {
  assert.equal(isIllustrationId(ILLUSTRATIONS[0].id), true)
  assert.equal(isIllustrationId('finnes-ikke'), false)
})

test('illustrationSrc gir sti for lys og mørk', () => {
  const { id } = ILLUSTRATIONS[0]
  assert.match(illustrationSrc(id, 'light'), /^\/linje\/illustrasjoner\/.+\.svg$/)
  assert.match(illustrationSrc(id, 'dark'), /(-kontrast)?\.svg$/)
  assert.equal(illustrationSrc('finnes-ikke', 'light'), null)
})

test('hver kategori har norsk navn', () => {
  for (const c of new Set(ILLUSTRATIONS.map((i) => i.category))) {
    assert.ok(CATEGORY_LABELS[c], c)
  }
})
