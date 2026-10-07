export async function uploadImage(file: File): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim()
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim()
  if (!cloudName || !uploadPreset) {
    throw new Error('Avatar uploads are not configured. Set the Cloudinary environment variables.')
  }
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.')
  if (file.size > 2 * 1024 * 1024) throw new Error('Image must be 2 MB or smaller.')

  const body = new FormData()
  body.append('file', file)
  body.append('upload_preset', uploadPreset)
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    body,
  })
  if (!response.ok) throw new Error('Could not upload the avatar. Try again.')
  const payload: unknown = await response.json()
  if (!payload || typeof payload !== 'object' || !('secure_url' in payload) || typeof payload.secure_url !== 'string') {
    throw new Error('The image service returned an invalid response.')
  }
  const uploadedURL = payload.secure_url
  if (!uploadedURL.startsWith('https://res.cloudinary.com/')) throw new Error('The image service returned an invalid URL.')
  return uploadedURL.replace('/upload/', '/upload/w_150,h_150,c_thumb,g_face,f_auto,q_auto/')
}
