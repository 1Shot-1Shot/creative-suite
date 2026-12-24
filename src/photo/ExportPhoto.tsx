import { useState } from 'react'
import { download, share } from '../lib/assets.ts'
import { doc, set, toast } from '../lib/store.ts'
import { Modal, Row, Slider } from '../ui/controls.tsx'
import { tr } from '../ui/i18n.ts'
import { flatten } from './render.ts'

const FORMATS = { png: 'PNG (lossless, keeps transparency)', jpeg: 'JPG (small, white background)', webp: 'WebP (smallest, keeps transparency)' }

export function ExportPhoto() {
  const [format, setFormat] = useState<keyof typeof FORMATS>('png')
  const [quality, setQuality] = useState(90)
  const close = () => set({ exporting: false })
  const { photo } = doc()
  const save = () =>
    flatten(photo, format === 'jpeg' ? '#fff' : undefined).toBlob(async (b) => {
      // Browsers silently fall back to PNG when they cannot write the requested type
      if (b?.type !== `image/${format}`) return toast(`This browser cannot save ${format.toUpperCase()} at this size`)
      const name = `composition.${format === 'jpeg' ? 'jpg' : format}`
      if (!(await share(b, name))) download(b, name)
      close()
    }, `image/${format}`, quality / 100)
  return (
    <Modal title="Export image" onClose={close}>
      <Row label="Format">
        <select className="field flex-1" value={format} onChange={(e) => setFormat(e.target.value as keyof typeof FORMATS)}>
          {Object.entries(FORMATS).map(([v, n]) => <option key={v} value={v}>{tr(n)}</option>)}
        </select>
      </Row>
      {format !== 'png' && <Slider label="Quality" min={1} max={100} reset={90} value={quality} onChange={setQuality} />}
      <p className="text-dim">{photo.w} × {photo.h} px</p>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="btn" onClick={close}>{tr('Cancel')}</button>
        <button type="button" className="btn btn-primary" onClick={save}>{tr('Export image')}</button>
      </div>
    </Modal>
  )
}
