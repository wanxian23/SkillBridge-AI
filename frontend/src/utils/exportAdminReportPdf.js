import pdfMake from 'pdfmake/build/pdfmake'
import fonts from 'pdfmake/build/vfs_fonts'
import { displayReportCell } from '../data/adminReports'

const ink = '#202334'
const muted = '#54566a'
const accent = '#563785'
const line = '#dedbe6'
const tint = '#f4effa'

pdfMake.addVirtualFileSystem(fonts)

const weekLabel = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function weeklyTrend({ title, rows }, reportAccent) {
  const step = Math.max(1, Math.ceil(Math.max(...rows.map(([, count]) => count)) / 4))
  const chart = { left: 44, right: 500, top: 12, height: 96 }
  const points = rows.map(([day, count], index) => ({
    label: weekLabel.format(new Date(`${day}T00:00:00Z`)),
    count,
    x: chart.left + (index + 0.5) * (chart.right - chart.left) / rows.length,
    y: chart.top + chart.height * (1 - count / (step * 4)),
  }))
  const guides = [4, 3, 2, 1, 0].map((level, index) => {
    const y = chart.top + index * chart.height / 4
    return `<line x1="${chart.left}" x2="${chart.right}" y1="${y}" y2="${y}" stroke="${line}"/>
      <text x="38" y="${y + 3}" text-anchor="end" fill="${muted}">${level * step}</text>`
  }).join('')
  const labels = points.map(({ label, count, x, y }) => `
    <circle cx="${x}" cy="${y}" r="2.7" fill="${reportAccent}"/>
    <text x="${x}" y="124" text-anchor="middle" fill="${muted}">${label}</text>
    <text x="${x}" y="137" text-anchor="middle" fill="${ink}" font-weight="bold">${count}</text>
  `).join('')

  return {
    unbreakable: true,
    stack: [
      { text: title, style: 'section' },
      { text: 'Weeks start on Monday. The application count is shown below each date.', style: 'note' },
      { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="504" height="144" font-family="Roboto" font-size="8">
        ${guides}
        <polyline points="${points.map(({ x, y }) => `${x},${y}`).join(' ')}" fill="none" stroke="${reportAccent}" stroke-width="2"/>
        ${labels}
      </svg>` },
    ],
  }
}

function summaryTable({ title, headers, rows, firstColumnType, chart }, reportAccent) {
  if (!rows.length) return [{ text: title, style: 'section' }, { text: 'No records in this section.' }]
  const largest = chart ? Math.max(1, ...rows.map(([, value]) => value)) : 1
  return [
    { text: title, style: 'section' },
    {
      table: {
        headerRows: 1,
        keepWithHeaderRows: 1,
        dontBreakRows: true,
        widths: ['*', ...headers.slice(1).map(() => chart ? 155 : 78)],
        body: [
          headers.map((text, index) => ({ text, bold: true, color: '#ffffff', fillColor: reportAccent, alignment: index ? 'right' : 'left' })),
          ...rows.map(row => row.map((value, index) => chart && index === 1 ? {
            columns: [
              { width: 108, canvas: [
                { type: 'rect', x: 0, y: 4, w: 108, h: 6, color: '#e3e8f1' },
                { type: 'rect', x: 0, y: 4, w: 108 * value / largest, h: 6, color: reportAccent },
              ] },
              { text: String(displayReportCell(value)), alignment: 'right' },
            ],
          } : ({
            text: String(displayReportCell(value, index === 0 ? firstColumnType : undefined)),
            alignment: index ? 'right' : 'left',
          }))),
        ],
      },
      layout: {
        hLineWidth: (index, node) => index === 0 || index === node.table.body.length ? 0 : 0.5,
        vLineWidth: () => 0,
        hLineColor: () => line,
        paddingLeft: () => 9,
        paddingRight: () => 9,
        paddingTop: () => 5,
        paddingBottom: () => 5,
        fillColor: index => index % 2 === 0 ? '#faf8fc' : null,
      },
    },
  ]
}

function createAdminReportPdf(report) {
  const tables = report.activity ? [...report.sections, report.activity] : report.sections
  const workspace = report.workspace ?? 'Administration'
  const reportAccent = report.workspace === 'Recruitment' ? '#234db0' : accent
  const reportTint = report.workspace === 'Recruitment' ? '#eef3fc' : tint
  return pdfMake.createPdf({
    pageSize: 'A4',
    pageMargins: [44, 42, 44, 52],
    info: { title: report.title, author: 'SkillBridge AI', subject: `${workspace} report` },
    defaultStyle: { font: 'Roboto', fontSize: 10, color: ink, lineHeight: 1.14 },
    styles: {
      brand: { fontSize: 11, bold: true, color: reportAccent, margin: [0, 0, 0, 6] },
      title: { fontSize: 23, bold: true, margin: [0, 0, 0, 8] },
      meta: { fontSize: 9, color: muted, margin: [0, 0, 0, 3] },
      section: { fontSize: 12, color: ink, bold: true, margin: [0, 13, 0, 6] },
      note: { fontSize: 9, color: muted, margin: [0, 0, 0, 4] },
    },
    footer: (page, total) => ({
      margin: [44, 12, 44, 0],
      columns: [
        { text: `SkillBridge AI | ${workspace}`, fontSize: 8.5, color: muted },
        { text: `Page ${page} of ${total}`, alignment: 'right', fontSize: 8.5, color: muted },
      ],
    }),
    content: [
      { text: 'SkillBridge AI', style: 'brand' },
      { text: report.title, style: 'title' },
      { text: `Generated: ${report.generated}`, style: 'meta' },
      { text: `Scope: ${report.scope}`, style: 'meta' },
      { text: 'Summary', style: 'section' },
      { text: report.narrative, margin: [0, 0, 0, 9] },
      {
        table: {
          widths: report.metrics.map(() => '*'),
          body: [report.metrics.map(([label, value]) => ({
            fillColor: reportTint,
            stack: [
              { text: label, color: muted, fontSize: 9 },
              { text: String(displayReportCell(value)), color: reportAccent, fontSize: typeof value === 'number' ? 18 : 12, bold: true, margin: [0, 4, 0, 0] },
            ],
          }))],
        },
        layout: {
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingLeft: () => 9,
          paddingRight: () => 9,
          paddingTop: () => 7,
          paddingBottom: () => 7,
        },
      },
      ...tables.flatMap(table => table.chart === 'line' ? [weeklyTrend(table, reportAccent)] : summaryTable(table, reportAccent)),
      { text: 'Scope and interpretation', style: 'section' },
      { text: `Source: ${report.source}`, style: 'note' },
      ...report.notes.map(text => ({ text, style: 'note' })),
    ],
  })
}

export function createAdminReportPdfBlob(report) {
  return createAdminReportPdf(report).getBlob()
}
