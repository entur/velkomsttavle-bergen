import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogShrinkError, pickVariants } from './illustrations-pick.mjs'

test('velger lys og kontrast, ignorerer darkmode og background', () => {
  assert.deepEqual(
    pickVariants(['Clock.svg', 'Clock-contrast.svg', 'Clock-darkmode.svg', 'Clock-background.svg']),
    { light: 'Clock.svg', dark: 'Clock-contrast.svg' }
  )
})

test('velger left når left/right finnes', () => {
  assert.deepEqual(
    pickVariants(['Dog left.svg', 'Dog left-contrast.svg', 'Dog right.svg', 'Dog right-contrast.svg']),
    { light: 'Dog left.svg', dark: 'Dog left-contrast.svg' }
  )
})

test('uten kontrast brukes lys også som mørk', () => {
  assert.deepEqual(pickVariants(['Bus.svg']), { light: 'Bus.svg', dark: 'Bus.svg' })
})

test('bare background gir null', () => {
  assert.equal(pickVariants(['Bus-background.svg']), null)
})

import { applySizeCap } from './illustrations-pick.mjs'

test('alt under taket beholdes', () => {
  assert.deepEqual(
    applySizeCap({ light: 'A.svg', dark: 'A-contrast.svg' }, { 'A.svg': 100, 'A-contrast.svg': 200 }, 500),
    { light: 'A.svg', dark: 'A-contrast.svg' }
  )
})

test('for stor lys variant gir null', () => {
  assert.equal(
    applySizeCap({ light: 'A.svg', dark: 'A-contrast.svg' }, { 'A.svg': 900, 'A-contrast.svg': 200 }, 500),
    null
  )
})

test('for stor mørk variant bruker lys som mørk', () => {
  assert.deepEqual(
    applySizeCap({ light: 'A.svg', dark: 'A-contrast.svg' }, { 'A.svg': 100, 'A-contrast.svg': 900 }, 500),
    { light: 'A.svg', dark: 'A.svg' }
  )
})

// Synken tømmer mappen og skriver den på nytt. Et tomt eller kraftig krympet
// resultat betyr nesten alltid at noe er galt i kilden (flyttet mappe, feil
// gren, tom respons), ikke at designsystemet har slettet illustrasjonene.
test('stopper synken når den nye katalogen er tom', () => {
  assert.match(catalogShrinkError(0, 66), /0 illustrasjoner/)
  assert.match(catalogShrinkError(0, 0), /0 illustrasjoner/)
})

test('stopper synken når den nye katalogen har under halvparten av dagens', () => {
  assert.match(catalogShrinkError(32, 66), /32 .*66/)
  assert.match(catalogShrinkError(1, 3), /1 .*3/)
})

test('lar synken gå når katalogen holder seg, vokser eller krymper litt', () => {
  assert.equal(catalogShrinkError(33, 66), null)
  assert.equal(catalogShrinkError(66, 66), null)
  assert.equal(catalogShrinkError(80, 66), null)
  // Uten katalog fra før er alt annet enn tomt godt nok.
  assert.equal(catalogShrinkError(5, 0), null)
})
