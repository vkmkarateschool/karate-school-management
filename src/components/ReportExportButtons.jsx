import { Download, Printer } from 'lucide-react'
import toast from 'react-hot-toast'
import { downloadCsv, printTableReport } from '../services/studentExports'

function fileSlug(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report'
}

export default function ReportExportButtons({title, headings, rows, filename, subtitle = '', disabled = false}) {
  const exportCsv = () => {
    try {
      downloadCsv(headings, rows, `${fileSlug(filename || title)}.csv`)
    } catch (error) {
      toast.error(error.message)
    }
  }
  const exportPdf = () => {
    try {
      printTableReport(title, headings, rows, subtitle)
    } catch (error) {
      toast.error(error.message)
    }
  }
  const unavailable = disabled || rows.length === 0

  return <div className="flex flex-wrap gap-2">
    <button type="button" onClick={exportCsv} disabled={unavailable} className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"><Download size={16}/>Excel CSV</button>
    <button type="button" onClick={exportPdf} disabled={unavailable} className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"><Printer size={16}/>Print / Save PDF</button>
  </div>
}
