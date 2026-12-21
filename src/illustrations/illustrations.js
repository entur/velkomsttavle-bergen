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

const byId = new Map(catalog.map((i) => [i.id, i]))

export function isIllustrationId(id) {
  return byId.has(id)
}

export function illustrationSrc(id, mode) {
  const item = byId.get(id)
  if (!item) return null
  return `/linje/illustrasjoner/${mode === 'dark' ? item.dark : item.light}`
}
