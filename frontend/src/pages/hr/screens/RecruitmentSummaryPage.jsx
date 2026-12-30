import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import DocumentPreview from '../../../components/common/DocumentPreview'
import Icon from '../../../components/admin/Icon'
import useApiLoad from '../../../hooks/useApiLoad'
import { loadRecruitmentReport, prepareRecruitmentReport, recruitmentReports } from '../../../data/recruitmentReports'
import { recruiterVacancyStatuses } from '../../../services/recruiterVacancies'
import { Button } from '../HrShared'
import RecruitmentPageNav from '../RecruitmentPageNav'
import eye from '../../../assets/icons/eye.svg'
import '../../../styles/hr-recruitment-summary.css'

const number = new Intl.NumberFormat('en-MY')
const weekLabel = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function ApplicationTrend({ activity }) {
  const tick = Math.max(1, Math.ceil(Math.max(...activity.rows.map(([, count]) => count)) / 4))
  const points = activity.rows.map(([day, count], index) => ({
    day, count, x: (index + 0.5) / activity.rows.length * 100, y: 100 - count / (tick * 4) * 100,
  }))
  const top = points.map(({ x, y }) => `${x}% calc(${y}% - 1px)`)
  const bottom = points.slice().reverse().map(({ x, y }) => `${x}% calc(${y}% + 1px)`)

  return (
    <section className="hr-app-panel hr-report-section">
      <h2>{activity.title}</h2>
      <p>Shows 12 weeks ending in the selected end-date week or the current week. Counts follow the selected filters.</p>
      <div className="hr-report-trend-scroll" tabIndex={0} role="region" aria-label="Weekly application chart">
        <figure className="hr-report-trend">
          <div className="hr-report-trend-plot" aria-hidden="true">
            {[4, 3, 2, 1, 0].map((level, index) => (
              <div className="hr-report-trend-guide" key={level} style={{ top: `${index * 25}%` }}>
                <span>{number.format(level * tick)}</span>
              </div>
            ))}
            <div className="hr-report-trend-line" style={{ clipPath: `polygon(${[...top, ...bottom].join(', ')})` }} />
            {points.map(({ day, x, y }) => (
              <span className="hr-report-trend-point" key={day} style={{ left: `${x}%`, top: `${y}%` }} />
            ))}
          </div>
          <ol className="hr-report-trend-weeks">
            {points.map(({ day, count }) => (
              <li key={day}>
                <time dateTime={day}>{weekLabel.format(new Date(`${day}T00:00:00Z`))}</time>
                <strong aria-label={`${count} applications`}>{number.format(count)}</strong>
              </li>
            ))}
          </ol>
        </figure>
      </div>
    </section>
  )
}

function SummarySection({ section }) {
  const max = Math.max(1, ...section.rows.map(([, value]) => value))
  return (
    <section className="hr-app-panel hr-report-section">
      <h2>{section.title}</h2>
      {section.rows.length === 0 ? <p>There are no vacancies to compare in this view.</p> : (
        <ul className="hr-report-counts" data-chart={Boolean(section.chart)}>
          {section.rows.map(([label, value], index) => (
            <li key={`${label}-${index}`} data-status={section.statuses?.[index]}>
              <span>{label}</span>
              {section.chart && (
                <span className="hr-report-track" aria-hidden="true">
                  <span style={{ width: `${value / max * 100}%` }} />
                </span>
              )}
              <strong>{number.format(value)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function RecruitmentSummaryPage({ type }) {
  const [params, setParams] = useSearchParams()
  const [attempt, setAttempt] = useState(0)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [status, setStatus] = useState('')
  const [exporting, setExporting] = useState('')
  const [exportError, setExportError] = useState('')
  const [pdf, setPdf] = useState(null)
  const config = recruitmentReports[type]
  const isApplicant = type === 'applicants'
  const result = useApiLoad(loadRecruitmentReport, type, attempt)
  const vacancies = result.status === 'ready' ? result.data.vacancies : []
  const selectedVacancy = params.get('vacancyId')
  const vacancyId = vacancies.some(item => item.id === selectedVacancy) ? selectedVacancy : ''
  const invalidDates = isApplicant && from && to && from > to
  const report = result.status === 'ready' && !invalidDates
    ? prepareRecruitmentReport(type, result.data, { vacancyId, from, to, status }) : null

  async function exportReport(format) {
    if (!report || exporting) return
    setExporting(format)
    setExportError('')
    try {
      if (format === 'pdf') {
        const { createAdminReportPdfBlob } = await import('../../../utils/exportAdminReportPdf')
        const documentBlob = await createAdminReportPdfBlob(report)
        setPdf({ documentBlob, title: report.title, filename: `${report.filename}.pdf` })
      } else {
        const { exportAdminReportExcel } = await import('../../../utils/exportAdminReportExcel')
        await exportAdminReportExcel(report)
      }
    } catch {
      setExportError('Could not generate the report. Please try again.')
    } finally {
      setExporting('')
    }
  }

  return (
    <div className="hr-applications-ui hr-recruitment-summary">
      <header className="hr-app-heading">
        <div><h1>{config.heading}</h1><p>{config.description}</p></div>
      </header>
      <RecruitmentPageNav type={type} overview />
      {result.status === 'loading' && <p role="status">Loading summary…</p>}
      {result.status === 'error' && (
        <section className="hr-app-panel" role="alert">
          <h2>Could not load the summary</h2>
          <Button kind="secondary" onClick={() => setAttempt(value => value + 1)}>Try again</Button>
        </section>
      )}
      {result.status === 'ready' && (
        <>
          <div className="hr-list-filter-panel hr-report-controls">
            {isApplicant ? (
              <>
                <label className="hr-app-filter">
                  <span id="hr-report-vacancy-label">Vacancy</span>
                  <select aria-labelledby="hr-report-vacancy-label" value={vacancyId}
                    onChange={event => setParams(event.target.value ? { vacancyId: event.target.value } : {})}>
                    <option value="">All vacancies</option>
                    {vacancies.map(item => <option key={item.id} value={item.id}>
                      {[item.title, item.location].filter(Boolean).join(' · ')}
                    </option>)}
                  </select>
                </label>
                <label className="hr-app-filter"><span>Applied from</span>
                  <input type="date" value={from} onChange={event => setFrom(event.target.value)} />
                </label>
                <label className="hr-app-filter"><span>Applied through</span>
                  <input type="date" value={to} onChange={event => setTo(event.target.value)} />
                </label>
              </>
            ) : (
              <label className="hr-app-filter"><span id="hr-report-status-label">Vacancy status</span>
                <select aria-labelledby="hr-report-status-label" value={status} onChange={event => setStatus(event.target.value)}>
                  <option value="">All statuses</option>
                  {Object.entries(recruiterVacancyStatuses).map(([value, label]) =>
                    <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            )}
            <div className="hr-report-actions">
              <Button kind="secondary hr-report-excel-button" disabled={!report || Boolean(exporting)} onClick={() => exportReport('excel')}>
                <Icon name="download" />
                {exporting === 'excel' ? 'Preparing Excel…' : 'Download Excel'}
              </Button>
              <Button disabled={!report || Boolean(exporting)} onClick={() => exportReport('pdf')}>
                <span className="hr-report-preview-icon" aria-hidden="true" style={{ '--hr-report-icon': `url("${eye}")` }} />
                {exporting === 'pdf' ? 'Preparing PDF…' : 'Preview PDF'}
              </Button>
            </div>
          </div>
          {invalidDates && <p className="hr-form-error" role="alert">The end date must be on or after the start date.</p>}
          {exportError && <p className="hr-form-error" role="alert">{exportError}</p>}
          {report && (
            <>
              <dl className="hr-report-metrics">
                {report.metrics.map(([label, value]) => (
                  <div className="hr-app-panel" key={label}>
                    <dt>{label}</dt><dd>{number.format(value)}</dd>
                  </div>
                ))}
              </dl>
              {report.count > 0 ? (
                <div className="hr-report-sections" data-wide={!isApplicant}>
                  {report.sections.map(section => <SummarySection key={section.title} section={section} />)}
                </div>
              ) : <p className="hr-app-panel hr-report-empty">No {isApplicant ? 'applications' : 'vacancies'} match the selected filters.</p>}
              {report.activity && <ApplicationTrend activity={report.activity} />}
              <p className="hr-report-note">{report.notes[0]}</p>
            </>
          )}
        </>
      )}
      {pdf && (
        <DocumentPreview {...pdf} closeClassName="hr-button secondary" downloadClassName="hr-button hr-report-download-pdf"
          downloadIcon={<Icon name="download" />} downloadLabel="Download PDF" onClose={() => setPdf(null)} />
      )}
    </div>
  )
}
