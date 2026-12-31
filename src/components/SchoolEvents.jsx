import { useEffect, useState } from 'react'
import { LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'
import ReportExportButtons from './ReportExportButtons'
import TableFilter from './TableFilter'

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

export function TournamentsPage({students = [], canManage = false, canRegister = false}) {
  const [tournaments, setTournaments] = useState([])
  const [brochures, setBrochures] = useState([])
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [eventModal, setEventModal] = useState(null)
  const [registrationModal, setRegistrationModal] = useState(null)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [tournamentResult, brochureResult, registrationResult] = await Promise.all([
        api.get('tournaments'),
        api.get('tournamentBrochures'),
        api.get('tournamentRegistrations')
      ])
      setTournaments(tournamentResult.data || [])
      setBrochures(brochureResult.data || [])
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
  const canExport = canManage || canRegister
  return <div className="space-y-6">
    {canManage && <div className="flex justify-end"><button type="button" onClick={() => setEventModal({})} className="btn-primary"><Plus size={17}/>Add tournament</button></div>}
    {loading
      ? <LoadingCard label="Loading tournaments..."/>
      : loadError ? <LoadErrorCard message={loadError}/>
      : <>
        <TournamentTable title="Upcoming tournaments" records={upcoming} registrations={registrations} canManage={canManage} canRegister={canRegister} canExport={canExport} onEdit={setEventModal} onDelete={remove} onRegister={tournament=>setRegistrationModal({tournament})}/>
        {history.length > 0 && <TournamentTable title="Tournament history" records={history} registrations={registrations} canManage={canManage} canRegister={canRegister} canExport={canExport} onEdit={setEventModal} onDelete={remove} onRegister={tournament=>setRegistrationModal({tournament})}/>}
        <TournamentRegistrationTable
          title="Student tournament registrations"
          records={registrations}
          canRegister={canRegister}
          canExport={canExport}
          onEdit={record=>setRegistrationModal({tournament:tournaments.find(item=>item.tournament_id===record.tournament_id),record})}
          onDelete={removeRegistration}
        />
      </>}
    {eventModal && <TournamentModal tournament={eventModal} saving={saving} onClose={() => setEventModal(null)} onSave={saveTournament}/>}
    {registrationModal && <TournamentRegistrationModal
      tournament={registrationModal.tournament}
      record={registrationModal.record || {}}
      tournaments={tournaments}
      brochures={brochures}
      students={students}
      saving={saving}
      onClose={()=>setRegistrationModal(null)}
      onSave={saveRegistration}
    />}
  </div>
}

export function TournamentBrochurePage({branches = [], branch = null, isAdmin = false, canManage = false}) {
  const [tournaments, setTournaments] = useState([])
  const [brochures, setBrochures] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [tournamentResult, brochureResult] = await Promise.all([
        api.get('tournaments'),
        api.get('tournamentBrochures')
      ])
      setTournaments(tournamentResult.data || [])
      setBrochures(brochureResult.data || [])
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
      await api.post('saveTournamentBrochure', data)
      toast.success('Tournament brochure saved')
      await load()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingCard label="Loading tournament fee brochures..."/>
  if (loadError) return <LoadErrorCard message={loadError}/>
  return <TournamentBrochureSection
    tournaments={tournaments}
    brochures={brochures}
    branches={branches}
    branch={branch}
    isAdmin={isAdmin}
    canManage={canManage}
    canExport={canManage}
    saving={saving}
    onSave={save}
  />
}

function TournamentTable({title, records, registrations, canManage, canRegister, canExport, onEdit, onDelete, onRegister}) {
  const [search,setSearch]=useState('')
  const filteredRecords=records.filter(tournament =>
    [tournament.name,tournament.event_date,tournament.location,tournament.registration_deadline,tournament.travel_fee].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  )
  const exportRows=filteredRecords.map(tournament=>[
    tournament.name,tournament.event_date,tournament.location,tournament.registration_deadline,money(tournament.travel_fee)
  ])
  return <section className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"><h2 className="font-bold">{title}</h2>{canExport && <ReportExportButtons title={title} filename={`vkm-${title}`} headings={['Tournament','Date','Location','Registration deadline','Travel fee']} rows={exportRows}/>}</div>
    <TableFilter search={search} onSearch={setSearch} placeholder="Search tournaments..." resultCount={filteredRecords.length} totalCount={records.length}/>
    {filteredRecords.length > 0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Tournament','Date','Location','Registration deadline','Travel fee',...(canManage||canRegister?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{filteredRecords.map(tournament=><tr key={tournament.tournament_id} className="hover:bg-slate-50">
        <td className="px-5 py-3 font-medium">{tournament.name}</td>
        <td className="whitespace-nowrap px-5 py-3">{tournament.event_date}</td>
        <td className="px-5 py-3">{tournament.location}</td>
        <td className="whitespace-nowrap px-5 py-3">{tournament.registration_deadline}</td>
        <td className="whitespace-nowrap px-5 py-3">{money(tournament.travel_fee)}</td>
        {(canManage||canRegister) && <td className="px-5 py-3"><div className="flex gap-3">
          {canRegister && tournament.registration_deadline>=localDate() && <button type="button" onClick={()=>onRegister(tournament)} className="text-crimson hover:text-red-800" aria-label={`Register a student for ${tournament.name}`}>Register</button>}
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

function TournamentBrochureSection({tournaments, brochures, branches, branch, isAdmin, canManage, canExport, saving, onSave}) {
  const [selectedTournamentId,setSelectedTournamentId]=useState('')
  const [selectedBranchId,setSelectedBranchId]=useState('')
  const [draft,setDraft]=useState(null)
  const selectedTournament=tournaments.find(item=>item.tournament_id===selectedTournamentId)
  const activeBranchId=isAdmin ? selectedBranchId : branch?.branch_id || ''
  const activeBranch=isAdmin ? branches.find(item=>item.branch_id===activeBranchId) : branch
  const hasBrochure=brochures.some(item=>
    item.tournament_id===selectedTournamentId && item.branch_id===activeBranchId
  )
  const brochureExportRows=draft ? [
    ['Kata',draft.kata_fee,'Per student',''],
    ['Kumite',draft.kumite_fee,'Per student',''],
    ['Team Kata',draft.team_kata_fee,'Per participant',draft.team_kata_participants],
    ['Team Kumite',draft.team_kumite_fee,'Per participant',draft.team_kumite_participants]
  ].map(([category,fee,unit,participants])=>[
    selectedTournament?.name || '',activeBranch?.branch_name || '',category,fee,unit,participants
  ]) : []

  useEffect(()=>{
    if (!tournaments.some(item=>item.tournament_id===selectedTournamentId)) {
      setSelectedTournamentId(tournaments[0]?.tournament_id || '')
    }
  },[tournaments,selectedTournamentId])
  useEffect(()=>{
    if (isAdmin) {
      if (!branches.some(item=>item.branch_id===selectedBranchId)) setSelectedBranchId(branches[0]?.branch_id || '')
    } else if (branch?.branch_id!==selectedBranchId) {
      setSelectedBranchId(branch?.branch_id || '')
    }
  },[isAdmin,branches,branch,selectedBranchId])
  useEffect(()=>{
    if (!selectedTournament || !activeBranchId) {
      setDraft(null)
      return
    }
    const saved=brochures.find(item=>
      item.tournament_id===selectedTournament.tournament_id && item.branch_id===activeBranchId
    )
    setDraft({
      brochure_id:saved?.brochure_id || '',
      tournament_id:selectedTournament.tournament_id,
      branch_id:activeBranchId,
      kata_fee:saved?.kata_fee ?? '',
      kumite_fee:saved?.kumite_fee ?? '',
      team_kata_fee:saved?.team_kata_fee ?? '',
      team_kata_participants:saved?.team_kata_participants ?? '',
      team_kumite_fee:saved?.team_kumite_fee ?? '',
      team_kumite_participants:saved?.team_kumite_participants ?? ''
    })
  },[brochures,selectedTournament,activeBranchId])
  const update=(key,value)=>setDraft(current=>({...current,[key]:value}))

  return <section className="card space-y-4 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Tournament fee brochure</h2><p className="mt-1 text-sm text-slate-500">Choose a tournament and branch to view its fee structure.</p></div>{canExport && <ReportExportButtons title={`Tournament fee brochure - ${selectedTournament?.name || 'Tournament'} - ${activeBranch?.branch_name || 'Branch'}`} filename={`vkm-tournament-brochure-${selectedTournament?.name || 'tournament'}-${activeBranch?.branch_name || 'branch'}`} headings={['Tournament','Branch','Category','Fee','Fee basis','Participants per team']} rows={brochureExportRows} disabled={!hasBrochure}/>}</div>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="label">Tournament<select className="input mt-1" value={selectedTournamentId} onChange={event=>setSelectedTournamentId(event.target.value)} disabled={!tournaments.length}>
        <option value="">Select tournament</option>{tournaments.map(item=><option key={item.tournament_id} value={item.tournament_id}>{item.name} · {item.event_date}</option>)}
      </select></label>
      {isAdmin
        ? <label className="label">Branch<select className="input mt-1" value={selectedBranchId} onChange={event=>setSelectedBranchId(event.target.value)} disabled={!branches.length}>
            <option value="">Select branch</option>{branches.map(item=><option key={item.branch_id} value={item.branch_id}>{item.branch_name}</option>)}
          </select></label>
        : <div className="label">Branch<div className="input mt-1 bg-slate-50">{activeBranch?.branch_name || 'Branch not selected'}</div></div>}
    </div>
    {draft && <div className="rounded-xl border border-slate-200 p-4">
      {canManage
        ? <form onSubmit={event=>{event.preventDefault();if(!saving)onSave(draft)}}>
            <div className="mb-4 text-sm font-semibold">{selectedTournament?.name} · {activeBranch?.branch_name}</div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">Kata fee per student<input className="input mt-1" type="number" min="0" step="0.01" value={draft.kata_fee} onChange={event=>update('kata_fee',event.target.value)} required/></label>
              <label className="label">Kumite fee per student<input className="input mt-1" type="number" min="0" step="0.01" value={draft.kumite_fee} onChange={event=>update('kumite_fee',event.target.value)} required/></label>
              <label className="label">Team Kata fee per participant<input className="input mt-1" type="number" min="0" step="0.01" value={draft.team_kata_fee} onChange={event=>update('team_kata_fee',event.target.value)} required/></label>
              <label className="label">Team Kata participants per team<input className="input mt-1" type="number" min="1" step="1" value={draft.team_kata_participants} onChange={event=>update('team_kata_participants',event.target.value)} required/></label>
              <label className="label">Team Kumite fee per participant<input className="input mt-1" type="number" min="0" step="0.01" value={draft.team_kumite_fee} onChange={event=>update('team_kumite_fee',event.target.value)} required/></label>
              <label className="label">Team Kumite participants per team<input className="input mt-1" type="number" min="1" step="1" value={draft.team_kumite_participants} onChange={event=>update('team_kumite_participants',event.target.value)} required/></label>
            </div>
            <div className="mt-5 flex justify-end"><button className="btn-primary" disabled={saving}>{saving?'Saving...':'Save brochure'}</button></div>
          </form>
        : !hasBrochure
          ? <p role="status" className="text-sm text-slate-500">The fee brochure has not been set up for this branch and tournament.</p>
          : <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Kata / student</dt><dd className="font-semibold">{money(draft.kata_fee)}</dd></div>
            <div><dt className="text-slate-500">Kumite / student</dt><dd className="font-semibold">{money(draft.kumite_fee)}</dd></div>
            <div><dt className="text-slate-500">Team Kata / participant</dt><dd className="font-semibold">{money(draft.team_kata_fee)} · {draft.team_kata_participants || '-'} participants per team</dd></div>
            <div><dt className="text-slate-500">Team Kumite / participant</dt><dd className="font-semibold">{money(draft.team_kumite_fee)} · {draft.team_kumite_participants || '-'} participants per team</dd></div>
          </dl>}
    </div>}
    {!draft&&<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">{!tournaments.length?'No tournaments are available.':!activeBranchId?'Select a branch to view its brochure.':'Select a tournament to view its fee structure.'}</p>}
  </section>
}

function TournamentRegistrationTable({title, records, canRegister, canExport, onEdit, onDelete}) {
  const [search,setSearch]=useState('')
  const [paymentFilter,setPaymentFilter]=useState('')
  const filteredRecords=records.filter(record =>
    (!paymentFilter || (record.fee_status==='Pending'?'Not paid':record.fee_status)===paymentFilter) &&
    [record.student_name,record.father_name,record.gender,record.branch_name,record.tournament_name,record.location,(record.categories||[]).join(' ')].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  )
  const exportRows=filteredRecords.map(record=>[
    record.student_name,record.father_name,record.gender,record.branch_name,record.date_of_birth,record.age,record.weight,
    record.tournament_name,record.event_date,record.location,(record.categories || []).join(', '),
    money(record.event_fee),money(record.travel_fee),money(record.total_fee),
    record.fee_status==='Pending'?'Not paid':record.fee_status
  ])
  return <section className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"><h2 className="font-bold">{title}</h2>{canExport && <ReportExportButtons title={title} filename="vkm-tournament-registrations" headings={['Student','Father','Gender','Branch','Date of birth','Age','Weight','Tournament','Date','Location','Categories','Event fees','Travel fee','Total','Payment']} rows={exportRows}/>}</div>
    <TableFilter search={search} onSearch={setSearch} placeholder="Search registrations..." resultCount={filteredRecords.length} totalCount={records.length}>
      <label className="label">Payment<select className="input mt-1 min-w-36" value={paymentFilter} onChange={event=>setPaymentFilter(event.target.value)}><option value="">All statuses</option><option value="Paid">Paid</option><option value="Not paid">Not paid</option></select></label>
    </TableFilter>
    {filteredRecords.length>0 ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Student','Father','Gender','Branch','Date of birth','Age','Weight','Tournament','Date','Location','Categories','Event fees','Travel fee','Total','Payment',...(canRegister?['Actions']:[])].map(header=><th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
      <tbody className="divide-y">{filteredRecords.map(record=><tr key={record.registration_id} className="hover:bg-slate-50">
        <td className="px-5 py-3 font-medium">{record.student_name}</td><td className="px-5 py-3">{record.father_name || '-'}</td><td className="px-5 py-3">{record.gender || '-'}</td><td className="px-5 py-3">{record.branch_name}</td>
        <td className="whitespace-nowrap px-5 py-3">{record.date_of_birth || '-'}</td><td className="px-5 py-3">{record.age || '-'}</td><td className="px-5 py-3">{record.weight || '-'}</td>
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

function TournamentRegistrationModal({tournament, record, tournaments, brochures, students, saving, onClose, onSave}) {
  const [data,setData] = useState({
    registration_id:record.registration_id || '',
    tournament_id:record.tournament_id || tournament?.tournament_id || '',
    student_id:record.student_id || '',
    categories:record.categories || [],
    weight:record.weight || '',
    include_travel:record.include_travel || false,
    fee_status:record.fee_status || 'Pending'
  })
  const eligibleTournaments=tournaments.filter(item=>item.registration_deadline>=localDate() || item.tournament_id===data.tournament_id)
  const selectedTournament=tournaments.find(item=>item.tournament_id===data.tournament_id)
  const selectedStudent=students.find(item=>item.student_id===data.student_id)
  const selectedBrochure=brochures.find(item=>
    item.tournament_id===data.tournament_id && item.branch_id===selectedStudent?.branch_id
  )
  const categoryFees=(data.categories || []).map(category=>({
    category,
    fee:selectedBrochure?.[CATEGORY_PRICE_FIELDS[category]]
  }))
  const feesReady=categoryFees.length>0 && categoryFees.every(item=>
    item.fee!=='' && item.fee!==null && item.fee!==undefined && Number.isFinite(Number(item.fee)) && Number(item.fee)>=0
  )
  const teamCategories=data.categories.filter(category=>TEAM_PARTICIPANT_FIELDS[category])
  const teamSizesReady=teamCategories.every(category=>{
    const count=Number(selectedBrochure?.[TEAM_PARTICIPANT_FIELDS[category]])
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
        {selectedStudent && <div className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2"><p><span className="font-medium">Father:</span> {selectedStudent.father_name || '-'}</p><p><span className="font-medium">Gender:</span> {selectedStudent.gender || '-'}</p><p><span className="font-medium">Date of birth:</span> {selectedStudent.date_of_birth || '-'}</p><p><span className="font-medium">Age:</span> {selectedStudent.age || '-'}</p></div>}
        <label className="label">Tournament weight (kg)<input className="input mt-1" type="number" min="0.1" step="0.1" value={data.weight} onChange={event=>setData(current=>({...current,weight:event.target.value}))} placeholder="Optional"/></label>
        <fieldset className="sm:col-span-2">
          <legend className="label mb-2">Tournament categories</legend>
          <div className="grid gap-3 sm:grid-cols-2">{TOURNAMENT_CATEGORIES.map(category=>{
            const fee=selectedBrochure?.[CATEGORY_PRICE_FIELDS[category]]
            const participantField=TEAM_PARTICIPANT_FIELDS[category]
            const participants=participantField ? selectedBrochure?.[participantField] : ''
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
