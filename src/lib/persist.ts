// Autosaves the open project (document, media files, painted pixels) to this browser's IndexedDB.
import { createRaster, getRaster } from '../photo/rasters.ts'
import { forgetAll, getMedia, restoreAsset } from './assets.ts'
import { doc, emptyHistory, get, set, toast, useStore } from './store.ts'
import { tr } from '../ui/i18n.ts'
import type { Asset, Doc, Mode } from './types.ts'

type Saved = { doc: Doc; assets: Asset[]; mode: Mode }
const STORE = 'kv'
const DELAY = 800

let db: IDBDatabase | null = null
let ready = false // off until the stored project is safely loaded, so it can never be overwritten by an empty one
let stored = new Set<string>()
let last: { doc: Doc; assets: Asset[] } | null = null
let timer = 0
let running = false
let pointerDown = false

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error) })

export const hasUnsaved = () => {
  const { assets, history } = get()
  return ready ? running || last?.doc !== doc() || last.assets !== assets : assets.length > 0 || history.length > 1
}

function schedule() {
  if (!ready) return
  clearTimeout(timer)
  if (hasUnsaved()) set({ saved: 'saving' })
  timer = window.setTimeout(save, DELAY)
}

async function save() {
  // A stroke paints into its raster until release, so saving earlier would keep half of it
  if (running || pointerDown) return schedule()
  if (!hasUnsaved()) return set({ saved: 'saved' })
  running = true
  const now = { doc: doc(), assets: get().assets }
  try {
    const blobs = new Map<string, () => Promise<Blob>>()
    for (const a of now.assets) blobs.set(`file:${a.id}`, async () => getMedia(a.id).file!)
    for (const l of now.doc.photo.layers)
      if (l.type === 'image')
        blobs.set(`raster:${l.raster}`, () => new Promise((ok, fail) =>
          getRaster(l.raster)!.toBlob((b) => (b ? ok(b) : fail(new Error('a layer is too large to save'))))))
    const fresh = await Promise.all([...blobs].filter(([k]) => !stored.has(k)).map(async ([k, make]) => [k, await make()] as const))
    const tx = db!.transaction(STORE, 'readwrite')
    const s = tx.objectStore(STORE)
    for (const [k, b] of fresh) s.put(b, k)
    for (const k of stored) if (!blobs.has(k)) s.delete(k)
    s.put({ ...now, mode: get().mode } satisfies Saved, 'project')
    await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onabort = () => fail(tx.error) })
    stored = new Set(blobs.keys())
    last = now
    set({ saved: 'saved' })
  } catch (e) {
    set({ saved: 'off' })
    const full = (e as Error)?.name === 'QuotaExceededError'
    toast(`The project could not be saved: ${full ? 'browser storage is full' : (e as Error)?.message}`)
    return
  } finally {
    running = false
  }
  if (hasUnsaved()) schedule()
}

async function load() {
  const s = db!.transaction(STORE).objectStore(STORE)
  const [project, keys] = await Promise.all([done<Saved | undefined>(s.get('project')), done(s.getAllKeys())])
  stored = new Set(keys.map(String).filter((k) => k !== 'project'))
  if (!project) {
    last = { doc: doc(), assets: get().assets } // an untouched project has nothing to save
    return
  }
  const read = async (k: string) => {
    const b = await done<Blob | undefined>(db!.transaction(STORE).objectStore(STORE).get(k))
    if (!b) throw new Error('some of its files are missing')
    return b
  }
  const assets: Asset[] = []
  for (const a of project.assets) assets.push(await restoreAsset(a, (await read(`file:${a.id}`)) as File))
  const ids = new Set(project.doc.photo.layers.flatMap((l) => (l.type === 'image' ? [l.raster] : [])))
  for (const id of ids) {
    const bmp = await createImageBitmap(await read(`raster:${id}`))
    createRaster(bmp.width, bmp.height, bmp, id)
    bmp.close()
  }
  set({ assets, mode: project.mode, history: [{ label: 'Restored project', doc: project.doc }], idx: 0 })
  last = { doc: project.doc, assets }
}

/** Resolves to false when another tab already has the project open. */
const claimTab = () =>
  new Promise<boolean>((resolve) => {
    // Waits briefly because a reloading page may still be letting go of the lock; then holds it until the tab closes
    navigator.locks
      .request('creative-suite-project', { signal: AbortSignal.timeout(1500) }, () => { resolve(true); return new Promise(() => {}) })
      .catch(() => resolve(false))
  })

export async function startPersistence() {
  try {
    if (!(await claimTab())) return toast('This project is open in another tab. Work in this tab will not be saved.')
    const open = indexedDB.open('creative-suite', 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    db = await done(open)
    await load()
    ready = true
    set({ saved: 'saved' })
  } catch (e) {
    toast(`The saved project could not be opened: ${(e as Error)?.message}. It was left untouched, and new work will not be saved.`)
  }
  addEventListener('pointerdown', () => { pointerDown = true }, true)
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { pointerDown = false }, true)
  useStore.subscribe((s, p) => {
    if (s.history !== p.history || s.idx !== p.idx || s.assets !== p.assets) schedule()
  })
}

export function newProject() {
  if (!confirm(tr('Start a new project? The current one, including its media, will be deleted from this browser. This cannot be undone.'))) return
  forgetAll()
  if (db) ready = true
  set({ assets: [], history: emptyHistory(), idx: 0, layerId: null, clipId: null, time: 0, playing: false, home: true })
}
