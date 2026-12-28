export default function TemporaryCredentials({credentials, onClose}) {
  if (!credentials) return null
  return <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="temporary-credentials-title">
    <section className="card w-full max-w-md p-6">
      <h2 id="temporary-credentials-title" className="text-lg font-bold">One-time login details</h2>
      <p className="mt-2 text-sm text-slate-600">Share these privately. The user must change this temporary password after signing in. It will not be shown again.</p>
      <dl className="mt-5 space-y-3 rounded-lg bg-slate-50 p-4 text-sm">
        <div><dt className="text-slate-500">Login ID</dt><dd className="font-semibold">{credentials.username}</dd></div>
        <div><dt className="text-slate-500">Temporary password</dt><dd className="break-all font-mono font-semibold">{credentials.temporary_password}</dd></div>
      </dl>
      {typeof credentials.temporary_password === 'string' && credentials.temporary_password.length !== 8 && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">The Apps Script deployment appears out of date. Deploy the latest Code.gs as a new web app version, then reset this password again to generate an 8-character password.</p>}
      {credentials.linked_profile_count > 1 && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">This mobile login is shared by {credentials.linked_profile_count} profiles. Changing its password affects all of them.</p>}
      <button type="button" onClick={onClose} className="btn-primary mt-5 w-full">Close</button>
    </section>
  </div>
}
