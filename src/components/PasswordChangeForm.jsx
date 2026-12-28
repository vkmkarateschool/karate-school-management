import { useState } from 'react'
import { House } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'
import PasswordInput from './PasswordInput'

export default function PasswordChangeForm({required = false, onComplete, onHome}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (newPassword !== confirmation) {
      toast.error('The new passwords do not match')
      return
    }
    setLoading(true)
    try {
      await api.post('changePassword', {
        current_password:currentPassword,
        new_password:newPassword
      })
      const session = JSON.parse(localStorage.getItem('karate_session') || 'null')
      if (session) {
        session.must_change_password = false
        localStorage.setItem('karate_session', JSON.stringify(session))
      }
      toast.success('Password updated')
      onComplete()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  return <form onSubmit={submit} className="space-y-4">
    <div>
      <h2 className="text-lg font-bold">{required ? 'Set a new password' : 'Change password'}</h2>
      {required && <p className="mt-1 text-sm text-slate-500">Change your temporary password before continuing.</p>}
    </div>
    <PasswordInput id="current-password" label="Current or temporary password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)}/>
    <div><PasswordInput id="new-password" label="New password" autoComplete="new-password" minLength={8} value={newPassword} onChange={event => setNewPassword(event.target.value)}/><span className="mt-1 block text-xs font-normal text-slate-500">Use at least 8 characters.</span></div>
    <PasswordInput id="confirm-password" label="Confirm new password" autoComplete="new-password" minLength={8} value={confirmation} onChange={event => setConfirmation(event.target.value)}/>
    <button disabled={loading} className="btn-primary w-full">{loading ? 'Updating...' : 'Update password'}</button>
    {required && onHome && <button type="button" disabled={loading} onClick={onHome} className="btn-secondary flex w-full items-center justify-center gap-2"><House size={16}/>Home</button>}
  </form>
}
