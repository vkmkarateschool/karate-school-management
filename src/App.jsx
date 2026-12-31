import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { KeyRound } from 'lucide-react'
import PasswordChangeForm from './components/PasswordChangeForm'
import Login from './components/Login'
import AdminDashboard from './components/AdminDashboard'
import MasterDashboard from './components/MasterDashboard'
import StudentDashboard from './components/StudentDashboard'

export function getSession() { return JSON.parse(localStorage.getItem('karate_session') || 'null') }

function Layout({ children, role }) {
  const navigate = useNavigate()
  const [passwordDialog, setPasswordDialog] = useState(false)
  const logout = () => { localStorage.removeItem('karate_session'); navigate('/login') }
  useEffect(() => {
    const requirePasswordChange = () => navigate('/login')
    const requireLogin = () => navigate('/login', {replace:true})
    window.addEventListener('karate:password-change-required', requirePasswordChange)
    window.addEventListener('karate:session-invalid', requireLogin)
    return () => {
      window.removeEventListener('karate:password-change-required', requirePasswordChange)
      window.removeEventListener('karate:session-invalid', requireLogin)
    }
  }, [navigate])
  return <div className="min-h-screen">
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slateink text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-lg bg-crimson"><img src={`${import.meta.env.BASE_URL}karate.avif`} alt="" className="h-8 w-8 object-contain"/></div><div><p className="max-w-[11rem] text-xs font-bold leading-tight sm:max-w-none sm:text-sm">வா. கா. மு. கராத்தே பயிற்சி பள்ளி.</p><p className="text-xs text-slate-400">Management Portal</p></div></div>
        <div className="flex items-center gap-2"><span className="hidden rounded-full bg-slate-800 px-3 py-1 text-xs sm:block">{role}</span><button onClick={() => setPasswordDialog(true)} aria-label="Change Password" className="flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800"><KeyRound size={16}/><span className="hidden sm:inline">Change Password</span></button><button onClick={logout} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800">Logout</button></div>
      </div>
    </header>{children}
    <footer className="px-4 py-4 text-center text-xs text-slate-500">Designed by Anandharaj Chandiran</footer>
    {passwordDialog && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"><section className="card w-full max-w-md p-6"><button type="button" onClick={() => setPasswordDialog(false)} className="mb-4 ml-auto block text-sm text-slate-500 hover:text-crimson">Close</button><PasswordChangeForm onComplete={() => setPasswordDialog(false)}/></section></div>}
  </div>
}

function Protected({ children, allowed }) {
  const session = getSession()
  if (!session) return <Navigate to="/login" replace />
  if (session.selectionRequired) return <Navigate to="/login" replace />
  if (session.must_change_password && session.role !== 'Admin') return <Navigate to="/login" replace />
  if (!allowed.includes(session.role)) return <Navigate to={`/${session.role.toLowerCase()}-dashboard`} replace />
  return <Layout role={session.role}>{children}</Layout>
}

export default function App() {
  const [, force] = useState(0)
  useEffect(() => { force(v => v + 1) }, [])
  return <Routes>
    <Route path="/login" element={<Login/>}/>
    <Route path="/admin-dashboard" element={<Protected allowed={['Admin']}><AdminDashboard/></Protected>}/>
    <Route path="/master-dashboard/*" element={<Protected allowed={['Master']}><MasterDashboard/></Protected>}/>
    <Route path="/student-dashboard/*" element={<Protected allowed={['Student']}><StudentDashboard/></Protected>}/>
    <Route path="*" element={<Navigate to="/login" replace/>}/>
  </Routes>
}
