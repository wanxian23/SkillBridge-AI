import ExcelJS from 'exceljs/dist/exceljs.min.js'

const accent = 'FF563785'
const ink = 'FF202334'
const muted = 'FF54566A'
const band = 'FFF6F2FA'
const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const cellFormats = { date: 'dd mmm yyyy', month: 'mmm yyyy', number: '#,##0', decimal: '0.##' }

function styleHeader(row) {
  row.height = 24
  row.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: accent } }
    cell.alignment = { vertical: 'middle', wrapText: true }
  })
}

function styleRows(sheet, first, last) {
  for (let index = first; index <= last; index++) {
    sheet.getRow(index).eachCell(cell => {
      cell.font = { color: { argb: ink } }
      cell.alignment = { vertical: 'top', wrapText: true }
      if (index % 2 === 0) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: band } }
    })
  }
}

function summarySheet(book, report) {
  const sheet = book.addWorksheet('Summary', { views: [{ showGridLines: false }] })
  sheet.getColumn(1).width = 52
  sheet.getColumn(2).width = 42
  function textRow(text, font, height) {
    const row = sheet.addRow([text])
    sheet.mergeCells(row.number, 1, row.number, 2)
    row.height = height
    row.getCell(1).font = font
    row.getCell(1).alignment = { vertical: 'middle', wrapText: true }
  }
  textRow('SkillBridge AI', { bold: true, color: { argb: accent }, size: 12 }, 23)
  textRow(report.title, { bold: true, color: { argb: ink }, size: 19 }, 31)
  textRow(`Generated: ${report.generated}`, { color: { argb: muted } }, 18)
  textRow(`Scope: ${report.scope}`, { color: { argb: muted } }, 18)
  sheet.addRow([])
  textRow(report.narrative, { color: { argb: ink } }, 34)
  sheet.addRow([])
  styleHeader(sheet.addRow(['Key figure', 'Value']))
  const start = sheet.rowCount + 1
  sheet.addRows(report.metrics)
  styleRows(sheet, start, sheet.rowCount)

  for (const section of report.sections) {
    sheet.addRow([])
    textRow(section.title, { bold: true, color: { argb: ink } }, 22)
    styleHeader(sheet.addRow(section.headers))
    const first = sheet.rowCount + 1
    sheet.addRows(section.rows)
    styleRows(sheet, first, sheet.rowCount)
  }

  sheet.addRow([])
  textRow('Scope and interpretation', { bold: true, color: { argb: ink } }, 22)
  for (const note of [`Source: ${report.source}`, ...report.notes]) {
    textRow(note, { color: { argb: muted } }, 30)
  }
}

function detailSheet(book, name, columns, rows) {
  const sheet = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1, showGridLines: false }] })
  const sample = rows.slice(0, 100)
  sheet.columns = columns.map(({ label, type }, index) => ({
    header: label,
    width: Math.min(44, Math.max(type === 'text' ? 20 : 16, label.length + 5,
      ...sample.map(row => String(row[index] ?? '').length + 2))),
    style: cellFormats[type] ? { numFmt: cellFormats[type] } : undefined,
  }))
  sheet.addRows(rows.map(row => row.map((value, index) => {
    if (!value) return value
    if (columns[index].type === 'date') return new Date(`${value}T00:00:00Z`)
    if (columns[index].type === 'month') return new Date(`${value}-01T00:00:00Z`)
    return value
  })))
  styleHeader(sheet.getRow(1))
  styleRows(sheet, 2, sheet.rowCount)
  if (rows.length) sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: sheet.rowCount, column: columns.length } }
}

export async function exportAdminReportExcel(report) {
  const book = new ExcelJS.Workbook()
  book.creator = 'SkillBridge AI'
  book.title = report.title
  summarySheet(book, report)
  detailSheet(book, 'Records', report.details.columns, report.details.rows)
  if (report.activity) {
    detailSheet(book, report.activity.sheetName ?? 'Monthly Activity', report.activity.headers.map((label, index) => ({
      label, type: index === 0 ? report.activity.firstColumnType : 'number',
    })), report.activity.rows)
  }
  const data = await book.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([data], { type: contentType }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${report.filename}.xlsx`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
