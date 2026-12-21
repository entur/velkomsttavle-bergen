import test from 'node:test'
import assert from 'node:assert/strict'
import { pickVariants } from './illustrations-pick.mjs'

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
