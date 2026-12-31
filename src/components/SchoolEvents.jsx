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

const TOURNAMENT_CATEGORIES = ['Kata','Kumite','Team Kata','Team Kumite']
const CATEGORY_PRICE_FIELDS = {
  Kata:'kata_fee',
  Kumite:'kumite_fee',
  'Team Kata':'team_kata_fee',
  'Team Kumite':'team_kumite_fee'
}
const TEAM_PARTICIPANT_FIELDS = {
  'Team Kata':'team_kata_participants',
  'Team Kumite':'team_kumite_participants'
}

function tournamentFee(tournament, category) {
  const fee=tournament?.[CATEGORY_PRICE_FIELDS[category]]
  return fee!=='' && fee!==null && fee!==undefined ? fee : tournament?.tournament_fee
}

export function TournamentsPage({students = [], canManage = false, canManageFees = false, canRegister = false}) {
  const [tournaments, setTournaments] = useState([])
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [eventModal, setEventModal] = useState(null)
  const [feeModal, setFeeModal] = useState(null)
  const [registrationModal, setRegistrationModal] = useState(null)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [tournamentResult, registrationResult] = await Promise.all([
        api.get('tournaments'),
        api.get('tournamentRegistrations')
      ])
      setTournaments(tournamentResult.data || [])
      setRegistrations(registrationResult.data || [])
    } catch (error) {
      setLoadError(error.message)
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const saveTournament = async data => {
    if (saving) return
    setSaving(true)
    try {
      await api.post('saveTournament', data)
      toast.success('Tournament saved')
      setEventModal(null)
      await load()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }
  const saveRegistration = async data => {
    if (saving) return
    setSaving(true)
    try {
      await api.post('saveTournamentRegistration', data)
      toast.success('Tournament registration saved')
      setRegistrationModal(null)
      await load()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }
  const saveFees = async data => {
    if (saving) return
    setSaving(true)
    try {
      await api.post('saveTournamentFees', data)
      toast.success('Tournament brochure saved')
      setFeeModal(null)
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
  const removeRegistration = async record => {
    if (!confirm(`Remove ${record.student_name} from ${record.tournament_name}?`)) return
    try {
      await api.post('deleteTournamentRegistration', {registration_id:record.registration_id})
      toast.success('Tournament registration removed')
      await load()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const today = localDate()
  const upcoming = tournaments.filter(tournament => tournament.event_date >= today)
  const history = tournaments.filter(tournament => tournament.event_date < today)
  return <div className="space-y-6">
    {canManage && <div className="flex justify-end"><button type="button" onClick={() => setEventModal({})} className="btn-primary"><Plus size={17}/>Add tournament</button></div>}
    {loading
      ? <LoadingCard label="Loading tournaments..."/>
      : loadError ? <LoadErrorCard message={loadError}/>
      : <>
        <TournamentTable title="Upcoming tournaments" records={upcoming} registrations={registrations} canManage={canManage} canManageFees={canManageFees} canRegister={canRegister} onEdit={setEventModal} onDelete={remove} onRegister={tournament=>setRegistrationModal({tournament})} onManageFees={setFeeModal}/>
        {history.length > 0 && <TournamentTable title="Tournament history" records={history} registrations={registrations} canManage={canManage} canManageFees={canManageFees} canRegister={canRegister} onEdit={setEventModal} onDelete={remove} onRegister={tournament=>setRegistrationModal({tournament})} onManageFees={setFeeModal}/>}
        <TournamentBrochureTable tournaments={tournaments} canManage={canManageFees} onManageFees={setFeeModal}/>
        <TournamentRegistrationTable
          title="Student tournament registrations"
          records={registrations}
          canRegister={canRegister}
          onEdit={record=>setRegistrationModal({tournament:tournaments.find(item=>item.tournament_id===record.tournament_id),record})}
          onDelete={removeRegistration}
        />
      </>}
    {eventModal && <TournamentModal tournament={eventModal} saving={saving} onClose={() => setEventModal(null)} onSave={saveTournament}/>}
    {feeModal && <TournamentFeeModal tournament={feeModal} saving={saving} onClose={()=>setFeeModal(null)} onSave={saveFees}/>}
    {registrationModal && <TournamentRegistrationModal
      tournament={registrationModal.tournament}
      record={registrationModal.record || {}}
      tournaments={tournaments}
      students={students}
      saving={saving}
      onClose={()=>setRegistrationModal(null)}
      onSave={saveRegistration}
    />}
  </div>
}

function TournamentTable({title, records, registrations, canManage, canManageFees, canRegister, onEdit, onDelete, onRegister, onManageFees}) {
  return <section className="card overflow-hidden">
    <div className="border-b px-5 py-4"><h2 className="font-bold">{title}</h2></div>
    {records.length > 0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Tournament','Date','Location','Registration deadline','Travel fee',...(canManage||canManageFees||canRegister?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{records.map(tournament=><tr key={tournament.tournament_id} className="hover:bg-slate-50">
        <td className="px-5 py-3 font-medium">{tournament.name}</td>
        <td className="whitespace-nowrap px-5 py-3">{tournament.event_date}</td>
        <td className="px-5 py-3">{tournament.location}</td>
        <td className="whitespace-nowrap px-5 py-3">{tournament.registration_deadline}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(tournament.travel_fee)}</td>
        {(canManage||canManageFees||canRegister) && <td className="px-5 py-3"><div className="flex gap-3">
          {canRegister && tournament.registration_deadline>=localDate() && <button type="button" onClick={()=>onRegister(tournament)} className="text-crimson hover:text-red-800" aria-label={`Register a student for ${tournament.name}`}>Register</button>}
          {canManageFees && <button type="button" onClick={()=>onManageFees(tournament)} className="text-crimson hover:text-red-800">Fees</button>}
          {canManage && <button type="button" onClick={() => onEdit(tournament)} className="text-slate-600 hover:text-crimson" aria-label={`Edit ${tournament.name}`}><Pencil size={17}/></button>}
          {canManage && <button type="button" onClick={() => onDelete(tournament)} disabled={registrations.some(record=>record.tournament_id===tournament.tournament_id)} className="text-slate-400 hover:text-crimson disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Delete ${tournament.name}`} title={registrations.some(record=>record.tournament_id===tournament.tournament_id)?'Remove student registrations first':''}><Trash2 size={17}/></button>}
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
        <label className="label">Travel fee (optional)<input className="input mt-1" type="number" min="0" step="0.01" value={data.travel_fee} onChange={event=>update('travel_fee',event.target.value)}/></label>
      </div>
      <FormActions onClose={onClose} saving={saving}/>
    </form>
  </ModalFrame>
}

function TournamentBrochureTable({tournaments, canManage, onManageFees}) {
  return <section className="card overflow-hidden">
    <div className="border-b px-5 py-4"><h2 className="font-bold">Tournament fee brochure</h2></div>
    {tournaments.length>0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Tournament','Kata fee / student','Kumite fee / student','Team Kata fee / student','Team Kata participants','Team Kumite fee / student','Team Kumite participants',...(canManage?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{tournaments.map(tournament=><tr key={tournament.tournament_id} className="hover:bg-slate-50">
        <td className="px-5 py-3 font-medium">{tournament.name}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(tournamentFee(tournament,'Kata'))}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(tournamentFee(tournament,'Kumite'))}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(tournamentFee(tournament,'Team Kata'))}</td>
        <td className="px-5 py-3">{tournament.team_kata_participants || '-'}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(tournamentFee(tournament,'Team Kumite'))}</td>
        <td className="px-5 py-3">{tournament.team_kumite_participants || '-'}</td>
        {canManage&&<td className="px-5 py-3"><button type="button" onClick={()=>onManageFees(tournament)} className="text-crimson hover:text-red-800">Edit fees</button></td>}
      </tr>)}</tbody>
    </table></div> : <p className="py-10 text-center text-slate-400">Add a tournament to create its fee brochure</p>}
  </section>
}

function TournamentFeeModal({tournament, saving, onClose, onSave}) {
  const [data,setData] = useState({
    tournament_id:tournament.tournament_id,
    kata_fee:tournamentFee(tournament,'Kata') ?? '',
    kumite_fee:tournamentFee(tournament,'Kumite') ?? '',
    team_kata_fee:tournamentFee(tournament,'Team Kata') ?? '',
    team_kata_participants:tournament.team_kata_participants || '',
    team_kumite_fee:tournamentFee(tournament,'Team Kumite') ?? '',
    team_kumite_participants:tournament.team_kumite_participants || ''
  })
  const update=(key,value)=>setData(current=>({...current,[key]:value}))
  return <ModalFrame title={`${tournament.name} tournament fee brochure`} onClose={onClose}>
    <form onSubmit={event=>{event.preventDefault();if(!saving)onSave(data)}}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label">Kata fee per student<input className="input mt-1" type="number" min="0" step="0.01" value={data.kata_fee} onChange={event=>update('kata_fee',event.target.value)} required/></label>
        <label className="label">Kumite fee per student<input className="input mt-1" type="number" min="0" step="0.01" value={data.kumite_fee} onChange={event=>update('kumite_fee',event.target.value)} required/></label>
        <label className="label">Team Kata fee per participant<input className="input mt-1" type="number" min="0" step="0.01" value={data.team_kata_fee} onChange={event=>update('team_kata_fee',event.target.value)} required/></label>
        <label className="label">Team Kata participants per team<input className="input mt-1" type="number" min="1" step="1" value={data.team_kata_participants} onChange={event=>update('team_kata_participants',event.target.value)} required/></label>
        <label className="label">Team Kumite fee per participant<input className="input mt-1" type="number" min="0" step="0.01" value={data.team_kumite_fee} onChange={event=>update('team_kumite_fee',event.target.value)} required/></label>
        <label className="label">Team Kumite participants per team<input className="input mt-1" type="number" min="1" step="1" value={data.team_kumite_participants} onChange={event=>update('team_kumite_participants',event.target.value)} required/></label>
      </div>
      <FormActions onClose={onClose} saving={saving}/>
    </form>
  </ModalFrame>
}

function TournamentRegistrationTable({title, records, canRegister, onEdit, onDelete}) {
  return <section className="card overflow-hidden">
    <div className="border-b px-5 py-4"><h2 className="font-bold">{title}</h2></div>
    {records.length>0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Student','Branch','Tournament','Date','Location','Categories','Event fees','Travel fee','Total','Payment',...(canRegister?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{records.map(record=><tr key={record.registration_id} className="hover:bg-slate-50">
        <td className="px-5 py-3 font-medium">{record.student_name}</td><td className="px-5 py-3">{record.branch_name}</td>
        <td className="px-5 py-3">{record.tournament_name}</td><td className="whitespace-nowrap px-5 py-3">{record.event_date}</td>
        <td className="px-5 py-3">{record.location}</td><td className="px-5 py-3">{(record.categories || []).join(', ')}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(record.event_fee)}</td><td className="whitespace-nowrap px-5 py-3">{money(record.travel_fee)}</td>
        <td className="whitespace-nowrap px-5 py-3 font-semibold">{money(record.total_fee)}</td><td className="px-5 py-3">{record.fee_status==='Pending'?'Not paid':record.fee_status}</td>
        {canRegister&&<td className="px-5 py-3"><div className="flex gap-3">
          <button type="button" onClick={()=>onEdit(record)} className="text-slate-600 hover:text-crimson" aria-label={`Edit ${record.student_name} tournament registration`}><Pencil size={17}/></button>
          <button type="button" onClick={()=>onDelete(record)} className="text-slate-400 hover:text-crimson" aria-label={`Remove ${record.student_name} tournament registration`}><Trash2 size={17}/></button>
        </div></td>}
      </tr>)}</tbody>
    </table></div> : <p className="py-10 text-center text-slate-400">No student tournament registrations</p>}
  </section>
}

function TournamentRegistrationModal({tournament, record, tournaments, students, saving, onClose, onSave}) {
  const [data,setData] = useState({
    registration_id:record.registration_id || '',
    tournament_id:record.tournament_id || tournament?.tournament_id || '',
    student_id:record.student_id || '',
    categories:record.categories || [],
    include_travel:record.include_travel || false,
    fee_status:record.fee_status || 'Pending'
  })
  const eligibleTournaments=tournaments.filter(item=>item.registration_deadline>=localDate() || item.tournament_id===data.tournament_id)
  const selectedTournament=tournaments.find(item=>item.tournament_id===data.tournament_id)
  const categoryFees=(data.categories || []).map(category=>({
    category,
    fee:tournamentFee(selectedTournament,category)
  }))
  const feesReady=categoryFees.length>0 && categoryFees.every(item=>
    item.fee!=='' && item.fee!==null && item.fee!==undefined && Number.isFinite(Number(item.fee)) && Number(item.fee)>=0
  )
  const teamCategories=data.categories.filter(category=>TEAM_PARTICIPANT_FIELDS[category])
  const teamSizesReady=teamCategories.every(category=>{
    const count=Number(selectedTournament?.[TEAM_PARTICIPANT_FIELDS[category]])
    return Number.isInteger(count) && count>0
  })
  const travelFee=selectedTournament?.travel_fee
  const travelReady=!data.include_travel || (travelFee!=='' && travelFee!==null && travelFee!==undefined && Number.isFinite(Number(travelFee)) && Number(travelFee)>=0)
  const eventTotal=feesReady ? categoryFees.reduce((total,item)=>total+Number(item.fee),0) : 0
  const total=eventTotal+(data.include_travel&&travelReady?Number(travelFee):0)
  const canSave=!!data.student_id && !!selectedTournament && feesReady && teamSizesReady && travelReady
  const toggleCategory=category=>setData(current=>({
    ...current,
    categories:current.categories.includes(category)
      ? current.categories.filter(item=>item!==category)
      : [...current.categories,category]
  }))
  return <ModalFrame title={`${record.registration_id?'Edit':'Register'} student for tournament`} onClose={onClose}>
    <form onSubmit={event=>{event.preventDefault();if(!saving&&canSave)onSave(data)}}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label sm:col-span-2">Tournament<select className="input mt-1" value={data.tournament_id} onChange={event=>setData(current=>({...current,tournament_id:event.target.value}))} disabled={!!record.registration_id} required>
          <option value="">Select tournament</option>{eligibleTournaments.map(item=><option key={item.tournament_id} value={item.tournament_id}>{item.event_date} · {item.name} · {item.location}</option>)}
        </select></label>
        <label className="label sm:col-span-2">Student<select className="input mt-1" value={data.student_id} onChange={event=>setData(current=>({...current,student_id:event.target.value}))} disabled={!!record.registration_id} required>
          <option value="">Select student</option>{students.map(item=><option key={item.student_id} value={item.student_id}>{item.name} ({item.student_id})</option>)}
        </select></label>
        <fieldset className="sm:col-span-2">
          <legend className="label mb-2">Tournament categories</legend>
          <div className="grid gap-3 sm:grid-cols-2">{TOURNAMENT_CATEGORIES.map(category=>{
            const fee=tournamentFee(selectedTournament,category)
            const participantField=TEAM_PARTICIPANT_FIELDS[category]
            const participants=participantField ? selectedTournament?.[participantField] : ''
            return <label key={category} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <span className="flex items-center gap-2"><input type="checkbox" checked={data.categories.includes(category)} onChange={()=>toggleCategory(category)}/>{category}</span>
              <span className="text-right text-slate-500">{money(fee)}{participantField&&<span className="block text-xs">{participants?`${participants} participants/team`:'team size not set'}</span>}</span>
            </label>
          })}</div>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="label mb-2">Travel fee</legend>
          <div className="flex gap-5">
            {[['false','No'],['true','Yes']].map(([value,label])=><label key={value} className="flex items-center gap-2 text-sm"><input type="radio" name="include-travel" checked={String(data.include_travel)===value} onChange={()=>setData(current=>({...current,include_travel:value==='true'}))}/>{label}</label>)}
            <span className="text-sm text-slate-500">{money(selectedTournament?.travel_fee)}</span>
          </div>
        </fieldset>
        <div className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">
          <p>Event fees: {feesReady?money(eventTotal):'Select categories with configured fees'}</p>
          <p>Travel fee: {data.include_travel&&travelReady?money(travelFee):money(0)}</p>
          <p className="mt-1 font-bold">Total fees: {canSave?money(total):'-'}</p>
        </div>
        <label className="label">Payment status<select className="input mt-1" value={data.fee_status} onChange={event=>setData(current=>({...current,fee_status:event.target.value}))}><option value="Pending">Not paid</option><option value="Paid">Paid</option></select></label>
      </div>
      {!canSave&&<p role="alert" className="mt-3 text-sm text-red-700">{!data.categories.length?'Select at least one tournament category.':!feesReady?'Set a valid fee for each selected category in the tournament brochure.':!teamSizesReady?'Set the fixed team participant count in the tournament brochure.':!travelReady?'Set a valid tournament travel fee.':'Select a student and tournament.'}</p>}
      <FormActions onClose={onClose} saving={saving} saveDisabled={!canSave}/>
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

function FormActions({onClose, saving, saveDisabled = false}) {
  return <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} disabled={saving} className="btn-secondary">Cancel</button><button className="btn-primary" disabled={saving||saveDisabled}>{saving?'Saving...':'Save'}</button></div>
}
