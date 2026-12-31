import { useEffect, useState } from 'react'
import { Building2, GraduationCap, Users, CircleDollarSign, Plus, Pencil, Trash2, KeyRound, LoaderCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'
import { calculateStudentAge } from '../services/studentAge'
import { INDIAN_STATES_AND_UTS } from '../services/indiaLocations'
import { uploadProfilePhoto } from '../services/profilePhotos'
import ProfilePhotoUploadStatus from './ProfilePhotoUploadStatus'
import ProfilePhoto from './ProfilePhoto'
import TemporaryCredentials from './TemporaryCredentials'
import { AttendanceRegister, MonthlyFeesRegister } from './StudentRegisters'
import { TournamentBrochurePage, TournamentsPage } from './SchoolEvents'
import { BeltBrochurePage, BeltGradingPage } from './BeltGrading'
import ReportExportButtons from './ReportExportButtons'
import TableFilter from './TableFilter'

const tabs = ['Overview', 'Branches', 'Masters', 'Students', 'Attendance', 'Fees', 'Tournaments', 'Tournament Fees', 'Belt Grading', 'Belt Fees']
const MASTER_UNAVAILABLE_OPTION = '__master_unavailable__'

export default function AdminDashboard() {
  const [tab, setTab] = useState('Overview')
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({branches:0,masters:0,students:0,pendingFees:0})
  const [branches, setBranches] = useState([])
  const [masters, setMasters] = useState([])
  const [students, setStudents] = useState([])
  const [branchFilter, setBranchFilter] = useState('')
  const [studentFilter, setStudentFilter] = useState('')
  const [branchSearch, setBranchSearch] = useState('')
  const [masterSearch, setMasterSearch] = useState('')
  const [masterBranchFilter, setMasterBranchFilter] = useState('')
  const [studentSearch, setStudentSearch] = useState('')
  const [studentBranchFilter, setStudentBranchFilter] = useState('')
  const [studentMasterFilter, setStudentMasterFilter] = useState('')
  const [modal, setModal] = useState(null)
  const [credentials, setCredentials] = useState(null)
  const [photoUpload, setPhotoUpload] = useState(null)

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      const dashboard = await api.get('adminDashboard')
      let lists = dashboard
      if (![dashboard.branches, dashboard.masters, dashboard.students].every(Array.isArray)) {
        const branchData = await api.get('branches')
        const masterData = await api.get('masters')
        const studentData = await api.get('students')
        lists = {
          branches:branchData.data || [],
          masters:masterData.data || [],
          students:studentData.data || []
        }
      }
      setStats(dashboard.data || {branches:0,masters:0,students:0,pendingFees:0})
      setBranches(lists.branches || [])
      setMasters(lists.masters || [])
      setStudents(lists.students || [])
    } catch (error) {
      toast.error(error.message)
    } finally {
      if (showLoading) setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const save = async (type, data, photoFile) => {
    let saved = false
    let temporaryCredentials = null
    let preservedBranchAssignments = false
    try {
      const action = type === 'Branch' ? 'saveBranch' : type === 'Master' ? 'saveMaster' : type === 'Student' ? 'saveStudent' : type === 'Attendance' ? 'saveAttendance' : 'saveFee'
      const result = await api.post(action, data)
      saved = true
      temporaryCredentials = result.credentials || null
      preservedBranchAssignments = type === 'Master' && (result.preserved_branch_ids || []).length > 0
      setModal(null)
      if (photoFile && (type === 'Master' || type === 'Student')) {
        const record = result.data
        const entity = type.toLowerCase()
        const profileId = type === 'Master' ? record.master_id : record.student_id
        setPhotoUpload({phase:'preparing', percent:0})
        await uploadProfilePhoto(entity, profileId, photoFile, setPhotoUpload)
      }
      toast.success(preservedBranchAssignments
        ? 'Master saved. Branches with assigned students were kept; reassign those students before removing access.'
        : `${type} saved`)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setPhotoUpload(null)
      await load()
      if (saved && temporaryCredentials) setCredentials(temporaryCredentials)
    }
  }

  const remove = async (type, id) => {
    if (!confirm(`Delete this ${type.toLowerCase()}?`)) return
    try {
      const action = type === 'Branch' ? 'deleteBranch' : type === 'Master' ? 'deleteMaster' : 'deleteStudent'
      await api.post(action, {[type.toLowerCase() + '_id']:id})
      toast.success(`${type} deleted`)
      await load()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const resetPassword = async (role, mobile) => {
    if (!confirm(`Create a new one-time password for this ${role.toLowerCase()} account?`)) return
    try {
      const result = await api.post('resetPassword', {role, mobile})
      setCredentials(result)
      toast.success('Temporary password created. Share it privately.')
    } catch (error) {
      toast.error(error.message)
    }
  }

  const Stat = ({icon:Icon, label, value}) => <div className="card p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-3xl font-bold text-slateink">{value}</p></div><div className="grid h-12 w-12 place-items-center rounded-xl bg-red-50 text-crimson"><Icon size={24}/></div></div></div>
  const registerStudents = students.filter(student=>
    (!branchFilter || student.branch_id===branchFilter) &&
    (!studentFilter || student.student_id===studentFilter)
  )
  const matchesSearch = (value, search) => String(value ?? '').toLowerCase().includes(search.trim().toLowerCase())
  const filteredBranches = branches.filter(branch =>
    matchesSearch([branch.branch_name, branch.location, branch.contact_number].join(' '), branchSearch)
  )
  const filteredMasters = masters.filter(master => {
    const branchIds = master.branch_ids || [master.branch_id]
    const branchNames = branchIds.map(id => branches.find(branch => branch.branch_id === id)?.branch_name).filter(Boolean).join(' ')
    return (!masterBranchFilter || branchIds.includes(masterBranchFilter)) &&
      matchesSearch([master.name, master.phone, master.father_name, master.belt_rank, branchNames, master.aadhaar_last4].join(' '), masterSearch)
  })
  const filteredStudents = students.filter(student =>
    (!studentBranchFilter || student.branch_id === studentBranchFilter) &&
    (!studentMasterFilter || student.master_id === studentMasterFilter) &&
    matchesSearch([
      student.name, student.phone, student.age, student.date_of_birth, student.gender,
      student.father_name, student.mother_name, student.address, student.state,
      student.pincode, student.aadhaar_last4,
      branches.find(branch => branch.branch_id === student.branch_id)?.branch_name,
      masters.find(master => master.master_id === student.master_id)?.name
    ].join(' '), studentSearch)
  )

  if (loading) return <div className="grid min-h-[70vh] place-items-center"><LoaderCircle className="animate-spin text-crimson"/></div>
  return <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
    <ProfilePhotoUploadStatus status={photoUpload}/>
    <div className="mb-6 overflow-x-auto"><nav className="flex min-w-max gap-1 rounded-xl bg-slate-200 p-1">{tabs.map(item=><button key={item} onClick={()=>setTab(item)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab===item?'bg-white text-crimson shadow':'text-slate-600 hover:text-slateink'}`}>{item}</button>)}</nav></div>
    {tab === 'Overview' && <div className="space-y-4"><div className="flex justify-end"><ReportExportButtons title="Admin overview" filename="vkm-admin-overview" headings={['Metric','Value']} rows={ [['Total Branches',stats.branches],['Total Masters',stats.masters],['Total Students',stats.students],['Pending Fees',stats.pendingFees]] }/></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Stat icon={Building2} label="Total Branches" value={stats.branches}/><Stat icon={Users} label="Total Masters" value={stats.masters}/><Stat icon={GraduationCap} label="Total Students" value={stats.students}/><Stat icon={CircleDollarSign} label="Pending Fees" value={stats.pendingFees}/></div></div>}
    {tab === 'Branches' && <Section title="Branches" action={() => setModal({type:'Branch'})} search={branchSearch} onSearch={setBranchSearch} searchPlaceholder="Search branches..." totalCount={branches.length} headers={['Name','Location','Contact','Actions']} rows={filteredBranches.map(branch=>[branch.branch_name,branch.location,branch.contact_number,<Actions key={branch.branch_id} onEdit={()=>setModal({type:'Branch',data:branch})} onDelete={()=>remove('Branch',branch.branch_id)}/>])} exportHeadings={['Branch ID','Name','Location','Contact']} exportRows={filteredBranches.map(branch=>[branch.branch_id,branch.branch_name,branch.location,branch.contact_number])}/>}
    {tab === 'Masters' && <Section title="Masters" action={() => setModal({type:'Master'})} search={masterSearch} onSearch={setMasterSearch} searchPlaceholder="Search masters..." totalCount={masters.length} filter={<label className="label">Branch<select className="input mt-1 min-w-44" value={masterBranchFilter} onChange={event=>setMasterBranchFilter(event.target.value)}><option value="">All branches</option>{branches.map(branch=><option key={branch.branch_id} value={branch.branch_id}>{branch.branch_name}</option>)}</select></label>} headers={['Photo','Name','Login ID','Father','Belt Rank','Branch','Aadhaar (last 4)','Actions']} rows={filteredMasters.map(master=>[
      <ProfilePhoto key={master.master_id} entity="master" profileId={master.master_id} fileId={master.photo_file_id} alt={`${master.name} profile`} className="h-10 w-10"/>,
      master.name,master.phone,master.father_name||'-',master.belt_rank,
      (master.branch_ids || [master.branch_id]).map(id=>branches.find(branch=>branch.branch_id===id)?.branch_name).filter(Boolean).join(', ')||'-',
      master.aadhaar_last4 ? `•••• ${master.aadhaar_last4}` : '-',
      <Actions key={`actions-${master.master_id}`} onEdit={()=>setModal({type:'Master',data:master})} onDelete={()=>remove('Master',master.master_id)} onReset={()=>resetPassword('Master',master.phone)}/>
    ])} exportHeadings={['Master ID','Name','Login ID','Father','Belt Rank','Branch','Aadhaar (last 4)']} exportRows={filteredMasters.map(master=>[
      master.master_id,master.name,master.phone,master.father_name||'',master.belt_rank,
      (master.branch_ids || [master.branch_id]).map(id=>branches.find(branch=>branch.branch_id===id)?.branch_name).filter(Boolean).join(', '),
      master.aadhaar_last4||''
    ])}/>}
    {tab === 'Students' && <Section title="Students" action={() => setModal({type:'Student'})} search={studentSearch} onSearch={setStudentSearch} searchPlaceholder="Search students..." totalCount={students.length} filter={<><label className="label">Branch<select className="input mt-1 min-w-44" value={studentBranchFilter} onChange={event=>{setStudentBranchFilter(event.target.value);setStudentMasterFilter('')}}><option value="">All branches</option>{branches.map(branch=><option key={branch.branch_id} value={branch.branch_id}>{branch.branch_name}</option>)}</select></label><label className="label">Master<select className="input mt-1 min-w-44" value={studentMasterFilter} onChange={event=>setStudentMasterFilter(event.target.value)}><option value="">All masters</option>{masters.filter(master=>!studentBranchFilter||(master.branch_ids||[master.branch_id]).includes(studentBranchFilter)).map(master=><option key={master.master_id} value={master.master_id}>{master.name}</option>)}</select></label></>} headers={['Photo','Name','Login ID','Age','Date of Birth','Gender','Father','Mother','Address','State / UT','Pincode','Branch','Master','Aadhaar (last 4)','Actions']} rows={filteredStudents.map(student=>[
      <ProfilePhoto key={student.student_id} entity="student" profileId={student.student_id} fileId={student.photo_file_id} alt={`${student.name} profile`} className="h-10 w-10"/>,
      student.name,student.phone,student.age,student.date_of_birth||'-',student.gender||'-',student.father_name||'-',student.mother_name||'-',student.address||'-',student.state||'-',student.pincode||'-',
      branches.find(branch=>branch.branch_id===student.branch_id)?.branch_name||'-',
      masters.find(master=>master.master_id===student.master_id)?.name||'-',
      student.aadhaar_last4 ? `•••• ${student.aadhaar_last4}` : '-',
      <Actions key={`actions-${student.student_id}`} onEdit={()=>setModal({type:'Student',data:student})} onDelete={()=>remove('Student',student.student_id)} onReset={()=>resetPassword('Student',student.phone)}/>
    ])} exportHeadings={['Student ID','Name','Login ID','Age','Date of Birth','Gender','Father','Mother','Address','State / UT','Pincode','Branch','Master','Aadhaar (last 4)']} exportRows={filteredStudents.map(student=>[
      student.student_id,student.name,student.phone,student.age,student.date_of_birth||'',student.gender||'',student.father_name||'',student.mother_name||'',
      student.address||'',student.state||'',student.pincode||'',branches.find(branch=>branch.branch_id===student.branch_id)?.branch_name||'',
      masters.find(master=>master.master_id===student.master_id)?.name||'',student.aadhaar_last4||''
    ])}/>}
    {(tab === 'Attendance' || tab === 'Fees') && <div>
      <div className="mb-4 flex flex-wrap gap-3">
        <select className="input max-w-xs" value={branchFilter} onChange={event=>{setBranchFilter(event.target.value);setStudentFilter('')}} aria-label="Filter by branch"><option value="">All branches</option>{branches.map(branch=><option key={branch.branch_id} value={branch.branch_id}>{branch.branch_name}</option>)}</select>
        <select className="input max-w-xs" value={studentFilter} onChange={event=>setStudentFilter(event.target.value)} aria-label="Filter by student"><option value="">All students</option>{students.filter(student=>!branchFilter||student.branch_id===branchFilter).map(student=><option key={student.student_id} value={student.student_id}>{student.name} ({student.student_id})</option>)}</select>
      </div>
      {tab === 'Attendance' && <AttendanceRegister students={registerStudents} branches={branches} canExport/>}
      {tab === 'Fees' && <MonthlyFeesRegister students={registerStudents} branches={branches} onSaved={()=>load(false)} canExport/>}
    </div>}
    {tab === 'Tournaments' && <TournamentsPage students={students} canManage canRegister/>}
    {tab === 'Tournament Fees' && <TournamentBrochurePage branches={branches} isAdmin canManage/>}
    {tab === 'Belt Grading' && <BeltGradingPage students={students} canAnnounce canRegister onSaved={()=>load(false)}/>}
    {tab === 'Belt Fees' && <BeltBrochurePage branches={branches} isAdmin canManage canExport/>}
    {modal && <RecordModal modal={modal} branches={branches} masters={masters} students={students} onSave={save} onClose={()=>setModal(null)}/>}
    <TemporaryCredentials credentials={credentials} onClose={()=>setCredentials(null)}/>
  </main>
}

function RecordModal({modal, branches, masters, students, onSave, onClose}) {
  const [data, setData] = useState(modal.data || {fee_status:'Pending'})
  const [photoFile, setPhotoFile] = useState(null)
  const selectedBranchIsInactive = branches.some(branch =>
    branch.branch_id === data.branch_id && String(branch.branch_name || '').trim().toLowerCase() === 'inactive'
  )
  const assignedBranchIds = modal.type === 'Master' && data.master_id
    ? Array.from(new Set(students.filter(student=>student.master_id===data.master_id).map(student=>student.branch_id).filter(Boolean)))
    : []
  const existingBranchIds = Array.isArray(data.branch_ids) && data.branch_ids.length
    ? data.branch_ids
    : (data.branch_id ? [data.branch_id] : [])
  const selectedMasterBranchIds = Array.from(new Set(existingBranchIds.concat(assignedBranchIds)))
  const updateField = (key, value) => setData(current => ({
    ...current,
    [key]:value,
    ...(key === 'date_of_birth' ? {age:calculateStudentAge(value)} : {})
  }))
  const fields = modal.type === 'Branch' ? [
    ['branch_name','Branch Name','text',true],['location','Location','text',true],['contact_number','Contact Number','tel',true]
  ] : modal.type === 'Master' ? [
    ['name','Name','text',true],['belt_rank','Belt Rank','text',true],['phone','Mobile Number','tel',true],
    ['email','Email','email',false],['father_name','Father Name','text',false],['aadhaar_last4','Aadhaar (last 4 digits)','text',false]
  ] : modal.type === 'Student' ? [
    ['name','Name','text',true],['age','Age','number',true],['date_of_birth','Date of Birth','date',true],['gender','Gender','select',true],['belt_rank','Belt Rank','text',true],
    ['phone','Mobile Number','tel',true],['join_date','Join Date','date',true],
    ['father_name','Father Name','text',false],['mother_name','Mother Name','text',false],
    ['address','Address','text',false],['state','State / Union Territory','state',true],['pincode','Pincode (6 digits)','text',true],
    ['aadhaar_last4','Aadhaar (last 4 digits)','text',false]
  ] : []

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" onMouseDown={event=>event.target===event.currentTarget&&onClose()}>
    <form onSubmit={event=>{event.preventDefault();const submittedData=modal.type==='Student'&&data.master_id===MASTER_UNAVAILABLE_OPTION?{...data,master_id:''}:data;onSave(modal.type,submittedData,photoFile)}} className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
      <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold">{modal.data?'Edit':'Add'} {modal.type}</h2><button type="button" onClick={onClose} className="text-2xl text-slate-400" aria-label="Close">×</button></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {modal.type === 'Master' && <fieldset className="label sm:col-span-2"><legend>Branches</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{branches.map(branch=>{const hasStudents=assignedBranchIds.includes(branch.branch_id);return <label key={branch.branch_id} className={`flex items-center gap-2 rounded-lg border border-slate-200 p-3 font-normal ${hasStudents?'bg-slate-50':''}`}><input type="checkbox" checked={selectedMasterBranchIds.includes(branch.branch_id)} disabled={hasStudents} onChange={event=>{const next=event.target.checked?[...selectedMasterBranchIds,branch.branch_id]:selectedMasterBranchIds.filter(id=>id!==branch.branch_id);setData({...data,branch_ids:Array.from(new Set(next)),branch_id:next[0]||''})}}/><span>{branch.branch_name}</span></label>})}</div>{assignedBranchIds.length>0&&<p className="mt-2 text-xs font-normal text-slate-500">Branches with assigned students stay selected. Reassign those students before removing a branch.</p>}</fieldset>}
        {modal.type === 'Student' && <><label className="label">Branch<select className="input" value={data.branch_id||''} onChange={event=>setData({...data,branch_id:event.target.value,master_id:''})} required><option value="">Select branch</option>{branches.map(branch=><option key={branch.branch_id} value={branch.branch_id}>{branch.branch_name}</option>)}</select></label><label className="label">Master<select className="input" value={data.master_id===MASTER_UNAVAILABLE_OPTION?MASTER_UNAVAILABLE_OPTION:data.master_id||''} onChange={event=>setData({...data,master_id:event.target.value})} required={!selectedBranchIsInactive}>{selectedBranchIsInactive?<><option value="">Not assigned</option><option value={MASTER_UNAVAILABLE_OPTION}>Master Unavailable</option></>:<option value="">Select master</option>}{masters.filter(master=>!data.branch_id||(master.branch_ids || [master.branch_id]).includes(data.branch_id)).map(master=><option key={master.master_id} value={master.master_id}>{master.name}</option>)}</select></label></>}
        {fields.map(([key,label,type,required])=><label key={key} className="label">{label}{type==='select'
          ? <select className="input" value={data[key]||''} onChange={event=>updateField(key,event.target.value)} required={required}><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Transgender">Transgender</option></select>
          : type==='state'
            ? <select className="input" value={data[key]||''} onChange={event=>updateField(key,event.target.value)} required={required}><option value="">Select State / UT</option>{data[key]&&!INDIAN_STATES_AND_UTS.includes(data[key])&&<option value={data[key]}>{data[key]} (existing)</option>}{INDIAN_STATES_AND_UTS.map(state=><option key={state} value={state}>{state}</option>)}</select>
            : <input className={`input ${key==='age'?'bg-slate-50':''}`} type={type} value={key==='age'?(data.date_of_birth?calculateStudentAge(data.date_of_birth):data[key]||''):data[key]||''} onChange={event=>updateField(key,event.target.value)} required={required} readOnly={key==='age'} maxLength={key==='aadhaar_last4'?4:key==='pincode'?6:undefined} inputMode={key==='aadhaar_last4'||key==='pincode'?'numeric':undefined} pattern={key==='aadhaar_last4'?'[0-9]{4}':key==='pincode'?'[0-9]{6}':undefined}/>}
          {key==='age'&&<span className="mt-1 block text-xs font-normal text-slate-500">Calculated from date of birth.</span>}</label>)}
        {modal.type === 'Master' && data.photo_file_id && <div className="sm:col-span-2"><p className="label">Current photo</p><ProfilePhoto entity="master" profileId={data.master_id} fileId={data.photo_file_id} alt={`${data.name} profile`} className="h-20 w-20"/></div>}
        {modal.type === 'Student' && data.photo_file_id && <div className="sm:col-span-2"><p className="label">Current photo</p><ProfilePhoto entity="student" profileId={data.student_id} fileId={data.photo_file_id} alt={`${data.name} profile`} className="h-20 w-20"/></div>}
        {(modal.type === 'Master' || modal.type === 'Student') && <label className="label sm:col-span-2">Profile photo<input className="input mt-1" type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>setPhotoFile(event.target.files?.[0]||null)}/><span className="mt-1 block text-xs font-normal text-slate-500">JPG, PNG, or WebP. No app-imposed file-size limit.</span></label>}
      </div>
      <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button className="btn-primary">Save</button></div>
    </form>
  </div>
}

function Actions({onEdit, onDelete, onReset}) {
  return <div className="flex gap-3">
    <button type="button" onClick={onEdit} className="text-slate-600 hover:text-crimson" aria-label="Edit"><Pencil size={17}/></button>
    {onReset && <button type="button" onClick={onReset} className="text-slate-600 hover:text-crimson" aria-label="Reset password"><KeyRound size={17}/></button>}
    <button type="button" onClick={onDelete} className="text-slate-400 hover:text-crimson" aria-label="Delete"><Trash2 size={17}/></button>
  </div>
}

function Section({title,action,noAction=false,headers,rows,exportHeadings,exportRows,search,onSearch,searchPlaceholder='',filter,totalCount}) {
  return <section className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
      <h2 className="font-bold">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">
        <ReportExportButtons title={title} filename={`vkm-${title}`} headings={exportHeadings} rows={exportRows}/>
        {!noAction&&<button onClick={action} className="btn-primary"><Plus size={17}/>Add New</button>}
      </div>
    </div>
    {onSearch && <TableFilter search={search} onSearch={onSearch} placeholder={searchPlaceholder} resultCount={rows.length} totalCount={totalCount}>{filter}</TableFilter>}
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{headers.map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
        <tbody className="divide-y">{rows.map((row,index)=><tr key={index} className="hover:bg-slate-50">{row.map((cell,column)=><td key={column} className="whitespace-nowrap px-5 py-3">{cell}</td>)}</tr>)}</tbody>
      </table>
      {rows.length===0&&<p className="py-10 text-center text-slate-400">No records found</p>}
    </div>
  </section>
}
