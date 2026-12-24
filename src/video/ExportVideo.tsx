import { Share } from 'lucide-react'
import { useRef, useState } from 'react'
import { download, share } from '../lib/assets.ts'
import { doc, set, toast } from '../lib/store.ts'
import { Modal, Row } from '../ui/controls.tsx'
import { isTouch } from '../ui/device.ts'
import { textDir, tr } from '../ui/i18n.ts'
import type { ExportOptions } from './export.ts'
import { pause } from './player.ts'

export function ExportVideo() {
  const [res, setRes] = useState<ExportOptions['res']>(1080)
  const [fps, setFps] = useState<ExportOptions['fps']>(30)
  const [encoder, setEncoder] = useState<ExportOptions['encoder']>('auto')
  const [progress, setProgress] = useState<{ ratio: number; stage: string } | null>(null)
  const began = useRef(0)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Blob | null>(null)
  const abort = useRef<AbortController>(null)
  const { seq } = doc()
  const close = () => { abort.current?.abort(); set({ exporting: false }) }

  const start = async () => {
    pause()
    setError('')
    setDone(null)
    began.current = Date.now()
    // Keeps a phone's screen on: locking it would freeze the export
    const awake = await navigator.wakeLock?.request('screen').catch(() => null)
    const ctl = (abort.current = new AbortController())
    try {
      const { exportVideo } = await import('./export.ts')
      const blob = await exportVideo(seq, { res, fps, encoder, signal: ctl.signal, onProgress: (ratio, stage) => setProgress({ ratio, stage }) })
      download(blob, 'sequence.mp4')
      setDone(blob)
    } catch (e) {
      if (!ctl.signal.aborted) setError((e as Error).message)
    } finally {
      setProgress(null)
      awake?.release()
    }
  }
  const busy = !!progress
  // The first few percent are start-up, too early for a fair guess
  const left = progress && progress.ratio > 0.05 && progress.ratio < 0.92 ? Math.ceil((((Date.now() - began.current) / 1000) * (1 - progress.ratio)) / progress.ratio) : null
  return (
    <Modal title="Export video" onClose={close}>
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3 disabled:opacity-50">
        <Row label="Resolution">
          <select className="field flex-1" value={res} onChange={(e) => setRes(+e.target.value as 720)}><option value={1080}>1080p</option><option value={720}>720p</option></select>
        </Row>
        <Row label="Frame rate">
          <select className="field flex-1" value={fps} onChange={(e) => setFps(+e.target.value as 30)}><option value={30}>30 fps</option><option value={60}>60 fps</option></select>
        </Row>
        <Row label="Encoder">
          <select className="field flex-1" value={encoder} onChange={(e) => setEncoder(e.target.value as 'auto')}>
            <option value="auto">{tr('Automatic (fastest available)')}</option>
            <option value="x264">{tr('FFmpeg x264 (slower, works everywhere)')}</option>
          </select>
        </Row>
      </fieldset>
      <p dir={textDir} className="text-dim">{tr('Rendered on this device; nothing is uploaded. Keep this page open until it finishes. The first export downloads the encoder (about 12 MB).')}</p>
      {progress && (
        <div>
          <progress className="h-2 w-full accent-(--accent)" value={progress.ratio} aria-label="Export progress" />
          <p className="flex justify-between text-dim tabular-nums"><span>{tr(progress.stage)}</span><span dir={textDir}>{Math.round(progress.ratio * 100)}%{left !== null && ` · ${tr('about')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} ${tr('left')}`}</span></p>
        </div>
      )}
      {error && <p role="alert" className="text-red-400 select-text">{error}</p>}
      {done && <p role="status" dir={textDir} className="text-emerald-400">{tr('The video is ready and was saved to your downloads.')} ({(done.size / 1e6).toFixed(1)} MB)</p>}
      {done && isTouch && 'share' in navigator && (
        <button type="button" className="btn btn-primary mt-2 h-12 w-full" onClick={async () => { if (!(await share(done, 'video.mp4'))) toast('Sharing is not available in this browser. The video is in your downloads.') }}><Share size={18} />{tr('Save to gallery or share')}</button>
      )}
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="btn" onClick={close}>{tr(busy ? 'Cancel export' : 'Close')}</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={start}>{tr('Export video')}</button>
      </div>
    </Modal>
  )
}
