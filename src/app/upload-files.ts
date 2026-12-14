import { readUpload } from '@/services/uploads'
import { addImage, select } from './design-store'
import { showToast, useUi } from './ui-store'

/** Adds each file as an image on the selected part (or at a dropped spot), and reports the ones that can't be used. */
export async function uploadFiles(files: Iterable<File>, at?: { part: string; x: number; y: number }) {
  for (const file of files) {
    try {
      const asset = await readUpload(file)
      if (at) select(at.part)
      addImage(asset, at && { x: at.x, y: at.y })
      useUi.setState({ tool: 'uploads' })
    } catch (error) {
      showToast((error as Error).message)
    }
  }
}
