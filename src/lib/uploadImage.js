import { supabase } from './supabase'

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

// Opens the file picker, uploads the chosen image to the public post-media
// bucket under the user's own folder, and resolves to its public URL (or null
// if the person cancelled or the upload was rejected — an alert says why).
export function pickAndUploadImage(userId, prefix = 'img') {
  return new Promise(resolve => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.oncancel = () => resolve(null)
    input.onchange = async () => {
      const file = input.files[0]
      if (!file) return resolve(null)
      if (file.size > MAX_IMAGE_BYTES) {
        alert('Image must be under 5 MB.')
        return resolve(null)
      }
      const path = `${userId}/${prefix}-${Date.now()}-${file.name.replace(/\s+/g, '_')}`
      const { error } = await supabase.storage.from('post-media').upload(path, file)
      if (error) {
        alert('Upload failed: ' + error.message)
        return resolve(null)
      }
      resolve(supabase.storage.from('post-media').getPublicUrl(path).data.publicUrl)
    }
    input.click()
  })
}
