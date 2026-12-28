export default function ProfilePhotoUploadStatus({status}) {
  if (!status) return null
  const preparing = status.phase === 'preparing'

  return <section className="card mb-6 p-4" role="status" aria-live="polite">
    <div className="mb-2 flex justify-between gap-3 text-sm font-medium">
      <span>{preparing ? 'Preparing profile photo' : 'Uploading profile photo'}</span>
      {preparing && <span>{status.percent}%</span>}
    </div>
    <div
      className="h-2 overflow-hidden rounded-full bg-slate-200"
      role="progressbar"
      aria-label={preparing ? 'Preparing profile photo' : 'Uploading profile photo'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={preparing ? status.percent : undefined}
      aria-valuetext={preparing ? `${status.percent}% prepared` : 'Upload in progress'}
    >
      {preparing
        ? <div className="h-full rounded-full bg-crimson transition-[width]" style={{width:`${status.percent}%`}}/>
        : <div className="profile-upload-indicator h-full w-1/3 rounded-full bg-crimson"/>}
    </div>
  </section>
}
