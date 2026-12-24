// Projects live in this browser's IndexedDB, one database each. The open one is saved automatically.
import { create } from 'zustand'
import { createRaster, getRaster } from '../photo/rasters.ts'
import { forgetAll, getMedia, restoreAsset } from './assets.ts'
import { doc, emptyHistory, get, set, toast, useStore } from './store.ts'
import { tr } from '../ui/i18n.ts'
import type { Asset, Doc, Mode } from './types.ts'

type Saved = { doc: Doc; assets: Asset[]; mode: Mode }
/** `id` is the name of the project's database. The very first one is plain `creative-suite`. */
export type Project = { id: string; name: string; at: number; cover: string; mode: Mode }
const STORE = 'kv'
const PREFIX = 'creative-suite'
const LIST = 'projects'
const DELAY = 800

export const useProjects = create<{ list: Project[]; open: string | null }>(() => ({ list: [], open: null }))

let db: IDBDatabase | null = null
let owner = false // another tab may already be saving here
let ready = false // off until the stored project is safely loaded, so it can never be overwritten by an empty one
let stored = new Set<string>()
let last: { doc: Doc; assets: Asset[] } | null = null
let timer = 0
let running = false
let pointerDown = false

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error) })

function openDb(id: string) {
  const r = indexedDB.open(id, 1)
  r.onupgradeneeded = () => r.result.createObjectStore(STORE)
  return done(r)
}

// ---------- the list on the home screen ----------
function setList(list: Project[]) {
  list = list.toSorted((a, b) => b.at - a.at)
  useProjects.setState({ list })
  try {
    localStorage.setItem(LIST, JSON.stringify(list))
  } catch { /* full: names and covers are lost on reload, but the projects are found again */ }
}
const describe = (id: string, { doc, assets, mode }: Saved, at: number): Project => {
  const used = new Set(doc.seq.clips.map((c) => c.assetId))
  const cover = (mode === 'video' && assets.find((a) => used.has(a.id) && a.thumb)) || assets.find((a) => a.thumb)
  const name = useProjects.getState().list.find((p) => p.id === id)?.name ?? ''
  return { id, name, at, cover: cover?.thumb ?? '', mode }
}
const listProject = (p: Project) => setList([p, ...useProjects.getState().list.filter((x) => x.id !== p.id)])
export const renameProject = (id: string, name: string) =>
  setList(useProjects.getState().list.map((p) => (p.id === id ? { ...p, name } : p)))

async function loadList() {
  let list: Project[] = []
  try { list = JSON.parse(localStorage.getItem(LIST) ?? '[]') } catch { /* rebuilt below */ }
  // The databases are the truth: this also finds the project saved before there was a list
  const ids = indexedDB.databases ? (await indexedDB.databases()).flatMap((d) => (d.name?.startsWith(PREFIX) ? [d.name] : [])) : null
  if (ids) list = list.filter((p) => ids.includes(p.id))
  useProjects.setState({ list })
  for (const id of ids ?? [PREFIX]) {
    if (list.some((p) => p.id === id)) continue
    const d = await openDb(id)
    const project = await done<Saved | undefined>(d.transaction(STORE).objectStore(STORE).get('project'))
    d.close()
    if (project) list.push(describe(id, project, Date.now()))
    else indexedDB.deleteDatabase(id) // started but never saved
  }
  setList(list)
}

// ---------- saving ----------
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
  if (!ready) return
  if (!hasUnsaved()) return set({ saved: 'saved' })
  running = true
  const now = { doc: doc(), assets: get().assets }
  const id = useProjects.getState().open!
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
    const project: Saved = { ...now, mode: get().mode }
    s.put(project, 'project')
    await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onabort = () => fail(tx.error) })
    stored = new Set(blobs.keys())
    last = now
    listProject(describe(id, project, Date.now()))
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

async function load(): Promise<void> {
  const s = db!.transaction(STORE).objectStore(STORE)
  const [project, keys] = await Promise.all([done<Saved | undefined>(s.get('project')), done(s.getAllKeys())])
  if (!project) throw new Error('some of its files are missing')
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
  stored = new Set(keys.map(String).filter((k) => k !== 'project'))
  set({ assets, mode: project.mode, history: [{ label: 'Restored project', doc: project.doc }], idx: 0 })
  last = { doc: project.doc, assets }
}

// ---------- moving between projects ----------
/** Waits for the open project to be on disk. Resolves to false if the user would rather stay than lose changes. */
async function settle(): Promise<boolean> {
  clearTimeout(timer)
  pointerDown = false
  while (running) await new Promise((r) => setTimeout(r, 30))
  if (ready && hasUnsaved()) await save()
  return !hasUnsaved() || confirm(tr('The open project is not saved. Leave it and lose the changes?'))
}
function unload() {
  clearTimeout(timer)
  ready = false
  db?.close()
  db = null
  last = null
  stored = new Set()
  forgetAll()
  useProjects.setState({ open: null })
  set({ assets: [], history: emptyHistory(), idx: 0, layerId: null, clipId: null, time: 0, playing: false, saved: 'off' })
}

/** Puts the open project away and starts an empty one. Resolves to false if the user chose to stay. */
export async function createProject(): Promise<boolean> {
  if (!(await settle())) return false
  unload()
  if (!owner) return true
  const id = `${PREFIX}-${crypto.randomUUID()}`
  try {
    db = await openDb(id)
    last = { doc: doc(), assets: get().assets } // an untouched project has nothing to save
    ready = true
    useProjects.setState({ open: id })
    set({ saved: 'saved' })
    navigator.storage?.persist?.().catch(() => {}) // asks the browser not to clear projects when the disk fills up
  } catch (e) {
    toast(`The project could not be saved: ${(e as Error)?.message}`)
  }
  return true
}

export async function openProject(id: string): Promise<boolean> {
  if (useProjects.getState().open === id) return true
  if (!(await settle())) return false
  unload()
  set({ busy: 1 })
  try {
    db = await openDb(id)
    await load()
    ready = true
    useProjects.setState({ open: id })
    set({ saved: 'saved' })
    return true
  } catch (e) {
    unload()
    toast(`The saved project could not be opened: ${(e as Error)?.message}. It was left untouched.`)
    return false
  } finally {
    set({ busy: 0 })
  }
}

export async function deleteProject(id: string) {
  if (useProjects.getState().open === id) {
    while (running) await new Promise((r) => setTimeout(r, 30))
    unload()
  }
  try {
    await done(indexedDB.deleteDatabase(id))
    setList(useProjects.getState().list.filter((p) => p.id !== id))
  } catch (e) {
    toast(`Could not delete: ${(e as Error)?.message}`)
  }
}

/** Resolves to false when another tab already has the projects open. */
const claimTab = () =>
  new Promise<boolean>((resolve) => {
    // Waits briefly because a reloading page may still be letting go of the lock; then holds it until the tab closes
    navigator.locks
      .request('creative-suite-project', { signal: AbortSignal.timeout(1500) }, () => { resolve(true); return new Promise(() => {}) })
      .catch(() => resolve(false))
  })

export async function startPersistence() {
  try {
    if (!(await claimTab())) return toast('Creative Suite is open in another tab. Work in this tab will not be saved.')
    owner = true
    await loadList()
  } catch (e) {
    toast(`The saved projects could not be read: ${(e as Error)?.message}`)
  }
  addEventListener('pointerdown', () => { pointerDown = true }, true)
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { pointerDown = false }, true)
  useStore.subscribe((s, p) => {
    if (s.history !== p.history || s.idx !== p.idx || s.assets !== p.assets) schedule()
  })
}
