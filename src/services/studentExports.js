const columns = [
  ['Student ID', student => student.student_id],
  ['Name', student => student.name],
  ['Age', student => student.age],
  ['Date of Birth', student => student.date_of_birth],
  ['Gender', student => student.gender],
  ['Belt Rank', student => student.belt_rank],
  ['Mobile / Login ID', student => student.phone],
  ['Address', student => student.address],
  ['State', student => student.state],
  ['Pincode', student => student.pincode],
  ['Branch', (_, branchName) => branchName],
  ['Master', (_, __, masterName) => masterName],
  ['Join Date', student => student.join_date],
  ['Father Name', student => student.father_name],
  ['Mother Name', student => student.mother_name],
  ['Aadhaar (last 4)', student => student.aadhaar_last4 ? `**** ${student.aadhaar_last4}` : '']
]

function exportRows(students, branchName, masterName) {
  return students.map(student => columns.map(([, value]) => {
    const cell = value(student, branchName, masterName)
    return cell === undefined || cell === null ? '' : String(cell)
  }))
}

function safeCsvCell(value) {
  const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safeValue.replace(/"/g, '""')}"`
}

function fileSlug(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'school'
}

function downloadFile(contents, mimeType, filename) {
  const url = URL.createObjectURL(new Blob([contents], {type:mimeType}))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadCsv(headings, rows, filename) {
  const csv = [headings, ...rows]
    .map(row => row.map(value => safeCsvCell(value === undefined || value === null ? '' : String(value))).join(','))
    .join('\r\n')
  downloadFile(`\uFEFF${csv}`, 'text/csv;charset=utf-8', filename)
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  })[character])
}

export function printTableReport(title, headings, rows, subtitle = '') {
  const printWindow = window.open('', '_blank')
  if (!printWindow) throw new Error('Allow pop-ups to print or save this report as PDF')
  const safeValue = value => escapeHtml(value === undefined || value === null ? '' : String(value))
  const headingCells = headings.map(heading => `<th>${safeValue(heading)}</th>`).join('')
  const bodyRows = rows.map(row =>
    `<tr>${row.map(value => `<td>${safeValue(value)}</td>`).join('')}</tr>`
  ).join('')
  const report = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${safeValue(title)}</title>
  <style>
    @page { size: landscape; margin: 10mm; }
    body { color: #172033; font: 10px Arial, sans-serif; }
    h1 { margin: 0 0 4px; font-size: 18px; }
    p { margin: 0 0 12px; color: #475569; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 5px; text-align: left; overflow-wrap: anywhere; }
    th { background: #f1f5f9; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
  </style>
</head>
<body>
  <h1>${safeValue(title)}</h1>
  <p>${safeValue(subtitle)}${subtitle ? ' · ' : ''}Generated: ${safeValue(new Date().toLocaleDateString())}</p>
  <table><thead><tr>${headingCells}</tr></thead><tbody>${bodyRows}</tbody></table>
</body>
</html>`
  printWindow.document.open()
  printWindow.document.write(report)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

function reportHtml(students, branchName, masterName) {
  const headings = columns.map(([heading]) => `<th>${escapeHtml(heading)}</th>`).join('')
  const rows = exportRows(students, branchName, masterName)
    .map(row => `<tr>${row.map(value => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`)
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>வா. கா. மு. கராத்தே பயிற்சி பள்ளி. - Student Directory</title>
  <style>
    @page { size: landscape; margin: 10mm; }
    body { color: #172033; font: 10px Arial, sans-serif; }
    h1 { margin: 0 0 4px; font-size: 18px; }
    p { margin: 0 0 12px; color: #475569; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 5px; text-align: left; overflow-wrap: anywhere; }
    th { background: #f1f5f9; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    .privacy-note { margin-top: 12px; font-size: 9px; }
  </style>
</head>
<body>
  <h1>வா. கா. மு. கராத்தே பயிற்சி பள்ளி. - Student Directory</h1>
  <p>Master: ${escapeHtml(masterName)} · Branch: ${escapeHtml(branchName)} · Generated: ${escapeHtml(new Date().toLocaleDateString())}</p>
  <table><thead><tr>${headings}</tr></thead><tbody>${rows}</tbody></table>
  <p class="privacy-note">Contains private student information. Share only with authorized school staff.</p>
</body>
</html>`
}

export function downloadStudentCsv(students, branchName, masterName) {
  const headings = columns.map(([heading]) => heading)
  const rows = exportRows(students, branchName, masterName)
  const date = new Date().toISOString().slice(0, 10)
  downloadCsv(headings, rows, `vkm-students-${fileSlug(branchName)}-${date}.csv`)
}

export function printStudentReport(students, branchName, masterName) {
  const printWindow = window.open('', '_blank')
  if (!printWindow) throw new Error('Allow pop-ups to print or save the student report as PDF')
  printWindow.document.open()
  printWindow.document.write(reportHtml(students, branchName, masterName))
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}
