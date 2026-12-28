import { useEffect, useState } from 'react'
import { UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { loadProfilePhoto } from '../services/profilePhotos'

export default function ProfilePhoto({entity, profileId, fileId, alt, className = ''}) {
  const [source, setSource] = useState('')

  useEffect(() => {
    let active = true
    setSource('')
    if (fileId) {
      loadProfilePhoto(entity, profileId, fileId)
        .then(photo => {
          if (active) setSource(photo)
        })
        .catch(error => {
          if (active) toast.error(error.message, {id:'profile-photo-load-error'})
        })
    }
    return () => { active = false }
  }, [entity, profileId, fileId])

  return <div className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-slate-400 ${className}`}>
    {source ? <img src={source} alt={alt} className="h-full w-full object-cover"/> : <UserRound aria-hidden="true" size={24}/>}
  </div>
}
