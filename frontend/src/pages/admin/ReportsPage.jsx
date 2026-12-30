import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Field from '../../components/admin/Field'
import Button from '../../components/admin/Button'
import Icon from '../../components/admin/Icon'
import LoadNotice from '../../components/admin/LoadNotice'
import DocumentPreview from '../../components/common/DocumentPreview'
import useApiLoad from '../../hooks/useApiLoad'
import { adminReportTypes, displayReportCell, loadAdminReport, prepareAdminReport } from '../../data/adminReports'
import eye from '../../assets/icons/eye.svg'
import '../../styles/admin-reports.css'

const PREVIEW_ROWS = 10
const reportOptions = adminReportTypes.map(({ id, title }) => ({ value: id, label: title }))

function ReportTable({ title, columns, rows, records = false }) {
  const kind = (column, index) => {
    if (column.label === 'Status') return 'status'
    if (!records) return undefined
    if (index === 0) return 'reference'
    if (index === 1) return 'primary'
    return undefined
  }

  return (
    <div className={`adm-report-table-wrap ${records ? 'adm-report-record-table-wrap' : 'adm-report-summary-table-wrap'}`}>
      <table aria-label={title} className="adm-report-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column, index) => (
              <th key={column.label} role="columnheader" scope="col" data-kind={kind(column, index)}
                data-number={column.type === 'number'}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row, index) => (
            <tr key={index} role="row">
              {row.map((value, cell) => {
                const column = columns[cell]
                const cellKind = kind(column, cell)
                return (
                  <td key={column.label} role="cell" data-kind={cellKind} data-number={column.type === 'number'}>
                    {records && <span className="adm-report-record-label" aria-hidden="true">{column.label}</span>}
                    {cellKind === 'status'
                      ? <span className="adm-report-record-status" data-status={value}>{displayReportCell(value, column.type)}</span>
                      : displayReportCell(value, column.type)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ReportPreview({ report }) {
  const sections = report.activity ? [...report.sections, report.activity] : report.sections
  const count = report.details.rows.length

  return (
    <div className="adm-report-preview">
      <article className="adm-card adm-report-paper" aria-label="Report summary">
        <header>
          <p className="adm-report-brand">SkillBridge AI</p>
          <h2>{report.title}</h2>
          <dl className="adm-report-meta">
            <div><dt>Generated</dt><dd>{report.generated}</dd></div>
            <div><dt>Scope</dt><dd>{report.scope}</dd></div>
          </dl>
        </header>
        <section className="adm-report-section">
          <h3>Summary</h3>
          <p>{report.narrative}</p>
          <dl className="adm-report-metrics">
            {report.metrics.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{displayReportCell(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
        {sections.map(({ title, headers, rows, firstColumnType }) => (
          <section key={title} className="adm-report-section">
            <h3>{title}</h3>
            <ReportTable title={title} rows={rows} columns={headers.map((label, index) => ({
              label, type: index === 0 ? firstColumnType : 'number',
            }))} />
          </section>
        ))}
        <section className="adm-report-section adm-report-notes">
          <h3>Scope and interpretation</h3>
          <p><strong>Source</strong> {report.source}</p>
          {report.notes.map(note => <p key={note}>{note}</p>)}
        </section>
      </article>
      <Card title={report.details.title} className="adm-report-records">
        {count > 0 ? (
          <>
            <p>Showing {displayReportCell(Math.min(count, PREVIEW_ROWS))} of {displayReportCell(count)} {count === 1 ? 'record' : 'records'}.
              {count > PREVIEW_ROWS && ' Download Excel to see every matching record.'}</p>
            <ReportTable title={report.details.title} columns={report.details.columns} rows={report.details.rows.slice(0, PREVIEW_ROWS)} records />
          </>
        ) : <p>No records match the selected scope.</p>}
      </Card>
    </div>
  )
}

export default function ReportsPage() {
  const [typeId, setTypeId] = useState(adminReportTypes[0].id)
  const [filter, setFilter] = useState('all')
  const [attempt, setAttempt] = useState(0)
  const [exporting, setExporting] = useState('')
  const [error, setError] = useState('')
  const [pdfPreview, setPdfPreview] = useState(null)
  const type = adminReportTypes.find(option => option.id === typeId)
  const result = useApiLoad(loadAdminReport, typeId, attempt)
  const report = result.status === 'ready' ? prepareAdminReport(type, filter, result.data) : null
  const filters = [
    { value: 'all', label: type.allScope },
    ...Object.entries(type.scope.options).map(([value, label]) => ({ value, label })),
  ]

  async function prepareExport(action) {
    if (!report || exporting) return
    setExporting(action)
    setError('')
    try {
      if (action === 'Excel') {
        const { exportAdminReportExcel } = await import('../../utils/exportAdminReportExcel')
        await exportAdminReportExcel(report)
      } else {
        const { createAdminReportPdfBlob } = await import('../../utils/exportAdminReportPdf')
        const documentBlob = await createAdminReportPdfBlob(report)
        setPdfPreview({ documentBlob, title: report.title, filename: `${report.filename}.pdf` })
      }
    } catch {
      setError(action === 'preview'
        ? 'Could not generate the PDF preview. Please try again.'
        : `Could not download the ${action} report. Please try again.`)
    } finally {
      setExporting('')
    }
  }

  return (
    <>
      <PageHeading title="Reports" subtitle="Preview admin activity and export a summary or its underlying records." />
      <Card className="adm-report-controls">
        <div className="adm-report-filters">
          <Field label="Report" as="select" value={typeId} options={reportOptions} disabled={Boolean(exporting)}
            onChange={event => {
              setTypeId(event.target.value)
              setFilter('all')
              setError('')
            }} />
          <Field label={type.scope.label} as="select" value={filter} options={filters} disabled={Boolean(exporting)}
            onChange={event => {
              setFilter(event.target.value)
              setError('')
            }} />
        </div>
        <div className="adm-actions adm-report-export-actions" aria-label="Report exports" role="group">
          <Button variant="outline" icon="spreadsheet" iconPosition="start" disabled={!report || Boolean(exporting)}
            onClick={() => prepareExport('Excel')}>
            {exporting === 'Excel' ? 'Preparing Excel…' : 'Download Excel'}
          </Button>
          <Button disabled={!report || Boolean(exporting)} onClick={() => prepareExport('preview')}>
            <span className="adm-report-preview-button-label">
              <span className="adm-icon" aria-hidden="true" style={{ '--icon-url': `url("${eye}")` }} />
              {exporting === 'preview' ? 'Preparing preview…' : 'Preview PDF'}
            </span>
          </Button>
        </div>
      </Card>
      {error && <p className="adm-field-error" role="alert">{error}</p>}
      {report
        ? <ReportPreview report={report} />
        : <LoadNotice status={result.status} error={result.error} what="the report data" onRetry={() => setAttempt(value => value + 1)} />}
      {pdfPreview && (
        <DocumentPreview {...pdfPreview} closeClassName="adm-btn adm-btn--outline"
          downloadClassName="adm-btn adm-btn--primary" downloadLabel="Download PDF"
          downloadIcon={<Icon name="download" />}
          onClose={() => setPdfPreview(null)} />
      )}
    </>
  )
}
