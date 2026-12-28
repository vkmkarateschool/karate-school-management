import { useState } from 'react'

export default function MonthlyRecordModal({type, record, students, onSave, onClose}) {
  const [data, setData] = useState({
    ...record,
    fee_status:record?.fee_status || 'Pending'
  })
  const isFee = type === 'Fee'
  const updateField = (key, value) => setData(current=>({...current,[key]:value}))

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="monthly-record-title" onMouseDown={event=>event.target===event.currentTarget&&onClose()}>
    <form onSubmit={event=>{event.preventDefault();onSave(data)}} className="card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="monthly-record-title" className="text-lg font-bold">{record ? 'Edit' : 'Add'} {isFee ? 'Monthly Fee' : 'Monthly Attendance'}</h2>
        <button type="button" onClick={onClose} className="text-2xl text-slate-400" aria-label="Close">×</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label sm:col-span-2">Student<select className="input mt-1" value={data.student_id || ''} onChange={event=>updateField('student_id',event.target.value)} required>
          <option value="">Select student</option>
          {students.map(student=><option key={student.student_id} value={student.student_id}>{student.name} ({student.student_id})</option>)}
        </select></label>
        <label className="label">Month (YYYY-MM)<input className="input mt-1" type="text" value={data.month_year || ''} onChange={event=>updateField('month_year',event.target.value)} required pattern="[0-9]{4}-(0[1-9]|1[0-2])" placeholder="2026-01"/></label>
        {isFee ? <>
          <label className="label">Fee Amount<input className="input mt-1" type="number" min="0" step="0.01" value={data.fee_amount ?? ''} onChange={event=>updateField('fee_amount',event.target.value)} required/></label>
          <label className="label">Fee Status<select className="input mt-1" value={data.fee_status} onChange={event=>updateField('fee_status',event.target.value)}><option>Pending</option><option>Paid</option></select></label>
          <label className="label">Payment Date<input className="input mt-1" type="date" value={data.payment_date || ''} onChange={event=>updateField('payment_date',event.target.value)}/></label>
        </> : <>
          <label className="label">Attendance Days<input className="input mt-1" type="number" min="0" step="1" value={data.attendance_days ?? ''} onChange={event=>updateField('attendance_days',event.target.value)} required/></label>
          <label className="label">Total Classes<input className="input mt-1" type="number" min="1" step="1" value={data.total_classes ?? ''} onChange={event=>updateField('total_classes',event.target.value)} required/></label>
        </>}
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
        <button className="btn-primary">Save</button>
      </div>
    </form>
  </div>
}
