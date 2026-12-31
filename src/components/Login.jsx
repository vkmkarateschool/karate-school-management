import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'
import { getSession } from '../App'
import PasswordChangeForm from './PasswordChangeForm'
import PasswordInput from './PasswordInput'

export default function Login() {
  const [role,setRole] = useState('')
  const [username,setUsername] = useState('')
  const [password,setPassword] = useState('')
  const [loading,setLoading] = useState(false)
  const [profileSession,setProfileSession] = useState(null)
  const [mustChangePassword,setMustChangePassword] = useState(false)
  const [forgotMode,setForgotMode] = useState(false)
  const [forgotMobile,setForgotMobile] = useState('')
  const navigate = useNavigate()
  useEffect(() => {
    const session = getSession()
    if (session?.selectionRequired) setProfileSession(session)
    else if (session?.must_change_password && session.role !== 'Admin') setMustChangePassword(true)
    else if (session) navigate(`/${session.role.toLowerCase()}-dashboard`,{replace:true})
  },[navigate])
  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const data = await api.login(username.trim(), password, role)
      const profiles = data.profiles || []
      if (profiles.length > 1) {
        const pendingSession = {...data.user, selectionRequired:true, profiles}
        localStorage.setItem('karate_session', JSON.stringify(pendingSession))
        setProfileSession(pendingSession)
        toast.success('Choose a profile to continue')
        return
      }
      localStorage.setItem('karate_session',JSON.stringify(data.user))
      if (data.user.must_change_password) {
        setMustChangePassword(true)
        return
      }
      toast.success(`Welcome, ${data.user.username}`)
      navigate(`/${data.user.role.toLowerCase()}-dashboard`)
    } catch(err) { toast.error(err.message) }
    finally { setLoading(false) }
  }
  const chooseProfile = async (profile) => {
    setLoading(true)
    try {
      const data = await api.post('selectProfile', {profile_id:profile.profile_id,branch_id:profile.branch_id})
      const session = {...profileSession, reference_id:data.reference_id, selectionRequired:false}
      if (profileSession.role === 'Master') session.branch_id = data.branch_id
      delete session.profiles
      localStorage.setItem('karate_session', JSON.stringify(session))
      setProfileSession(null)
      if (session.must_change_password) {
        setMustChangePassword(true)
        return
      }
      toast.success(`Welcome, ${profile.name}`)
      navigate(`/${session.role.toLowerCase()}-dashboard`)
    } catch(err) { toast.error(err.message) }
    finally { setLoading(false) }
  }
  const useAnotherLogin = () => {
    localStorage.removeItem('karate_session')
    setProfileSession(null)
    setMustChangePassword(false)
    setForgotMode(false)
    setRole('')
    setPassword('')
  }
  const returnHome = () => {
    localStorage.removeItem('karate_session')
    setMustChangePassword(false)
    setProfileSession(null)
    setForgotMode(false)
    setRole('')
    setUsername('')
    setPassword('')
  }
  const requestPasswordReset = async (event) => {
    event.preventDefault()
    setLoading(true)
    try {
      await api.post('requestPasswordReset', {mobile:forgotMobile.trim()})
      toast.success('If the number matches a student account, the assigned Master has received a reset request.')
      setForgotMode(false)
      setForgotMobile('')
    } catch(error) { toast.error(error.message) }
    finally { setLoading(false) }
  }
  const finishPasswordChange = () => {
    setMustChangePassword(false)
    const session = getSession()
    if (session) {
      toast.success(`Welcome, ${session.username}`)
      navigate(`/${session.role.toLowerCase()}-dashboard`)
    }
  }
  return <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top,_#e2e8f0_0,_#f8fafc_55%,_#fff_100%)] px-4">
    <section className="card w-full max-w-md overflow-hidden">
      <div className="bg-slateink px-8 py-7 text-center text-white"><div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full border-2 border-red-500 bg-slate-800"><img src={`${import.meta.env.BASE_URL}karate.avif`} alt="" className="h-11 w-11 rounded-full object-contain"/></div><h1 className="text-2xl font-bold">வா. கா. மு. கராத்தே பயிற்சி பள்ளி.</h1><p className="mt-1 text-sm text-slate-400">Management Portal</p></div>
      {profileSession ? <div className="space-y-4 p-8">
        <div><h2 className="text-lg font-bold">{profileSession.role === 'Master' ? 'Choose a branch' : 'Choose a student profile'}</h2><p className="mt-1 text-sm text-slate-500">Select which profile to open.</p></div>
        <div className="space-y-3">{profileSession.profiles.map(profile => <button key={`${profile.profile_id}:${profile.branch_id||''}`} type="button" disabled={loading} onClick={() => chooseProfile(profile)} className="w-full rounded-xl border border-slate-200 p-4 text-left transition hover:border-crimson hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson disabled:opacity-50"><span className="block font-semibold text-slate-800">{profile.name}</span><span className="mt-1 block text-sm text-slate-500">{profile.description}</span></button>)}</div>
        <button type="button" onClick={useAnotherLogin} className="text-sm font-medium text-crimson hover:underline">Use another login</button>
      </div> : mustChangePassword ? <div className="p-8"><PasswordChangeForm required onComplete={finishPasswordChange} onHome={returnHome}/></div>
      : forgotMode ? <form onSubmit={requestPasswordReset} className="space-y-5 p-8"><div><h2 className="text-lg font-bold">Forgot password?</h2><p className="mt-1 text-sm text-slate-500">Enter the student's mobile number. The assigned Master will see the request in their dashboard.</p></div><label className="label">Student mobile number<input className="input mt-1" type="tel" inputMode="tel" value={forgotMobile} onChange={event=>setForgotMobile(event.target.value)} required placeholder="Enter mobile number"/></label><button disabled={loading} className="btn-primary w-full">{loading?'Sending request...':'Request password reset'}</button><button type="button" onClick={()=>setForgotMode(false)} className="w-full text-sm text-slate-500 hover:text-crimson">Back to sign in</button></form>
      : <form onSubmit={submit} className="space-y-5 p-8"><div><label htmlFor="login-role" className="label">Login as</label><select id="login-role" className="input" value={role} onChange={event=>setRole(event.target.value)} required><option value="">Select a role</option><option value="Master">Master</option><option value="Student">Student</option><option value="Admin">Admin</option></select></div><div><label htmlFor="login-username" className="label">{role === 'Admin' ? 'Admin username' : role ? 'Mobile number' : 'Mobile number or Admin username'}</label><input id="login-username" className="input" value={username} onChange={event=>setUsername(event.target.value)} required placeholder={role === 'Admin' ? 'Enter admin username' : role ? 'Enter mobile number' : 'Select a role first'}/></div><PasswordInput id="login-password" label="Password" autoComplete="current-password" value={password} onChange={event=>setPassword(event.target.value)} placeholder="Enter your password"/><button disabled={loading} className="btn-primary w-full">{loading?<><LoaderCircle className="animate-spin" size={18}/>Signing in...</>: 'Sign In'}</button>{role === 'Student' && <button type="button" onClick={()=>setForgotMode(true)} className="w-full text-sm font-medium text-crimson hover:underline">Forgot password?</button>}</form>}
    </section>
    <p className="mt-5 text-center text-xs text-slate-500">Designed by Anandharaj Chandiran</p>
  </main>
}
