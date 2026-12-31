import { useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { LoaderCircle, MapPin, Award } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'
import ProfilePhoto from './ProfilePhoto'
import { TournamentBrochurePage, TournamentsPage } from './SchoolEvents'
import { BeltBrochurePage, BeltGradingPage } from './BeltGrading'

export default function StudentDashboard() {
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState(null)
  const [branch, setBranch] = useState(null)
  const [master, setMaster] = useState(null)
  const [attendance, setAttendance] = useState([])
  const [attendanceSummary, setAttendanceSummary] = useState([])
  const [fees, setFees] = useState([])

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      const data = await api.get('studentDashboard')
      setProfile(data.profile)
      setBranch(data.branch)
      setMaster(data.master)
      setAttendance(data.attendance || [])
      setAttendanceSummary(data.attendance_summary || [])
      setFees(data.fees || [])
    } catch (error) {
      toast.error(error.message)
    } finally {
      if (showLoading) setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  if (loading) return <div className="grid min-h-[70vh] place-items-center"><LoaderCircle className="animate-spin text-crimson"/></div>
  return <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
    <section className="card mb-6 p-6">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <ProfilePhoto entity="student" profileId={profile?.student_id} fileId={profile?.photo_file_id} alt={`${profile?.name || 'Student'} profile`} className="h-20 w-20"/>
        <div className="grid flex-1 gap-5 sm:grid-cols-3">
          <div><p className="text-xs font-bold uppercase text-slate-400">Student</p><h1 className="mt-1 text-2xl font-bold">{profile?.name}</h1></div>
          <div className="flex items-start gap-2"><Award className="mt-1 text-crimson" size={20}/><div><p className="text-xs text-slate-400">Belt Rank</p><p className="font-semibold">{profile?.belt_rank}</p></div></div>
          <div className="flex items-start gap-2"><MapPin className="mt-1 text-crimson" size={20}/><div><p className="text-xs text-slate-400">Branch</p><p className="font-semibold">{branch?.branch_name || '-'}</p></div></div>
        </div>
      </div>
      <div className="mt-6 grid gap-3 border-t pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <p><span className="text-slate-400">Assigned Master:</span> <strong>{master?.name || '-'}</strong></p>
        <p><span className="text-slate-400">Phone:</span> <strong>{profile?.phone || '-'}</strong></p>
        <p><span className="text-slate-400">Date of Birth:</span> <strong>{profile?.date_of_birth || '-'}</strong></p>
        <p><span className="text-slate-400">Age:</span> <strong>{profile?.age || '-'}</strong></p>
        <p><span className="text-slate-400">Gender:</span> <strong>{profile?.gender || '-'}</strong></p>
        <p><span className="text-slate-400">Joined:</span> <strong>{profile?.join_date || '-'}</strong></p>
        <p><span className="text-slate-400">Father:</span> <strong>{profile?.father_name || '-'}</strong></p>
        <p><span className="text-slate-400">Mother:</span> <strong>{profile?.mother_name || '-'}</strong></p>
        <p><span className="text-slate-400">Address:</span> <strong>{profile?.address || '-'}</strong></p>
        <p><span className="text-slate-400">State / UT:</span> <strong>{profile?.state || '-'}</strong></p>
        <p><span className="text-slate-400">Pincode:</span> <strong>{profile?.pincode || '-'}</strong></p>
        <p><span className="text-slate-400">Aadhaar (last 4):</span> <strong>{profile?.aadhaar_last4 ? `•••• ${profile.aadhaar_last4}` : '-'}</strong></p>
      </div>
    </section>
    <nav aria-label="Student dashboard pages" className="mb-6 overflow-x-auto">
      <div className="flex min-w-max gap-1 rounded-xl bg-slate-200 p-1">
        <NavLink to="/student-dashboard/attendance" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Attendance</NavLink>
        <NavLink to="/student-dashboard/fees" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Fees</NavLink>
        <NavLink to="/student-dashboard/tournaments" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Tournaments</NavLink>
        <NavLink to="/student-dashboard/tournament-fees" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Tournament Fees</NavLink>
        <NavLink to="/student-dashboard/belt-grading" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Belt Grading</NavLink>
        <NavLink to="/student-dashboard/belt-fees" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Belt Fees</NavLink>
      </div>
    </nav>
    <Routes>
      <Route index element={<Navigate to="/student-dashboard/attendance" replace/>}/>
      <Route path="attendance" element={<div>
        <section className="card mb-6 overflow-hidden">
          <div className="border-b px-5 py-4"><h2 className="font-bold">Daily Attendance</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Date','Status'].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
              <tbody className="divide-y">{attendance.map(record=><tr key={record.attendance_id}><td className="px-5 py-3 font-medium">{record.attendance_date}</td><td className="px-5 py-3">{record.attendance_status}</td></tr>)}</tbody>
            </table>
            {attendance.length === 0 && <p className="py-10 text-center text-slate-400">No daily attendance records</p>}
          </div>
        </section>
        {attendanceSummary.length > 0 && <section className="card overflow-hidden">
          <div className="border-b px-5 py-4"><h2 className="font-bold">Previous Monthly Attendance Summaries</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Month','Attendance Days','Total Classes'].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
              <tbody className="divide-y">{attendanceSummary.map(record=><tr key={record.attendance_id}><td className="px-5 py-3 font-medium">{record.month_year}</td><td className="px-5 py-3">{record.attendance_days}</td><td className="px-5 py-3">{record.total_classes}</td></tr>)}</tbody>
            </table>
          </div>
        </section>}
      </div>}/>
      <Route path="fees" element={<section className="card overflow-hidden">
        <div className="border-b px-5 py-4"><h2 className="font-bold">Fees</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Month','Fee Amount','Status','Payment Date'].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
            <tbody className="divide-y">{fees.map(record=><tr key={record.fee_id}>
              <td className="px-5 py-3 font-medium">{record.month_year}</td><td className="px-5 py-3">{record.fee_amount}</td>
              <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${record.fee_status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{record.fee_status === 'Pending' ? 'Not paid' : record.fee_status}</span></td>
              <td className="px-5 py-3">{record.payment_date || '-'}</td>
            </tr>)}</tbody>
          </table>
          {fees.length === 0 && <p className="py-10 text-center text-slate-400">No fee records</p>}
        </div>
      </section>}/>
      <Route path="tournaments" element={<TournamentsPage students={profile?[profile]:[]}/>}/>
      <Route path="tournament-fees" element={<TournamentBrochurePage branch={branch}/>}/>
      <Route path="belt-grading" element={<BeltGradingPage onSaved={()=>load(false)}/>}/>
      <Route path="belt-fees" element={<BeltBrochurePage branch={branch}/>}/>
      <Route path="*" element={<Navigate to="/student-dashboard/attendance" replace/>}/>
    </Routes>
  </main>
}
