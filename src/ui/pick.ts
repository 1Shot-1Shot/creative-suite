import { importFiles } from '../lib/assets.ts'
import type { Asset } from '../lib/types.ts'

export const VISUAL = 'image/*,video/*'
export const ANY = 'image/*,video/*,audio/*,.mkv'

/** Opens the device's gallery or file chooser. Must be called straight from a tap. */
export function pickFiles(accept: string, multiple = true): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    Object.assign(input, { type: 'file', accept, multiple, hidden: true })
    const finish = () => { resolve([...(input.files ?? [])]); input.remove() }
    input.addEventListener('change', finish)
    input.addEventListener('cancel', finish)
    document.body.append(input) // iPhones ignore a chooser that is not in the page
    input.click()
  })
}

export const pickMedia = async (accept: string, multiple = true): Promise<Asset[]> => importFiles(await pickFiles(accept, multiple))
