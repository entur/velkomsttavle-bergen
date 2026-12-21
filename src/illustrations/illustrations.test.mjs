import test from 'node:test'
import assert from 'node:assert/strict'
import { ILLUSTRATIONS, CATEGORY_LABELS, OTHER_CATEGORY_LABEL, categoryLabel, isIllustrationId, illustrationSrc } from './illustrations.js'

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

// Katalogen synkes ukentlig fra designsystemet. En ny eller omdøpt kategori
// der skal ikke kunne gjøre testene røde på main og stoppe hver deploy, så en
// ukjent kategori havner under «Annet» i stedet for å feile.
test('en ukjent kategori havner under «Annet»', () => {
  assert.equal(OTHER_CATEGORY_LABEL, 'Annet')
  assert.equal(categoryLabel('Helt ny kategori'), 'Annet')
  assert.equal(categoryLabel(undefined), 'Annet')
  assert.equal(categoryLabel('Animals'), CATEGORY_LABELS.Animals)
})

// Feiler ikke: en kategori uten norsk navn er lov, men bør få et. Meldingen
// står i testutskriften.
test('hver kategori i katalogen har norsk navn eller faller til «Annet»', (t) => {
  for (const c of new Set(ILLUSTRATIONS.map((i) => i.category))) {
    assert.equal(typeof categoryLabel(c), 'string', c)
    if (!Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, c)) {
      t.diagnostic(`Kategorien «${c}» har ikke norsk navn og vises under «Annet».`)
    }
  }
})
