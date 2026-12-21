// Mappene i design-systemet har mange varianter av samme illustrasjon
// (kontrast, darkmode, bakgrunn, venstre/høyre). Skjermen trenger bare en
// lys og en mørk fil, så vi velger dem her.
const isSvg = (f) => /\.svg$/i.test(f)
const has = (f, word) => new RegExp(word, 'i').test(f)

export function pickVariants(fileNames) {
  const files = fileNames
    .filter((f) => isSvg(f) && !has(f, 'background') && !has(f, 'darkmode'))
    .sort()
  const plain = files.filter((f) => !has(f, 'contrast'))
  const contrast = files.filter((f) => has(f, 'contrast'))
  // Ved left/right velger vi left; ellers første i sortert rekkefølge.
  const prefer = (list) => list.find((f) => has(f, 'left')) || list[0]
  const light = prefer(plain)
  if (!light) return null
  // Kontrasten må høre til samme left/right-valg som lyse filen.
  const base = light.replace(/\.svg$/i, '').toLowerCase()
  const dark =
    contrast.find((f) => f.toLowerCase().startsWith(base)) || prefer(contrast) || light
  return { light, dark }
}

// Avgjør hvilke filer som beholdes når en størrelsesgrense gjelder.
// For stor lys fil: hele illustrasjonen droppes. For stor mørk fil: lys brukes også som mørk.
export function applySizeCap({ light, dark }, sizes, maxBytes) {
  if (sizes[light] > maxBytes) return null
  if (dark !== light && sizes[dark] > maxBytes) return { light, dark: light }
  return { light, dark }
}

// Vakten før synken rører mappen: en tom katalog, eller en som har under
// halvparten av dagens, betyr nesten alltid at noe er galt i kilden (flyttet
// mappe, feil gren, tom respons). Da er det bedre at jobben feiler enn at en
// pull request tømmer velgeren og skjermene. Gir feilmeldingen, eller null.
export function catalogShrinkError(nextCount, currentCount) {
  if (nextCount === 0) {
    return 'Synken fant 0 illustrasjoner. Ingenting er endret.'
  }
  if (nextCount * 2 < currentCount) {
    return `Synken fant bare ${nextCount} illustrasjoner, mot ${currentCount} i dag. Under halvparten; ingenting er endret.`
  }
  return null
}
