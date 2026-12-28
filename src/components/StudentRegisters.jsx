import { useEffect, useState } from 'react'
import { Download, LoaderCircle, Save } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../services/api'
import { downloadCsv } from '../services/studentExports'

function currentDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function currentMonth() {
  return currentDate().slice(0, 7)
}

function branchLabel(student, branches, branchName) {
  return branches.find(branch => branch.branch_id === student.branch_id)?.branch_name || branchName || '-'
}

export function AttendanceRegister({students, branches = [], branchName = ''}) {
  const [attendanceDate, setAttendanceDate] = useState(currentDate)
  const [statuses, setStatuses] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setStatuses({})
    setLoadError('')
    if (!attendanceDate) {
      setLoadError('Select an attendance date to load the register.')
      setLoading(false)
      return () => { active = false }
    }
    api.get('dailyAttendance', {attendance_date:attendanceDate})
      .then(result => {
        if (!active) return
        const existing = new Map((result.data || []).map(record => [record.student_id, record.attendance_status]))
        setStatuses(Object.fromEntries(students.map(student => [student.student_id, existing.get(student.student_id) || ''])))
      })
      .catch(error => {
        if (active) {
          setLoadError(error.message)
          toast.error(error.message)
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [attendanceDate, students])

  const allMarked = !loadError && students.length > 0 && students.every(student => ['Present','Absent','Leave'].includes(statuses[student.student_id]))
  const markEveryonePresent = () => setStatuses(Object.fromEntries(students.map(student => [student.student_id, 'Present'])))
  const exportCsv = () => downloadCsv(
    ['Attendance Date','Student ID','Student Name','Mobile','Belt Rank','Branch','Status'],
    students.map(student=>[
      attendanceDate,student.student_id,student.name,student.phone,student.belt_rank,
      branchLabel(student,branches,branchName),statuses[student.student_id] || ''
    ]),
    `vkm-attendance-${attendanceDate}.csv`
  )

  const save = async () => {
    if (!allMarked) return
    setSaving(true)
    try {
      await api.post('saveDailyAttendance', {
        attendance_date:attendanceDate,
        records:students.map(student => ({student_id:student.student_id,attendance_status:statuses[student.student_id]}))
      })
      toast.success('Daily attendance saved')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }

  return <section className="card overflow-hidden">
    <div className="flex flex-wrap items-end justify-between gap-3 border-b px-5 py-4">
      <label className="label w-full max-w-xs">Attendance date<input className="input mt-1" type="date" value={attendanceDate} onChange={event => setAttendanceDate(event.target.value)} required/></label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={exportCsv} disabled={!students.length || loading || saving || !!loadError} className="btn-secondary disabled:opacity-50"><Download size={17}/>Excel CSV</button>
        <button type="button" onClick={markEveryonePresent} disabled={!students.length || loading || saving || !!loadError} className="btn-secondary disabled:opacity-50">Mark all Present</button>
        <button type="button" onClick={save} disabled={!allMarked || loading || saving || !!loadError} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? <LoaderCircle size={17} className="animate-spin"/> : <Save size={17}/>}
          {saving ? 'Saving...' : `Save attendance (${students.length})`}
        </button>
      </div>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Student','Mobile','Belt Rank','Branch','Attendance'].map(header => <th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
        <tbody className="divide-y">
          {students.map(student => <tr key={student.student_id} className="hover:bg-slate-50">
            <td className="px-5 py-3"><span className="block font-medium">{student.name}</span><span className="text-xs text-slate-500">{student.student_id}</span></td>
            <td className="px-5 py-3">{student.phone}</td>
            <td className="px-5 py-3">{student.belt_rank || '-'}</td>
            <td className="px-5 py-3">{branchLabel(student, branches, branchName)}</td>
            <td className="px-5 py-3"><select className="input min-w-36" value={statuses[student.student_id] || ''} onChange={event => setStatuses(current => ({...current,[student.student_id]:event.target.value}))} aria-label={`Attendance for ${student.name}`} disabled={loading || saving || !!loadError}>
              <option value="">Select status</option><option value="Present">Present</option><option value="Absent">Absent</option><option value="Leave">Leave</option>
            </select></td>
          </tr>)}
        </tbody>
      </table>
      {loading ? <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin"/>Loading attendance...</div> : loadError ? <p role="alert" className="py-8 text-center text-sm text-red-700">{loadError}</p> : students.length === 0 ? <p className="py-10 text-center text-slate-400">No students found</p> : null}
    </div>
  </section>
}

export function MonthlyFeesRegister({students, branches = [], branchName = '', onSaved}) {
  const initialMonth = currentMonth()
  const [selectedMonth, setSelectedMonth] = useState(initialMonth.slice(5))
  const [selectedYear, setSelectedYear] = useState(initialMonth.slice(0, 4))
  const [drafts, setDrafts] = useState({})
  const [savedStatuses, setSavedStatuses] = useState({})
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const month = `${selectedYear}-${selectedMonth}`
  const currentYear = new Date().getFullYear()
  const years = Array.from({length:26},(_,index)=>String(currentYear + 5 - index))
  const months = [
    ['01','January'],['02','February'],['03','March'],['04','April'],
    ['05','May'],['06','June'],['07','July'],['08','August'],
    ['09','September'],['10','October'],['11','November'],['12','December']
  ]

  useEffect(() => {
    let active = true
    setLoading(true)
    setDrafts({})
    setSavedStatuses({})
    setLoadError('')
    api.get('fees', {month_year:month})
      .then(result => {
        if (!active) return
        const existing = new Map((result.data || []).map(record => [record.student_id, record]))
        const nextDrafts = Object.fromEntries(students.map(student => {
          const record = existing.get(student.student_id)
          return [student.student_id, {
            fee_amount:record ? String(record.fee_amount) : '',
            fee_status:record?.fee_status || 'Pending'
          }]
        }))
        setDrafts(nextDrafts)
        setSavedStatuses(Object.fromEntries(students.map(student=>[
          student.student_id,
          existing.get(student.student_id)?.fee_status || 'Pending'
        ])))
      })
      .catch(error => {
        if (active) {
          setLoadError(error.message)
          toast.error(error.message)
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [month, students])

  const visibleStudents = students.filter(student=>
    statusFilter==='all' || (savedStatuses[student.student_id] || 'Pending')===statusFilter
  )
  const visibleAmountsEntered = !loadError && visibleStudents.length > 0 && visibleStudents.every(student=>{
    const amount = drafts[student.student_id]?.fee_amount
    return amount!==undefined && amount!=='' && Number.isFinite(Number(amount)) && Number(amount)>=0
  })

  const updateDraft = (studentId, key, value) => setDrafts(current => ({
    ...current,
    [studentId]:{...current[studentId], [key]:value}
  }))
  const exportCsv = () => downloadCsv(
    ['Month','Year','Student ID','Student Name','Mobile','Belt Rank','Branch','Amount','Payment Status'],
    visibleStudents.map(student=>[
      months.find(([value])=>value===selectedMonth)?.[1] || selectedMonth,
      selectedYear,student.student_id,student.name,student.phone,student.belt_rank,
      branchLabel(student,branches,branchName),drafts[student.student_id]?.fee_amount ?? '',
      drafts[student.student_id]?.fee_status==='Paid' ? 'Paid' : 'Not paid'
    ]),
    `vkm-fees-${month}.csv`
  )

  const save = async () => {
    if (!visibleAmountsEntered) return
    setSaving(true)
    try {
      await api.post('saveMonthlyFees', {
        month_year:month,
        records:visibleStudents.map(student => ({
          student_id:student.student_id,
          fee_amount:drafts[student.student_id].fee_amount,
          fee_status:drafts[student.student_id].fee_status
        }))
      })
      setSavedStatuses(current=>({
        ...current,
        ...Object.fromEntries(visibleStudents.map(student=>[
          student.student_id,drafts[student.student_id].fee_status
        ]))
      }))
      toast.success('Monthly fees saved')
      if (onSaved) await onSaved()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }

  return <section className="card overflow-hidden">
    <div className="flex flex-wrap items-end justify-between gap-3 border-b px-5 py-4">
      <div className="grid w-full gap-3 sm:grid-cols-3 sm:items-end lg:w-auto">
        <label className="label">Month<select className="input mt-1" value={selectedMonth} onChange={event=>setSelectedMonth(event.target.value)} required>{months.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label className="label">Year<select className="input mt-1" value={selectedYear} onChange={event=>setSelectedYear(event.target.value)} required>{years.map(year=><option key={year} value={year}>{year}</option>)}</select></label>
        <label className="label">Filter by status<select className="input mt-1" value={statusFilter} onChange={event=>setStatusFilter(event.target.value)}><option value="all">Select all</option><option value="Paid">Paid</option><option value="Pending">Not paid</option></select></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={exportCsv} disabled={!visibleStudents.length || loading || !!loadError} className="btn-secondary disabled:opacity-50"><Download size={17}/>Excel CSV</button>
        <button type="button" onClick={save} disabled={!visibleAmountsEntered || loading || saving || !!loadError} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? <LoaderCircle size={17} className="animate-spin"/> : <Save size={17}/>}
          {saving ? 'Saving...' : `Save fees (${visibleStudents.length})`}
        </button>
      </div>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Student','Mobile','Belt Rank','Branch','Amount','Payment status'].map(header => <th key={header} className="px-5 py-3">{header}</th>)}</tr></thead>
        <tbody className="divide-y">
          {visibleStudents.map(student => <tr key={student.student_id} className="hover:bg-slate-50">
            <td className="px-5 py-3"><span className="block font-medium">{student.name}</span><span className="text-xs text-slate-500">{student.student_id}</span></td>
            <td className="px-5 py-3">{student.phone}</td>
            <td className="px-5 py-3">{student.belt_rank || '-'}</td>
            <td className="px-5 py-3">{branchLabel(student, branches, branchName)}</td>
            <td className="px-5 py-3"><input className="input w-36" type="number" min="0" step="0.01" value={drafts[student.student_id]?.fee_amount ?? ''} onChange={event => updateDraft(student.student_id,'fee_amount',event.target.value)} aria-label={`Fee amount for ${student.name}`} disabled={loading || saving || !!loadError} required/></td>
            <td className="px-5 py-3"><select className="input min-w-36" value={drafts[student.student_id]?.fee_status || 'Pending'} onChange={event => updateDraft(student.student_id,'fee_status',event.target.value)} aria-label={`Payment status for ${student.name}`} disabled={loading || saving || !!loadError}>
              <option value="Paid">Paid</option><option value="Pending">Not paid</option>
            </select></td>
          </tr>)}
        </tbody>
      </table>
      {loading ? <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin"/>Loading fees...</div> : loadError ? <p role="alert" className="py-8 text-center text-sm text-red-700">{loadError}</p> : visibleStudents.length === 0 ? <p className="py-10 text-center text-slate-400">{students.length ? 'No students match this payment status' : 'No students found'}</p> : null}
    </div>
  </section>
}
