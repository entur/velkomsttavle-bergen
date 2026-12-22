import catalog from './catalog.json' with { type: 'json' }

export const ILLUSTRATIONS = catalog

// Rekkefølgen her er rekkefølgen kategoriene vises i admin.
export const CATEGORY_LABELS = {
  Animals: 'Dyr',
  Concepts: 'Konsepter',
  Devices: 'Enheter',
  'Front page': 'Forside',
  Hands: 'Hender',
  Landscape: 'Landskap',
  Objects: 'Gjenstander',
  Scenario: 'Situasjoner',
  Staff: 'Ansatte',
  Transport: 'Transport',
  Travel: 'Reise',
  Travellers: 'Reisende',
  Utviklingsprinsipper: 'Utviklingsprinsipper',
}

// Katalogen synkes ukentlig fra designsystemet, så en kategori kan dukke opp
// før den har fått norsk navn her. Den vises da under «Annet», sist, i stedet
// for at illustrasjonene forsvinner fra velgeren.
export const OTHER_CATEGORY_LABEL = 'Annet'

export function categoryLabel(category) {
  return Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, category)
    ? CATEGORY_LABELS[category]
    : OTHER_CATEGORY_LABEL
}

const byId = new Map(catalog.map((i) => [i.id, i]))

export function isIllustrationId(id) {
  return byId.has(id)
}

export function illustrationSrc(id, mode) {
  const item = byId.get(id)
  if (!item) return null
  return `/linje/illustrasjoner/${mode === 'dark' ? item.dark : item.light}`
}
