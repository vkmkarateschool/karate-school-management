import { useEffect, useState } from 'react'
import { LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'

const BELT_LEVELS = ['White','Yellow','Orange','Green','Blue','Purple','Brown I','Brown II','Black']
const BELT_PRICE_FIELDS = {
  'White':'white_fee',
  'Yellow':'yellow_fee',
  'Orange':'orange_fee',
  'Green':'green_fee',
  'Blue':'blue_fee',
  'Purple':'purple_fee',
  'Brown I':'brown_i_fee',
  'Brown II':'brown_ii_fee',
  'Black':'black_fee'
}

function normalizeBeltLevel(value) {
  const normalized = String(value || '').trim().replace(/\s*belt$/i,'').trim().toLowerCase()
  const aliases = {'brown 1':'Brown I','brown 2':'Brown II'}
  return aliases[normalized] || BELT_LEVELS.find(level=>level.toLowerCase()===normalized) || ''
}

function localDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function money(value) {
  return value === '' || value === null || value === undefined
    ? 'Not set'
    : `₹${Number(value).toLocaleString('en-IN')}`
}

export function BeltGradingPage({students = [], canAnnounce = false, canRegister = false, onSaved}) {
  const [sessions, setSessions] = useState([])
  const [records, setRecords] = useState([])
  const [brochures, setBrochures] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [modal, setModal] = useState(null)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [sessionResult, registrationResult, brochureResult] = await Promise.all([
        api.get('gradingSessions'),
        api.get('gradingRegistrations'),
        api.get('beltBrochures')
      ])
      setSessions(sessionResult.data || [])
      setRecords(registrationResult.data || [])
      setBrochures(brochureResult.data || [])
    } catch (error) {
      setLoadError(error.message)
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const saveSession = async data => {
    if (saving) return
    setSaving(true)
    try {
      await api.post('saveGradingSession', data)
      toast.success('Belt grading announcement saved')
      setModal(null)
      await load()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }
  const deleteSession = async gradingSession => {
    if (!confirm('Delete this belt grading announcement?')) return
    try {
      await api.post('deleteGradingSession', {session_id:gradingSession.session_id})
      toast.success('Belt grading announcement deleted')
      await load()
    } catch (error) {
      toast.error(error.message)
    }
  }
  const saveRegistration = async data => {
    if (saving) return
    setSaving(true)
    try {
      await api.post('saveGradingRegistration', data)
      toast.success('Student grading record saved')
      setModal(null)
      await load()
      if (onSaved) await onSaved()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }
  const deleteRegistration = async record => {
    if (!confirm(`Remove ${record.student_name} from this grading?`)) return
    try {
      await api.post('deleteGradingRegistration', {registration_id:record.registration_id})
      toast.success('Student grading record removed')
      await load()
      if (onSaved) await onSaved()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const today = localDate()
  const upcomingSessions = sessions.filter(item=>item.grading_date>=today)
  const pastSessions = sessions.filter(item=>item.grading_date<today)
  const upcomingRecords = records.filter(item=>item.grading_date>=today && item.result==='Scheduled')
  const history = records.filter(item=>!upcomingRecords.includes(item))
  const registrationRecord = modal?.type==='registration' ? modal.record : null
  const sessionRecord = modal?.type==='session' ? modal.record : null

  return <div className="space-y-6">
    {(canAnnounce || canRegister) && <div className="flex flex-wrap justify-end gap-2">
      {canAnnounce && <button type="button" onClick={()=>setModal({type:'session',record:{}})} className="btn-secondary"><Plus size={17}/>Announce grading date</button>}
      {canRegister && <button type="button" onClick={()=>setModal({type:'registration',record:{session_id:upcomingSessions[0]?.session_id}})} disabled={!students.length || !upcomingSessions.length} className="btn-primary disabled:opacity-50"><Plus size={17}/>Schedule student</button>}
    </div>}
    {loading
      ? <LoadingCard label="Loading belt grading..."/>
      : loadError ? <LoadErrorCard message={loadError}/>
      : <>
        <GradingSessionsTable title="Announced belt grading dates" sessions={upcomingSessions} records={records} canManage={canAnnounce} onEdit={item=>setModal({type:'session',record:item})} onDelete={deleteSession}/>
        {pastSessions.length>0 && <GradingSessionsTable title="Past grading dates" sessions={pastSessions} records={records} canManage={canAnnounce} onEdit={item=>setModal({type:'session',record:item})} onDelete={deleteSession}/>}
        <GradingRegistrationsTable title="Upcoming student grading" records={upcomingRecords} canManage={canRegister} onEdit={record=>setModal({type:'registration',record})} onDelete={deleteRegistration}/>
        <GradingRegistrationsTable title="Belt grading history" records={history} canManage={canRegister} onEdit={record=>setModal({type:'registration',record})} onDelete={deleteRegistration}/>
      </>}
    {sessionRecord && <GradingSessionModal session={sessionRecord} saving={saving} onClose={()=>setModal(null)} onSave={saveSession}/>}
    {registrationRecord && <GradingRegistrationModal
      record={registrationRecord}
      students={students}
      sessions={sessions}
      brochures={brochures}
      saving={saving}
      onClose={()=>setModal(null)}
      onSave={saveRegistration}
    />}
  </div>
}

function GradingSessionsTable({title, sessions, records, canManage, onEdit, onDelete}) {
  return <section className="card overflow-hidden">
    <div className="border-b px-5 py-4"><h2 className="font-bold">{title}</h2></div>
    {sessions.length>0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Grading date','Location','Students scheduled',...(canManage?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{sessions.map(item=>{
        const count=records.filter(record=>record.session_id===item.session_id).length
        return <tr key={item.session_id} className="hover:bg-slate-50">
          <td className="whitespace-nowrap px-5 py-3 font-medium">{item.grading_date}</td>
          <td className="px-5 py-3">{item.location}</td>
          <td className="px-5 py-3">{count}</td>
          {canManage && <td className="px-5 py-3"><div className="flex gap-3">
            <button type="button" onClick={()=>onEdit(item)} className="text-slate-600 hover:text-crimson" aria-label={`Edit grading date ${item.grading_date}`}><Pencil size={17}/></button>
            <button type="button" onClick={()=>onDelete(item)} disabled={count>0} className="text-slate-400 hover:text-crimson disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Delete grading date ${item.grading_date}`} title={count>0?'Remove scheduled students first':''}><Trash2 size={17}/></button>
          </div></td>}
        </tr>
      })}</tbody>
    </table></div> : <p className="py-10 text-center text-slate-400">No grading dates announced</p>}
  </section>
}

function GradingRegistrationsTable({title, records, canManage, onEdit, onDelete}) {
  return <section className="card overflow-hidden">
    <div className="border-b px-5 py-4"><h2 className="font-bold">{title}</h2></div>
    {records.length>0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Student','Branch','Grading date','Location','Current belt','Test belt','Grading fee','Payment','Result',...(canManage?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{records.map(record=><tr key={record.registration_id} className="hover:bg-slate-50">
        <td className="px-5 py-3 font-medium">{record.student_name}</td>
        <td className="px-5 py-3">{record.branch_name}</td>
        <td className="whitespace-nowrap px-5 py-3">{record.grading_date}</td>
        <td className="px-5 py-3">{record.location}</td>
        <td className="px-5 py-3">{record.previous_belt}</td>
        <td className="px-5 py-3">{record.target_belt}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(record.grading_fee)}</td>
        <td className="px-5 py-3">{record.fee_status==='Pending'?'Not paid':record.fee_status}</td>
        <td className="px-5 py-3">{record.result}</td>
        {canManage && <td className="px-5 py-3"><div className="flex gap-3">
          <button type="button" onClick={()=>onEdit(record)} className="text-slate-600 hover:text-crimson" aria-label={`Edit ${record.student_name} grading`}><Pencil size={17}/></button>
          <button type="button" onClick={()=>onDelete(record)} className="text-slate-400 hover:text-crimson" aria-label={`Remove ${record.student_name} from grading`}><Trash2 size={17}/></button>
        </div></td>}
      </tr>)}</tbody>
    </table></div> : <p className="py-10 text-center text-slate-400">No student grading records</p>}
  </section>
}

function GradingSessionModal({session, saving, onClose, onSave}) {
  const [data, setData] = useState({
    session_id:session.session_id || '',
    grading_date:session.grading_date || localDate(),
    location:session.location==='Location not recorded'?'':session.location || ''
  })
  const update = (key,value) => setData(current=>({...current,[key]:value}))
  return <ModalFrame title={`${session.session_id?'Edit':'Announce'} belt grading date`} onClose={onClose}>
    <form onSubmit={event=>{event.preventDefault();if(!saving)onSave(data)}}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label">Grading date<input className="input mt-1" type="date" value={data.grading_date} onChange={event=>update('grading_date',event.target.value)} required/></label>
        <label className="label">Location<input className="input mt-1" value={data.location} onChange={event=>update('location',event.target.value)} required/></label>
      </div>
      <FormActions saving={saving} onClose={onClose}/>
    </form>
  </ModalFrame>
}

function GradingRegistrationModal({record, students, sessions, brochures, saving, onClose, onSave}) {
  const initialStudent = students.find(student=>student.student_id===record.student_id)
  const futureSessions = sessions.filter(item=>item.grading_date>=localDate())
  const availableSessions = futureSessions.some(item=>item.session_id===record.session_id)
    ? futureSessions
    : futureSessions.concat(sessions.filter(item=>item.session_id===record.session_id))
  const [data, setData] = useState({
    registration_id:record.registration_id || '',
    session_id:record.session_id || futureSessions[0]?.session_id || '',
    student_id:record.student_id || '',
    previous_belt:normalizeBeltLevel(record.previous_belt) || normalizeBeltLevel(initialStudent?.belt_rank),
    target_belt:normalizeBeltLevel(record.target_belt),
    result:record.result || 'Scheduled',
    fee_status:record.fee_status || 'Pending'
  })
  const student = students.find(item=>item.student_id===data.student_id)
  const brochure = brochures.find(item=>item.branch_id===student?.branch_id)
  const previousIndex = BELT_LEVELS.indexOf(data.previous_belt)
  const targetIndex = BELT_LEVELS.indexOf(data.target_belt)
  const feeLevels = previousIndex>=0 && targetIndex>previousIndex
    ? BELT_LEVELS.slice(previousIndex+1,targetIndex+1)
    : []
  const feeBreakdown = feeLevels.map(level=>({
    level,
    amount:brochure?.[BELT_PRICE_FIELDS[level]]
  }))
  const feeReady = feeBreakdown.length>0 && feeBreakdown.every(({amount})=>
    amount!=='' && amount!==null && amount!==undefined && Number.isFinite(Number(amount)) && Number(amount)>=0
  )
  const feeTotal = feeReady ? feeBreakdown.reduce((total,item)=>total+Number(item.amount),0) : ''
  const canSave = feeReady && !!data.previous_belt
  const update = (key,value) => setData(current=>({...current,[key]:value}))
  return <ModalFrame title={`${record.registration_id?'Edit':'Schedule'} student for grading`} onClose={onClose}>
    <form onSubmit={event=>{event.preventDefault();if(!saving&&canSave)onSave(data)}}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label sm:col-span-2">Grading date and location<select className="input mt-1" value={data.session_id} onChange={event=>update('session_id',event.target.value)} required>
          <option value="">Select announced grading</option>{availableSessions.map(item=><option key={item.session_id} value={item.session_id}>{item.grading_date} · {item.location}</option>)}
        </select></label>
        <label className="label sm:col-span-2">Student<select className="input mt-1" value={data.student_id} onChange={event=>{const selected=students.find(item=>item.student_id===event.target.value);setData(current=>({...current,student_id:event.target.value,previous_belt:normalizeBeltLevel(selected?.belt_rank)}))}} required disabled={!!record.registration_id}>
          <option value="">Select student</option>{students.map(item=><option key={item.student_id} value={item.student_id}>{item.name} ({item.student_id})</option>)}
        </select></label>
        <label className="label">Current belt<input className="input mt-1 bg-slate-50" value={data.previous_belt} readOnly required/>{student&&!data.previous_belt&&<span role="alert" className="mt-1 block text-xs font-normal text-red-700">Update this student's profile belt rank before scheduling.</span>}</label>
        <label className="label">Test belt<select className="input mt-1" value={data.target_belt} onChange={event=>update('target_belt',event.target.value)} required><option value="">Select test belt</option>{BELT_LEVELS.slice(Math.max(previousIndex+1,0)).map(level=><option key={level} value={level}>{level}</option>)}</select></label>
        <label className="label">Belt fee<input className="input mt-1 bg-slate-50" type="text" value={feeReady?money(feeTotal):''} readOnly aria-label={`Total belt fee for ${feeLevels.join(' and ')}`}/>{feeReady&&<span className="mt-1 block text-xs font-normal text-slate-500">{feeBreakdown.map(item=>`${item.level}: ${money(item.amount)}`).join(' + ')}</span>}{data.target_belt&&!feeReady&&<span role="alert" className="mt-1 block text-xs font-normal text-red-700">Set each belt price from {feeLevels.join(' through ')} in the branch brochure before scheduling.</span>}</label>
        <label className="label">Payment status<select className="input mt-1" value={data.fee_status} onChange={event=>update('fee_status',event.target.value)}><option value="Pending">Not paid</option><option value="Paid">Paid</option></select></label>
        <label className="label">Result<select className="input mt-1" value={data.result} onChange={event=>update('result',event.target.value)}><option value="Scheduled">Scheduled</option><option value="Passed">Passed</option><option value="Failed">Failed</option></select></label>
      </div>
      <FormActions saving={saving} onClose={onClose} saveDisabled={!canSave}/>
    </form>
  </ModalFrame>
}

export function BeltBrochurePage({branches = [], branch = null, isAdmin = false, canManage = false}) {
  const [brochures, setBrochures] = useState([])
  const [selectedBranchId, setSelectedBranchId] = useState('')
  const [draft, setDraft] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const result = await api.get('beltBrochures')
      setBrochures(result.data || [])
    } catch (error) {
      setLoadError(error.message)
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])
  useEffect(() => {
    if (isAdmin) {
      if (!selectedBranchId && branches.length) setSelectedBranchId(branches[0].branch_id)
    } else if (branch?.branch_id && selectedBranchId!==branch.branch_id) {
      setSelectedBranchId(branch.branch_id)
    }
  }, [isAdmin,branches,branch,selectedBranchId])

  const current = brochures.find(item=>item.branch_id===selectedBranchId)
  useEffect(() => {
    if (!current) return
    setDraft(Object.fromEntries(BELT_LEVELS.map(level=>[
      BELT_PRICE_FIELDS[level],
      current[BELT_PRICE_FIELDS[level]] ?? ''
    ])))
  }, [current])

  const save = async event => {
    event.preventDefault()
    if (saving || !current) return
    setSaving(true)
    try {
      await api.post('saveBeltBrochure',{branch_id:selectedBranchId,...draft})
      toast.success('Belt fees brochure saved')
      await load()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }
  const update = (field,value) => setDraft(currentDraft=>({...currentDraft,[field]:value}))
  const branchName = current?.branch_name || branch?.branch_name || '-'

  return <div className="space-y-4">
    {isAdmin && <label className="label block max-w-sm">Branch<select className="input mt-1" value={selectedBranchId} onChange={event=>setSelectedBranchId(event.target.value)}><option value="">Select branch</option>{branches.map(item=><option key={item.branch_id} value={item.branch_id}>{item.branch_name}</option>)}</select></label>}
    <section className="card overflow-hidden">
      <div className="border-b px-5 py-4"><h2 className="font-bold">Belt fees brochure · {branchName}</h2><p className="mt-1 text-sm text-slate-500">Belt fee used when a student is scheduled for that test belt.</p></div>
      {loading ? <LoadingCard label="Loading belt fees..."/> : loadError ? <LoadErrorCard message={loadError}/> : !current ? <p className="py-10 text-center text-slate-400">Select a branch to view its brochure</p>
      : <form onSubmit={save}>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Test belt</th><th className="px-5 py-3">Belt fee</th></tr></thead>
          <tbody className="divide-y">{BELT_LEVELS.map(level=>{
            const field=BELT_PRICE_FIELDS[level]
            return <tr key={level}><td className="px-5 py-3 font-medium">{level}</td><td className="px-5 py-3">
              {canManage
                ? <input className="input max-w-xs" type="number" min="0" step="0.01" value={draft[field] ?? ''} onChange={event=>update(field,event.target.value)} aria-label={`${level} belt fee`} placeholder="Not set"/>
                : <span>{money(current[field])}</span>}
            </td></tr>
          })}</tbody>
        </table></div>
        {canManage && <div className="flex justify-end border-t px-5 py-4"><button className="btn-primary" disabled={saving}>{saving?'Saving...':'Save brochure'}</button></div>}
      </form>}
    </section>
  </div>
}

function LoadingCard({label}) {
  return <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin"/>{label}</div>
}

function LoadErrorCard({message}) {
  return <div role="alert" className="py-8 text-center text-sm text-red-700">Could not load records: {message}</div>
}

function ModalFrame({title, onClose, children}) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" onMouseDown={event=>event.target===event.currentTarget&&onClose()}>
    <section className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
      <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button type="button" onClick={onClose} className="text-2xl text-slate-400" aria-label="Close">×</button></div>
      {children}
    </section>
  </div>
}

function FormActions({onClose, saving, saveDisabled = false}) {
  return <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} disabled={saving} className="btn-secondary">Cancel</button><button className="btn-primary" disabled={saving||saveDisabled}>{saving?'Saving...':'Save'}</button></div>
}
