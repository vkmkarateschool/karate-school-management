import { useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { LoaderCircle, Plus, Pencil, Trash2, KeyRound, Download, Printer } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'
import { calculateStudentAge } from '../services/studentAge'
import { INDIAN_STATES_AND_UTS } from '../services/indiaLocations'
import { uploadProfilePhoto } from '../services/profilePhotos'
import ProfilePhotoUploadStatus from './ProfilePhotoUploadStatus'
import { downloadStudentCsv, printStudentReport } from '../services/studentExports'
import ReportExportButtons from './ReportExportButtons'
import ProfilePhoto from './ProfilePhoto'
import TemporaryCredentials from './TemporaryCredentials'
import { AttendanceRegister, MonthlyFeesRegister } from './StudentRegisters'
import { TournamentBrochurePage, TournamentsPage } from './SchoolEvents'
import { BeltBrochurePage, BeltGradingPage } from './BeltGrading'
import TableFilter from './TableFilter'

export default function MasterDashboard() {
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState(null)
  const [branch, setBranch] = useState(null)
  const [students, setStudents] = useState([])
  const [resetRequests, setResetRequests] = useState([])
  const [modal, setModal] = useState(null)
  const [credentials, setCredentials] = useState(null)
  const [photoUpload, setPhotoUpload] = useState(null)
  const [studentSearch, setStudentSearch] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [beltFilter, setBeltFilter] = useState('')
  const [resetSearch, setResetSearch] = useState('')

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      const data = await api.get('masterDashboard')
      setProfile(data.profile)
      setBranch(data.branch)
      setStudents(data.students || [])
      setResetRequests(data.resetRequests || [])
    } catch (error) {
      toast.error(error.message)
    } finally {
      if (showLoading) setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const saveStudent = async (data, photoFile) => {
    let saved = false
    let temporaryCredentials = null
    try {
      const result = await api.post(data.student_id ? 'updateStudent' : 'createStudent', data)
      saved = true
      temporaryCredentials = result.credentials || null
      setModal(null)
      if (photoFile) {
        setPhotoUpload({phase:'preparing', percent:0})
        await uploadProfilePhoto('student', result.data.student_id, photoFile, setPhotoUpload)
      }
      toast.success('Student saved')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setPhotoUpload(null)
      await load()
      if (saved && temporaryCredentials) setCredentials(temporaryCredentials)
    }
  }

  const resetStudentPassword = async (studentId, requestId) => {
    if (!confirm('Create a new one-time password for this student account?')) return
    try {
      const result = await api.post('resetPassword', {role:'Student', student_id:studentId, request_id:requestId})
      setCredentials(result)
      toast.success('Temporary password created. Share it privately.')
      await load()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const deleteStudent = async student => {
    if (!confirm(`Delete ${student.name}? This will also remove their attendance, fees, registrations, and password requests.`)) return
    try {
      await api.post('deleteStudent', {student_id:student.student_id})
      toast.success('Student deleted')
      await load()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const exportStudents = exporter => {
    try {
      exporter(filteredStudents, branch?.branch_name || '', profile?.name || '')
    } catch (error) {
      toast.error(error.message)
    }

    const matchesSearch = (value, search) => String(value ?? '').toLowerCase().includes(search.trim().toLowerCase())
    const filteredStudents = students.filter(student =>
      (!genderFilter || student.gender === genderFilter) &&
      (!beltFilter || student.belt_rank === beltFilter) &&
      matchesSearch([
        student.name, student.age, student.date_of_birth, student.gender, student.belt_rank,
        student.phone, student.father_name, student.mother_name, student.address,
        student.state, student.pincode, student.aadhaar_last4, student.join_date
      ].join(' '), studentSearch)
    )
    const filteredResetRequests = resetRequests.filter(request =>
      matchesSearch([request.student_name, request.mobile, request.created_at, request.status].join(' '), resetSearch)
    )
  }

  if (loading) return <div className="grid min-h-[70vh] place-items-center"><LoaderCircle className="animate-spin text-crimson"/></div>
  return <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
    <ProfilePhotoUploadStatus status={photoUpload}/>
    <div className="mb-6 grid gap-4 lg:grid-cols-3">
      <section className="card p-6 lg:col-span-1">
        <div className="mb-5 flex items-center gap-4"><ProfilePhoto entity="master" profileId={profile?.master_id} fileId={profile?.photo_file_id} alt={`${profile?.name || 'Master'} profile`} className="h-14 w-14"/><div><p className="text-xs font-bold uppercase text-slate-400">My Profile</p><h1 className="text-xl font-bold">{profile?.name}</h1></div></div>
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between"><dt className="text-slate-500">Belt Rank</dt><dd className="font-semibold">{profile?.belt_rank}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Branch</dt><dd className="font-semibold">{branch?.branch_name||'-'}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Mobile</dt><dd className="font-semibold">{profile?.phone||'-'}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Father</dt><dd className="font-semibold">{profile?.father_name||'-'}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Aadhaar (last 4)</dt><dd className="font-semibold">{profile?.aadhaar_last4 ? `•••• ${profile.aadhaar_last4}` : '-'}</dd></div>
        </dl>
      </section>
      <section className="card grid place-items-center p-6 text-center"><div><p className="text-4xl font-bold text-crimson">{students.length}</p><p className="mt-1 text-sm font-medium text-slate-500">Assigned Students</p></div></section>
    </div>

    {resetRequests.length > 0 && <section className="card mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"><h2 className="font-bold">Password reset requests</h2><ReportExportButtons title="Password reset requests" filename="vkm-password-reset-requests" headings={['Student','Mobile ending','Requested at','Status']} rows={filteredResetRequests.map(request=>[request.student_name,request.mobile.slice(-4),request.created_at,request.status])}/></div>
      <TableFilter search={resetSearch} onSearch={setResetSearch} placeholder="Search reset requests..." resultCount={filteredResetRequests.length} totalCount={resetRequests.length}/>
      <ul className="divide-y">{filteredResetRequests.map(request=><li key={request.request_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-semibold">{request.student_name}</p><p className="text-sm text-slate-500">Mobile ending {request.mobile.slice(-4)} · {request.created_at}</p></div><button onClick={()=>resetStudentPassword(request.student_id,request.request_id)} className="btn-secondary"><KeyRound size={16}/>Reset password</button></li>)}</ul>
    </section>}

    <nav aria-label="Master dashboard pages" className="mb-6 overflow-x-auto">
      <div className="flex min-w-max gap-1 rounded-xl bg-slate-200 p-1">
        <NavLink to="/master-dashboard/students" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Students</NavLink>
        <NavLink to="/master-dashboard/attendance" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Attendance</NavLink>
        <NavLink to="/master-dashboard/fees" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Fees</NavLink>
        <NavLink to="/master-dashboard/tournaments" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Tournaments</NavLink>
        <NavLink to="/master-dashboard/tournament-fees" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Tournament Fees</NavLink>
        <NavLink to="/master-dashboard/belt-grading" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Belt Grading</NavLink>
        <NavLink to="/master-dashboard/belt-fees" className={({isActive})=>`rounded-lg px-4 py-2 text-sm font-semibold ${isActive?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>Belt Fees</NavLink>
      </div>
    </nav>
    <Routes>
      <Route index element={<Navigate to="/master-dashboard/students" replace/>}/>
      <Route path="students" element={<section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"><h2 className="font-bold">My Students</h2><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>exportStudents(downloadStudentCsv)} disabled={!students.length} className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"><Download size={16}/>Excel CSV</button><button type="button" onClick={()=>exportStudents(printStudentReport)} disabled={!students.length} className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"><Printer size={16}/>Print / Save PDF</button><button onClick={()=>setModal({})} className="btn-primary"><Plus size={17}/>Add Student</button></div></div>
        <TableFilter search={studentSearch} onSearch={setStudentSearch} placeholder="Search students..." resultCount={filteredStudents.length} totalCount={students.length}>
          <label className="label">Gender<select className="input mt-1 min-w-36" value={genderFilter} onChange={event=>setGenderFilter(event.target.value)}><option value="">All genders</option><option value="Male">Male</option><option value="Female">Female</option><option value="Transgender">Transgender</option></select></label>
          <label className="label">Belt rank<select className="input mt-1 min-w-40" value={beltFilter} onChange={event=>setBeltFilter(event.target.value)}><option value="">All belts</option>{Array.from(new Set(students.map(student=>student.belt_rank).filter(Boolean))).sort().map(belt=><option key={belt} value={belt}>{belt}</option>)}</select></label>
        </TableFilter>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Photo','Name','Age','Date of Birth','Gender','Belt Rank','Mobile/Login ID','Father','Mother','Address','State / UT','Pincode','Aadhaar (last 4)','Join Date','Actions'].map(header=><th key={header} className="px-4 py-3">{header}</th>)}</tr></thead>
          <tbody className="divide-y">{filteredStudents.map(student=><tr key={student.student_id} className="hover:bg-slate-50">
            <td className="px-4 py-3"><ProfilePhoto entity="student" profileId={student.student_id} fileId={student.photo_file_id} alt={`${student.name} profile`} className="h-10 w-10"/></td>
            <td className="px-4 py-3 font-medium">{student.name}</td><td className="px-4 py-3">{student.age}</td><td className="px-4 py-3">{student.date_of_birth||'-'}</td><td className="px-4 py-3">{student.gender||'-'}</td><td className="px-4 py-3">{student.belt_rank}</td><td className="px-4 py-3">{student.phone}</td><td className="px-4 py-3">{student.father_name||'-'}</td><td className="px-4 py-3">{student.mother_name||'-'}</td>
            <td className="px-4 py-3">{student.address||'-'}</td><td className="px-4 py-3">{student.state||'-'}</td><td className="px-4 py-3">{student.pincode||'-'}</td>
            <td className="px-4 py-3">{student.aadhaar_last4 ? `•••• ${student.aadhaar_last4}` : '-'}</td><td className="px-4 py-3">{student.join_date}</td>
            <td className="px-4 py-3"><div className="flex gap-3"><button type="button" onClick={()=>setModal(student)} className="text-crimson" aria-label={`Edit ${student.name}`}><Pencil size={17}/></button><button type="button" onClick={()=>resetStudentPassword(student.student_id)} className="text-slate-500 hover:text-crimson" aria-label={`Reset ${student.name}'s password`}><KeyRound size={17}/></button><button type="button" onClick={()=>deleteStudent(student)} className="text-slate-400 hover:text-crimson" aria-label={`Delete ${student.name}`}><Trash2 size={17}/></button></div></td>
          </tr>)}</tbody>
        </table>{filteredStudents.length===0&&<p className="py-10 text-center text-slate-400">{students.length?'No students match the filters':'No assigned students'}</p>}</div>
      </section>}/>
      <Route path="attendance" element={<AttendanceRegister students={students} branchName={branch?.branch_name || ''} canExport/>}/>
      <Route path="fees" element={<MonthlyFeesRegister students={students} branchName={branch?.branch_name || ''} canExport/>}/>
      <Route path="tournaments" element={<TournamentsPage students={students} canRegister/>}/>
      <Route path="tournament-fees" element={<TournamentBrochurePage branch={branch} canManage/>}/>
      <Route path="belt-grading" element={<BeltGradingPage students={students} canRegister onSaved={()=>load(false)}/>}/>
      <Route path="belt-fees" element={<BeltBrochurePage branch={branch} canManage canExport/>}/>
      <Route path="*" element={<Navigate to="/master-dashboard/students" replace/>}/>
    </Routes>
    {modal && <StudentModal student={modal} onClose={()=>setModal(null)} onSave={saveStudent}/>}
    <TemporaryCredentials credentials={credentials} onClose={()=>setCredentials(null)}/>
  </main>
}

function StudentModal({student, onClose, onSave}) {
  const [photoFile, setPhotoFile] = useState(null)
  const [data, setData] = useState({
    student_id:student.student_id || '',
    name:student.name || '',
    age:student.age || '',
    date_of_birth:student.date_of_birth || '',
    gender:student.gender || '',
    belt_rank:student.belt_rank || '',
    phone:student.phone || '',
    join_date:student.join_date || '',
    father_name:student.father_name || '',
    mother_name:student.mother_name || '',
    address:student.address || '',
    state:student.state || '',
    pincode:student.pincode || '',
    aadhaar_last4:student.aadhaar_last4 || ''
  })
  const fields = [
    ['name','Name','text',true],['age','Age','number',true],['date_of_birth','Date of Birth','date',true],['gender','Gender','select',true],['belt_rank','Belt Rank','text',true],
    ['phone','Mobile Number','tel',true],['join_date','Join Date','date',true],
    ['father_name','Father Name','text',false],['mother_name','Mother Name','text',false],
    ['address','Address','text',false],['state','State / Union Territory','state',true],['pincode','Pincode (6 digits)','text',true],
    ['aadhaar_last4','Aadhaar (last 4 digits)','text',false]
  ]
  const updateField = (key, value) => setData(current => ({
    ...current,
    [key]:value,
    ...(key === 'date_of_birth' ? {age:calculateStudentAge(value)} : {})
  }))
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
    <form onSubmit={event=>{event.preventDefault();onSave(data,photoFile)}} className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
      <div className="mb-5 flex justify-between"><h2 className="font-bold">{student.student_id?'Edit':'Create'} Student</h2><button type="button" onClick={onClose} className="text-2xl text-slate-400" aria-label="Close">×</button></div>
      {student.photo_file_id && <div className="mb-4"><p className="label">Current photo</p><ProfilePhoto entity="student" profileId={student.student_id} fileId={student.photo_file_id} alt={`${student.name} profile`} className="h-20 w-20"/></div>}
      <div className="grid gap-4 sm:grid-cols-2">{fields.map(([key,label,type,required])=><label key={key} className="label">{label}{type==='select'
        ? <select className="input mt-1" value={data[key]||''} onChange={event=>updateField(key,event.target.value)} required={required}><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Transgender">Transgender</option></select>
        : type==='state'
          ? <select className="input mt-1" value={data[key]||''} onChange={event=>updateField(key,event.target.value)} required={required}><option value="">Select State / UT</option>{data[key]&&!INDIAN_STATES_AND_UTS.includes(data[key])&&<option value={data[key]}>{data[key]} (existing)</option>}{INDIAN_STATES_AND_UTS.map(state=><option key={state} value={state}>{state}</option>)}</select>
          : <input className={`input mt-1 ${key==='age'?'bg-slate-50':''}`} type={type} value={key==='age'?(data.date_of_birth?calculateStudentAge(data.date_of_birth):data[key]):data[key]} onChange={event=>updateField(key,event.target.value)} required={required} readOnly={key==='age'} maxLength={key==='aadhaar_last4'?4:key==='pincode'?6:undefined} inputMode={key==='aadhaar_last4'||key==='pincode'?'numeric':undefined} pattern={key==='aadhaar_last4'?'[0-9]{4}':key==='pincode'?'[0-9]{6}':undefined}/>}
        {key==='age'&&<span className="mt-1 block text-xs font-normal text-slate-500">Calculated from date of birth.</span>}</label>)}
        <label className="label sm:col-span-2">Profile photo<input className="input mt-1" type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>setPhotoFile(event.target.files?.[0]||null)}/><span className="mt-1 block text-xs font-normal text-slate-500">JPG, PNG, or WebP. No app-imposed file-size limit.</span></label>
      </div>
      <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button className="btn-primary">Save</button></div>
    </form>
  </div>
}
