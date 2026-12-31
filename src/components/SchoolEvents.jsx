import { useEffect, useState } from 'react'
import { LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'

function localDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function money(value) {
  return value === '' || value === null || value === undefined
    ? '-'
    : `₹${Number(value).toLocaleString('en-IN')}`
}

export function TournamentsPage({canManage = false}) {
  const [tournaments, setTournaments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [modal, setModal] = useState(null)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const result = await api.get('tournaments')
      setTournaments(result.data || [])
    } catch (error) {
      setLoadError(error.message)
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const save = async data => {
    if (saving) return
    setSaving(true)
    try {
      await api.post('saveTournament', data)
      toast.success('Tournament saved')
      setModal(null)
      await load()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }
  const remove = async tournament => {
    if (!confirm(`Delete ${tournament.name}?`)) return
    try {
      await api.post('deleteTournament', {tournament_id:tournament.tournament_id})
      toast.success('Tournament deleted')
      await load()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const today = localDate()
  const upcoming = tournaments.filter(tournament => tournament.event_date >= today)
  const history = tournaments.filter(tournament => tournament.event_date < today)
  return <div className="space-y-6">
    {canManage && <div className="flex justify-end"><button type="button" onClick={() => setModal({})} className="btn-primary"><Plus size={17}/>Add tournament</button></div>}
    {loading
      ? <LoadingCard label="Loading tournaments..."/>
      : loadError ? <LoadErrorCard message={loadError}/>
      : <>
        <TournamentTable title="Upcoming tournaments" records={upcoming} canManage={canManage} onEdit={setModal} onDelete={remove}/>
        {history.length > 0 && <TournamentTable title="Tournament history" records={history} canManage={canManage} onEdit={setModal} onDelete={remove}/>}
      </>}
    {modal && <TournamentModal tournament={modal} saving={saving} onClose={() => setModal(null)} onSave={save}/>}
  </div>
}

function TournamentTable({title, records, canManage, onEdit, onDelete}) {
  return <section className="card overflow-hidden">
    <div className="border-b px-5 py-4"><h2 className="font-bold">{title}</h2></div>
    {records.length > 0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Tournament','Date','Location','Registration deadline','Event Fees (Kata/Kumite)','Travel fee',...(canManage?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{records.map(tournament=><tr key={tournament.tournament_id} className="hover:bg-slate-50">
        <td className="px-5 py-3 font-medium">{tournament.name}</td>
        <td className="whitespace-nowrap px-5 py-3">{tournament.event_date}</td>
        <td className="px-5 py-3">{tournament.location}</td>
        <td className="whitespace-nowrap px-5 py-3">{tournament.registration_deadline}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(tournament.tournament_fee)}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(tournament.travel_fee)}</td>
        {canManage && <td className="px-5 py-3"><div className="flex gap-3">
          <button type="button" onClick={() => onEdit(tournament)} className="text-slate-600 hover:text-crimson" aria-label={`Edit ${tournament.name}`}><Pencil size={17}/></button>
          <button type="button" onClick={() => onDelete(tournament)} className="text-slate-400 hover:text-crimson" aria-label={`Delete ${tournament.name}`}><Trash2 size={17}/></button>
        </div></td>}
      </tr>)}</tbody>
    </table></div> : <p className="py-10 text-center text-slate-400">No tournaments listed</p>}
  </section>
}

function TournamentModal({tournament, saving, onClose, onSave}) {
  const [data, setData] = useState({
    tournament_id:tournament.tournament_id || '',
    name:tournament.name || '',
    event_date:tournament.event_date || localDate(),
    location:tournament.location || '',
    registration_deadline:tournament.registration_deadline || localDate(),
    tournament_fee:tournament.tournament_fee ?? '',
    travel_fee:tournament.travel_fee ?? ''
  })
  const update = (key, value) => setData(current => ({...current,[key]:value}))
  return <ModalFrame title={`${tournament.tournament_id ? 'Edit' : 'Add'} tournament`} onClose={onClose}>
    <form onSubmit={event=>{event.preventDefault();if(!saving)onSave(data)}}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label sm:col-span-2">Tournament name<input className="input mt-1" value={data.name} onChange={event=>update('name',event.target.value)} required/></label>
        <label className="label">Date<input className="input mt-1" type="date" value={data.event_date} onChange={event=>update('event_date',event.target.value)} required/></label>
        <label className="label">Registration deadline<input className="input mt-1" type="date" value={data.registration_deadline} onChange={event=>update('registration_deadline',event.target.value)} required/></label>
        <label className="label sm:col-span-2">Location<input className="input mt-1" value={data.location} onChange={event=>update('location',event.target.value)} required/></label>
        <label className="label">Event Fees (Kata/Kumite)<input className="input mt-1" type="number" min="0" step="0.01" value={data.tournament_fee} onChange={event=>update('tournament_fee',event.target.value)} required/></label>
        <label className="label">Travel fee (optional)<input className="input mt-1" type="number" min="0" step="0.01" value={data.travel_fee} onChange={event=>update('travel_fee',event.target.value)}/></label>
      </div>
      <FormActions onClose={onClose} saving={saving}/>
    </form>
  </ModalFrame>
}

export function BeltGradingPage({students = [], canManage = false, onSaved}) {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [modal, setModal] = useState(null)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const result = await api.get('beltGradings')
      setRecords(result.data || [])
    } catch (error) {
      setLoadError(error.message)
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const save = async data => {
    if (saving) return
    setSaving(true)
    try {
      await api.post('saveBeltGrading', data)
      toast.success('Belt grading record saved')
      setModal(null)
      await load()
      if (onSaved) await onSaved()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }
  const remove = async record => {
    if (!confirm(`Delete the belt grading record for ${record.student_name}?`)) return
    try {
      await api.post('deleteBeltGrading', {grading_id:record.grading_id})
      toast.success('Belt grading record deleted')
      await load()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const today = localDate()
  const upcoming = records.filter(record=>record.result==='Scheduled' && record.grading_date>=today)
  const history = records.filter(record=>!upcoming.includes(record))
  return <div className="space-y-6">
    {canManage && <div className="flex justify-end"><button type="button" onClick={()=>setModal({})} disabled={!students.length} className="btn-primary disabled:opacity-50"><Plus size={17}/>Schedule grading</button></div>}
    {loading
      ? <LoadingCard label="Loading belt grading records..."/>
      : loadError ? <LoadErrorCard message={loadError}/>
      : <>
        <BeltGradingTable title="Upcoming belt grading" records={upcoming} canManage={canManage} onEdit={setModal} onDelete={remove}/>
        <BeltGradingTable title="Belt grading history" records={history} canManage={canManage} onEdit={setModal} onDelete={remove}/>
      </>}
    {modal && <BeltGradingModal record={modal} students={students} saving={saving} onClose={()=>setModal(null)} onSave={save}/>}
  </div>
}

function BeltGradingTable({title, records, canManage, onEdit, onDelete}) {
  return <section className="card overflow-hidden">
    <div className="border-b px-5 py-4"><h2 className="font-bold">{title}</h2></div>
    {records.length > 0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Student','Grading date','Current belt','Target belt','Awarded belt','Result','Grading fee','Payment status',...(canManage?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{records.map(record=><tr key={record.grading_id} className="hover:bg-slate-50">
        <td className="px-5 py-3 font-medium">{record.student_name}</td>
        <td className="whitespace-nowrap px-5 py-3">{record.grading_date}</td>
        <td className="px-5 py-3">{record.previous_belt}</td>
        <td className="px-5 py-3">{record.target_belt}</td>
        <td className="px-5 py-3">{record.awarded_belt || '-'}</td>
        <td className="px-5 py-3">{record.result}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(record.grading_fee)}</td>
        <td className="px-5 py-3">{record.fee_status==='Pending' ? 'Not paid' : record.fee_status}</td>
        {canManage && <td className="px-5 py-3"><div className="flex gap-3">
          <button type="button" onClick={()=>onEdit(record)} className="text-slate-600 hover:text-crimson" aria-label={`Edit ${record.student_name} grading`}><Pencil size={17}/></button>
          <button type="button" onClick={()=>onDelete(record)} className="text-slate-400 hover:text-crimson" aria-label={`Delete ${record.student_name} grading`}><Trash2 size={17}/></button>
        </div></td>}
      </tr>)}</tbody>
    </table></div> : <p className="py-10 text-center text-slate-400">No grading records</p>}
  </section>
}

function BeltGradingModal({record, students, saving, onClose, onSave}) {
  const initialStudent = students.find(student=>student.student_id===record.student_id)
  const [data, setData] = useState({
    grading_id:record.grading_id || '',
    student_id:record.student_id || '',
    grading_date:record.grading_date || localDate(),
    previous_belt:record.previous_belt || initialStudent?.belt_rank || '',
    target_belt:record.target_belt || '',
    awarded_belt:record.awarded_belt || record.target_belt || '',
    result:record.result || 'Scheduled',
    grading_fee:record.grading_fee ?? '',
    fee_status:record.fee_status || 'Pending'
  })
  const update = (key, value) => setData(current => ({...current,[key]:value}))
  return <ModalFrame title={`${record.grading_id ? 'Edit' : 'Schedule'} belt grading`} onClose={onClose}>
    <form onSubmit={event=>{event.preventDefault();if(!saving)onSave(data)}}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label sm:col-span-2">Student<select className="input mt-1" value={data.student_id} onChange={event=>{const student=students.find(item=>item.student_id===event.target.value);setData(current=>({...current,student_id:event.target.value,previous_belt:student?.belt_rank||''}))}} required>
          <option value="">Select student</option>{students.map(student=><option key={student.student_id} value={student.student_id}>{student.name} ({student.student_id})</option>)}
        </select></label>
        <label className="label">Grading date<input className="input mt-1" type="date" value={data.grading_date} onChange={event=>update('grading_date',event.target.value)} required/></label>
        <label className="label">Result<select className="input mt-1" value={data.result} onChange={event=>update('result',event.target.value)}><option value="Scheduled">Scheduled</option><option value="Passed">Passed</option><option value="Failed">Failed</option></select></label>
        <label className="label">Current belt<input className="input mt-1" value={data.previous_belt} onChange={event=>update('previous_belt',event.target.value)} required/></label>
        <label className="label">Target belt<input className="input mt-1" value={data.target_belt} onChange={event=>{update('target_belt',event.target.value);if(data.result==='Passed'&&!data.awarded_belt)update('awarded_belt',event.target.value)}} required/></label>
        {data.result==='Passed' && <label className="label sm:col-span-2">Awarded belt<input className="input mt-1" value={data.awarded_belt} onChange={event=>update('awarded_belt',event.target.value)} required/></label>}
        <label className="label">Belt-grading fee<input className="input mt-1" type="number" min="0" step="0.01" value={data.grading_fee} onChange={event=>update('grading_fee',event.target.value)} required/></label>
        <label className="label">Payment status<select className="input mt-1" value={data.fee_status} onChange={event=>update('fee_status',event.target.value)}><option value="Pending">Not paid</option><option value="Paid">Paid</option></select></label>
      </div>
      <FormActions onClose={onClose} saving={saving}/>
    </form>
  </ModalFrame>
}

function LoadingCard({label}) {
  return <section className="card flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin"/>{label}</section>
}

function LoadErrorCard({message}) {
  return <section role="alert" className="card py-8 text-center text-sm text-red-700">Could not load records: {message}</section>
}

function ModalFrame({title, onClose, children}) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" onMouseDown={event=>event.target===event.currentTarget&&onClose()}>
    <section className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
      <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button type="button" onClick={onClose} className="text-2xl text-slate-400" aria-label="Close">×</button></div>
      {children}
    </section>
  </div>
}

function FormActions({onClose, saving}) {
  return <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} disabled={saving} className="btn-secondary">Cancel</button><button className="btn-primary" disabled={saving}>{saving?'Saving...':'Save'}</button></div>
}
