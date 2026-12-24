import { create } from 'zustand'
import { importFiles } from '../lib/assets.ts'
import { useProjects } from '../lib/persist.ts'
import { doc, get, toast } from '../lib/store.ts'
import { addAudio } from './actions.ts'
import { pause, play } from './player.ts'

/** When the voice recording began, or null. */
export const useRecording = create<{ since: number | null }>(() => ({ since: null }))
let recorder: MediaRecorder | null = null
let asking = false

export const stopRecording = () => { if (recorder?.state === 'recording') recorder.stop() }

/** Records the microphone while the video plays, and puts the result where the playhead was. */
export async function toggleRecording() {
  if (recorder) return stopRecording()
  if (asking) return
  if (!navigator.mediaDevices?.getUserMedia || !('MediaRecorder' in window)) return toast('This browser cannot record sound')
  asking = true
  const project = useProjects.getState().open
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const r = (recorder = new MediaRecorder(stream))
    const parts: Blob[] = []
    const start = get().time
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      recorder = null
      useRecording.setState({ since: null })
      pause()
      if (!parts.length || get().home || useProjects.getState().open !== project) return
      const type = r.mimeType.split(';')[0].replace('video/', 'audio/')
      const added = await importFiles([new File(parts, `Voice.${type.endsWith('mp4') ? 'm4a' : 'webm'}`, { type })])
      const before = doc().seq
      addAudio(added, 'Voice recording', start)
      if (added.length && doc().seq === before) toast('There is no free sound track here. The recording is waiting under Media.')
    }
    r.start()
    useRecording.setState({ since: Date.now() })
    if (doc().seq.clips.length) play()
  } catch (e) {
    recorder = null
    toast((e as Error).name === 'NotAllowedError' ? 'Allow the microphone for this site to record your voice' : 'No microphone was found')
  } finally {
    asking = false
  }
}
