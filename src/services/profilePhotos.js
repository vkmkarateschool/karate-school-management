import { api } from './api'

const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_CONCURRENT_PHOTO_REQUESTS = 2
const photoQueue = []
const pendingPhotos = new Map()
let activePhotoRequests = 0

export function loadProfilePhoto(entity, profileId, fileId) {
  const key = `${entity}:${profileId}:${fileId}`
  if (pendingPhotos.has(key)) return pendingPhotos.get(key)

  const request = new Promise((resolve, reject) => {
    photoQueue.push({key, entity, profileId, resolve, reject})
    processPhotoQueue()
  })
  pendingPhotos.set(key, request)
  return request
}

function processPhotoQueue() {
  while (activePhotoRequests < MAX_CONCURRENT_PHOTO_REQUESTS && photoQueue.length) {
    const task = photoQueue.shift()
    activePhotoRequests += 1
    api.get('profilePhoto', {entity:task.entity, profile_id:task.profileId})
      .then(data => task.resolve(`data:${data.mime_type};base64,${data.data}`))
      .catch(error => task.reject(error))
      .finally(() => {
        pendingPhotos.delete(task.key)
        activePhotoRequests -= 1
        processPhotoQueue()
      })
  }
}

export async function uploadProfilePhoto(entity, profileId, file, onProgress) {
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG, or WebP image')
  onProgress?.({phase:'preparing', percent:0})

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onprogress = event => {
      if (event.lengthComputable) {
        onProgress?.({phase:'preparing', percent:Math.round(event.loaded / event.total * 100)})
      }
    }
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Could not read the selected photo'))
        return
      }
      resolve(reader.result)
    }
    reader.onerror = () => reject(new Error('Could not read the selected photo'))
    reader.readAsDataURL(file)
  })
  const separator = dataUrl.indexOf(',')
  if (separator < 0) throw new Error('Invalid photo data')

  onProgress?.({phase:'uploading'})
  return api.post('uploadProfilePhoto', {
    entity,
    profile_id:profileId,
    file_name:file.name,
    mime_type:file.type,
    data:dataUrl.slice(separator + 1)
  })
}
