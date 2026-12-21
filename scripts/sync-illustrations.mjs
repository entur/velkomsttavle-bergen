import { readFile, writeFile, mkdir, rm, rename } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pickVariants, applySizeCap, catalogShrinkError } from './illustrations-pick.mjs'

const REPO = 'entur/design-system'
const BRANCH = 'main'
// Kiosken (Tizen/Chromium 85) bør ikke tegne SVG-er på 1-3 MB, og repoet og
// hostingen skal ikke bære 78 MB i en ukentlig synk.
const MAX_FILE_BYTES = 500_000
const BASE = 'apps/documentation/src/downloads/illustrations/'

const token =
  process.env.ILLUSTRATION_SYNC_TOKEN ||
  process.env.FLOORPLAN_SYNC_TOKEN ||
  process.env.GITHUB_TOKEN
if (!token) {
  console.error('Mangler token: sett FLOORPLAN_SYNC_TOKEN (eller GITHUB_TOKEN).')
  process.exit(1)
}

const headers = (accept) => ({
  Authorization: `Bearer ${token}`,
  Accept: accept,
  'User-Agent': 'velkomsttavle-bergen-sync',
})

async function api(path) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    headers: headers('application/vnd.github+json'),
  })
  if (!res.ok) throw new Error(`GitHub API ${res.status} ${res.statusText} for ${path}`)
  return await res.json()
}

async function fetchRaw(path) {
  const res = await fetch(
    `https://api.github.com/repos/${REPO}/contents/${path
      .split('/')
      .map(encodeURIComponent)
      .join('/')}?ref=${BRANCH}`,
    { headers: headers('application/vnd.github.raw+json') }
  )
  if (!res.ok) throw new Error(`GitHub API ${res.status} ${res.statusText} for ${path}`)
  return await res.text()
}

// Norske bokstaver translittereres, resten som ikke er a-z/0-9 blir til én bindestrek.
export function slug(text) {
  return text
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const svgDir = resolve(root, 'public/linje/illustrasjoner')
const catalogFile = resolve(root, 'src/illustrations/catalog.json')

// Dagens katalog leses før noe annet, så vakten under har noe å måle mot.
// Mangler fila, er det første synk.
let currentCount = 0
try {
  currentCount = JSON.parse(await readFile(catalogFile, 'utf8')).length
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

const tree = await api(`git/trees/${BRANCH}?recursive=1`)
if (tree.truncated) throw new Error('Git-treet er avkortet; kan ikke synke trygt.')

// Hver mappe som heter SVG er én illustrasjon; navnet er mappen over.
const groups = new Map()
const sizes = new Map()
for (const e of tree.tree) {
  if (e.type !== 'blob' || !e.path.startsWith(BASE)) continue
  const parts = e.path.slice(BASE.length).split('/')
  const svgIdx = parts.lastIndexOf('SVG')
  if (svgIdx < 2 || svgIdx !== parts.length - 2) continue
  const dir = parts.slice(0, svgIdx).join('/')
  if (!groups.has(dir)) groups.set(dir, [])
  groups.get(dir).push(parts[parts.length - 1])
  sizes.set(e.path, e.size)
}

const found = []
const skipped = []
for (const [dir, files] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
  const parts = dir.split('/')
  let picked = pickVariants(files)
  if (picked) {
    const sz = Object.fromEntries(
      files.map((f) => [f, sizes.get(`${BASE}${dir}/SVG/${f}`)])
    )
    const capped = applySizeCap(picked, sz, MAX_FILE_BYTES)
    if (!capped) {
      const mb = (sz[picked.light] / 1e6).toFixed(1).replace('.', ',')
      console.log(`Hopper over ${parts.join('/')} (${mb} MB)`)
      skipped.push(dir)
      continue
    }
    picked = capped
  }
  if (!picked) {
    skipped.push(dir)
    continue
  }
  found.push({ category: parts[0], name: parts[parts.length - 1], dir, ...picked })
}
found.sort(
  (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name) || a.dir.localeCompare(b.dir)
)

const used = new Map()
const catalog = []
const downloads = []
for (const item of found) {
  const base = slug(`${item.category}-${item.name}`)
  const n = (used.get(base) || 0) + 1
  used.set(base, n)
  const id = n === 1 ? base : `${base}-${n}`
  const light = `${id}.svg`
  const dark = item.dark === item.light ? light : `${id}-kontrast.svg`
  catalog.push({ id, category: item.category, name: item.name, light, dark })
  downloads.push([`${BASE}${item.dir}/SVG/${item.light}`, light])
  if (dark !== light) downloads.push([`${BASE}${item.dir}/SVG/${item.dark}`, dark])
}

const shrink = catalogShrinkError(catalog.length, currentCount)
if (shrink) {
  console.error(shrink)
  process.exit(1)
}

// Last ned til en egen mappe først og bytt ut den gamle til slutt. Feiler en
// nedlasting halvveis, står den gamle mappen urørt.
const nextDir = `${svgDir}.ny`
await rm(nextDir, { recursive: true, force: true })
await mkdir(nextDir, { recursive: true })
try {
  for (let i = 0; i < downloads.length; i += 8) {
    await Promise.all(
      downloads.slice(i, i + 8).map(async ([src, out]) => {
        await writeFile(resolve(nextDir, out), await fetchRaw(src))
      })
    )
  }
} catch (error) {
  await rm(nextDir, { recursive: true, force: true })
  throw error
}

// Den gamle mappen erstattes helt, så illustrasjoner som er fjernet i kilden
// også forsvinner.
await rm(svgDir, { recursive: true, force: true })
await rename(nextDir, svgDir)

await mkdir(dirname(catalogFile), { recursive: true })
await writeFile(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`)
console.log(`${catalog.length} illustrasjoner synket. Hoppet over: ${skipped.length ? skipped.join(', ') : 'ingen'}.`)
