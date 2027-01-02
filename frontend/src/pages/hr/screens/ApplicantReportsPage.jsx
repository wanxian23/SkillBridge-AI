import { useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import Icon from '../../../components/admin/Icon'
import DocumentPreview from '../../../components/common/DocumentPreview'
import useApiLoad from '../../../hooks/useApiLoad'
import { applicantReportFields, defaultApplicantReportFields, generateApplicantReport } from '../../../services/applicantReports'
import { listRecruiterApplications, recruiterApplicationStatuses } from '../../../services/recruiterApplications'
import { SideIcon } from '../HrShared'
import '../../../styles/hr-applications.css'
import '../../../styles/hr-applicant-reports.css'

const pageSize = 8
const defaultTitle = 'Applicant report'
const statuses = Object.entries(recruiterApplicationStatuses)
const formatDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'Asia/Kuala_Lumpur' })
const formatScore = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const newestFirst = (first, second) => Date.parse(second.appliedAt) - Date.parse(first.appliedAt)
const sorts = {
  match: { label: 'Highest match', compare: (first, second) => (second.matchScore ?? -1) - (first.matchScore ?? -1) || newestFirst(first, second) },
  lowestMatch: { label: 'Lowest match', compare: (first, second) => (first.matchScore ?? Infinity) - (second.matchScore ?? Infinity) || newestFirst(first, second) },
  newest: { label: 'Newest applications', compare: newestFirst },
  oldest: { label: 'Oldest applications', compare: (first, second) => newestFirst(second, first) },
  nameAsc: { label: 'Applicant name (A–Z)', compare: (first, second) => first.name.localeCompare(second.name) },
  nameDesc: { label: 'Applicant name (Z–A)', compare: (first, second) => second.name.localeCompare(first.name) },
}
const layouts = [
  { value: 'comparison', label: 'Comparison table', description: 'Compare up to three applications side by side per table.' },
  { value: 'details', label: 'Detailed profiles', description: 'Give each application its own section.' },
  { value: 'both', label: 'Table and profiles', description: 'Include both views in the same PDF.' },
]
const fieldGroups = new Map()
for (const field of applicantReportFields) {
  if (!fieldGroups.has(field.group)) fieldGroups.set(field.group, [])
  fieldGroups.get(field.group).push(field)
}

function ApplicantRows({ rows, selection, onToggle }) {
  return (
    <ul className="hr-applicant-report-list" aria-label="Applications to include">
      {rows.map(application => (
        <li key={application.id} data-selected={selection.has(application.id)}>
          <label>
            <input type="checkbox" checked={selection.has(application.id)} onChange={() => onToggle(application.id)} />
            <span className="hr-applicant-report-person">
              <strong>{application.name}</strong>
              <span>{application.title}</span>
            </span>
            <span className="hr-applicant-report-application-meta">
              <span className="hr-app-status" data-status={application.status}>
                {recruiterApplicationStatuses[application.status] ?? application.status}
              </span>
              <span>{application.matchScore == null ? 'Match unavailable' : `${formatScore.format(application.matchScore)}% match`}</span>
              <time dateTime={application.appliedAt}>{formatDate.format(new Date(application.appliedAt))}</time>
            </span>
          </label>
        </li>
      ))}
    </ul>
  )
}

function FieldPicker({ fields, onChange }) {
  function toggle(field) {
    const next = new Set(fields)
    if (next.has(field)) next.delete(field)
    else next.add(field)
    onChange(next)
  }

  return (
    <section className="hr-applicant-report-fields" aria-labelledby="applicant-report-fields-heading">
      <div className="hr-applicant-report-panel-heading">
        <div>
          <h3 id="applicant-report-fields-heading">Fields to include</h3>
          <p>Applicant names identify each application in the report.</p>
        </div>
        <div className="hr-applicant-report-actions">
          <button type="button" className="hr-app-button" disabled={fields.size === applicantReportFields.length}
            onClick={() => onChange(new Set(applicantReportFields.map(field => field.key)))}>Select all fields</button>
          <button type="button" className="hr-app-button" onClick={() => onChange(new Set(defaultApplicantReportFields))}>
            Reset fields
          </button>
        </div>
      </div>
      <div className="hr-applicant-report-field-groups">
        {[...fieldGroups].map(([group, entries]) => (
          <fieldset key={group}>
            <legend>{group}</legend>
            {entries.map(({ key, label }) => (
              <label key={key} className="hr-applicant-report-check">
                <input type="checkbox" checked={fields.has(key)} onChange={() => toggle(key)} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </section>
  )
}

export default function ApplicantReportsPage() {
  const [params] = useSearchParams()
  const { state } = useLocation()
  const [search, setSearch] = useState(() => params.get('search') ?? '')
  const [vacancyId, setVacancyId] = useState(() => params.get('vacancyId') ?? '')
  const [status, setStatus] = useState(() => {
    const value = params.get('status') ?? params.get('view')
    return Object.hasOwn(recruiterApplicationStatuses, value) ? value : ''
  })
  const [sort, setSort] = useState(() => {
    const value = params.get('sort')
    return Object.hasOwn(sorts, value) ? value : 'match'
  })
  const [onlySelected, setOnlySelected] = useState(false)
  const [page, setPage] = useState(1)
  const [selection, setSelection] = useState(() => new Set(
    Array.isArray(state?.applicationIds) ? state.applicationIds.filter(id => typeof id === 'string') : [],
  ))
  const [fields, setFields] = useState(() => new Set(defaultApplicantReportFields))
  const [layout, setLayout] = useState('details')
  const [title, setTitle] = useState(defaultTitle)
  const [note, setNote] = useState('')
  const [includeResumes, setIncludeResumes] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [pdf, setPdf] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listRecruiterApplications, null, attempt)
  const applications = result.status === 'ready' ? result.data : []
  const vacancies = [...new Map(applications.map(item => [item.jobId, item.title]))]
    .sort((first, second) => first[1].localeCompare(second[1]))
  const hasSelectedVacancy = vacancies.some(([id]) => id === vacancyId)
  const keyword = search.trim().toLocaleLowerCase()
  const matching = applications.filter(item =>
    (!vacancyId || item.jobId === vacancyId)
    && (!status || item.status === status)
    && (!keyword || `${item.name} ${item.title}`.toLocaleLowerCase().includes(keyword)),
  ).sort(sorts[sort].compare)
  const selectedApplications = applications.filter(item => selection.has(item.id)).sort(sorts[sort].compare)
  const allMatchingSelected = matching.length > 0 && matching.every(item => selection.has(item.id))
  const visible = onlySelected ? matching.filter(item => selection.has(item.id)) : matching
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize))
  const visiblePage = Math.min(page, pageCount)
  const first = (visiblePage - 1) * pageSize
  const rows = visible.slice(first, first + pageSize)

  function updateFilter(setter, value) {
    setter(value)
    setPage(1)
  }

  function toggleSelection(id) {
    setSelection(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleMatching() {
    setSelection(current => {
      const next = new Set(current)
      for (const item of matching) {
        if (allMatchingSelected) next.delete(item.id)
        else next.add(item.id)
      }
      return next
    })
  }

  async function previewReport(event) {
    event.preventDefault()
    if (!selectedApplications.length || generating) return
    const reportTitle = title.trim() || defaultTitle
    setGenerating(true)
    setError('')
    try {
      const { blob, filename } = await generateApplicantReport({
        applicationIds: selectedApplications.map(item => item.id),
        fields: applicantReportFields.filter(field => fields.has(field.key)).map(field => field.key),
        layout,
        title: reportTitle,
        note: note.trim(),
        includeResumes,
      })
      setPdf({ documentBlob: blob, title: reportTitle, filename })
    } catch (failure) {
      const serverMessage = failure.response?.data?.message
      setError(typeof serverMessage === 'string' ? serverMessage
        : failure.userMessage || 'Could not generate the applicant report. Please try again.')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="hr-applications-ui hr-applicant-reports">
      <header className="hr-app-heading">
        <div>
          <h1>Applicant reports</h1>
          <p>Select applications and choose which details to include in a printable PDF.</p>
        </div>
      </header>

      {result.status === 'loading' && <p role="status">Loading applications…</p>}
      {result.status === 'error' && (
        <section className="hr-app-panel" role="alert">
          <h2>Could not load applications</h2>
          <p>Check your connection and company verification status.</p>
          <button type="button" className="hr-app-button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
        </section>
      )}
      {result.status === 'ready' && !applications.length && (
        <section className="hr-app-panel">
          <h2>No applications yet</h2>
          <p>Applications to your vacancies will appear here when you receive them.</p>
        </section>
      )}
      {result.status === 'ready' && applications.length > 0 && (
        <form className="hr-applicant-report-form" onSubmit={previewReport}>
          <fieldset className="hr-applicant-report-builder" disabled={generating}>
            <legend className="hr-applicant-report-visually-hidden">Applicant report builder</legend>
            <section className="hr-app-panel hr-applicant-report-selection" aria-labelledby="applicant-report-selection-title">
              <div className="hr-applicant-report-panel-heading">
                <h2 id="applicant-report-selection-title">Select applications</h2>
                <p className="hr-applicant-report-count" role="status">
                  {selectedApplications.length} {selectedApplications.length === 1 ? 'application' : 'applications'} selected
                </p>
              </div>
              <div className="hr-applicant-report-filters">
                <label className="hr-app-filter">
                  <span>Search applications</span>
                  <input type="search" placeholder="Applicant or vacancy" value={search}
                    onChange={event => updateFilter(setSearch, event.target.value)} />
                </label>
                <label className="hr-app-filter">
                  <span>Vacancy filter</span>
                  <select value={vacancyId} onChange={event => updateFilter(setVacancyId, event.target.value)}>
                    <option value="">All vacancies</option>
                    {vacancyId && !hasSelectedVacancy && <option value={vacancyId}>Selected vacancy</option>}
                    {vacancies.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
                <label className="hr-app-filter">
                  <span>Application status</span>
                  <select value={status} onChange={event => updateFilter(setStatus, event.target.value)}>
                    <option value="">All statuses</option>
                    {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="hr-app-filter">
                  <span>Order in report</span>
                  <select value={sort} onChange={event => updateFilter(setSort, event.target.value)}>
                    {Object.entries(sorts).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
                  </select>
                </label>
              </div>
              <div className="hr-applicant-report-selection-tools">
                <div className="hr-applicant-report-actions">
                  <button type="button" className="hr-app-button" disabled={!matching.length} onClick={toggleMatching}>
                    {allMatchingSelected ? 'Deselect matching applications' : `Select all matching (${matching.length})`}
                  </button>
                  <button type="button" className="hr-app-button" disabled={!selectedApplications.length}
                    onClick={() => setSelection(new Set())}>Clear selection</button>
                </div>
                <label className="hr-applicant-report-check">
                  <input type="checkbox" checked={onlySelected}
                    onChange={event => updateFilter(setOnlySelected, event.target.checked)} />
                  <span>Show selected only</span>
                </label>
              </div>
              {rows.length ? <ApplicantRows rows={rows} selection={selection} onToggle={toggleSelection} />
                : <p className="hr-applicant-report-empty">
                  {onlySelected ? 'There are no selected applications matching these filters.' : 'No applications match these filters.'}
                </p>}
              {pageCount > 1 && (
                <nav className="hr-applicant-report-pagination" aria-label="Application selection pages">
                  <button type="button" className="hr-app-button" disabled={visiblePage === 1}
                    onClick={() => setPage(visiblePage - 1)}>Previous</button>
                  <span>Page {visiblePage} of {pageCount}</span>
                  <button type="button" className="hr-app-button" disabled={visiblePage === pageCount}
                    onClick={() => setPage(visiblePage + 1)}>Next</button>
                </nav>
              )}
            </section>

            <section className="hr-app-panel hr-applicant-report-settings" aria-labelledby="applicant-report-settings-title">
              <div className="hr-applicant-report-panel-heading">
                <h2 id="applicant-report-settings-title">Customise report</h2>
              </div>
              <div className="hr-applicant-report-report-details">
                <label className="hr-app-filter">
                  <span>Report title</span>
                  <input type="text" maxLength={120} value={title} placeholder={defaultTitle}
                    onChange={event => setTitle(event.target.value)} />
                </label>
                <label className="hr-app-filter">
                  <span>Internal note <small>(optional)</small></span>
                  <textarea maxLength={1200} rows={2} value={note} onChange={event => setNote(event.target.value)} />
                </label>
              </div>
              <fieldset className="hr-applicant-report-layout">
                <legend>Layout</legend>
                {layouts.map(({ value, label, description }) => (
                  <label key={value}>
                    <input type="radio" name="applicant-report-layout" value={value} checked={layout === value}
                      onChange={() => setLayout(value)} />
                    <span><strong>{label}</strong><small>{description}</small></span>
                  </label>
                ))}
              </fieldset>
              <FieldPicker fields={fields} onChange={setFields} />
              <label className="hr-applicant-report-check hr-applicant-report-resumes">
                <input type="checkbox" checked={includeResumes} onChange={event => setIncludeResumes(event.target.checked)} />
                <span>
                  <strong>Append original submitted resumes</strong>
                  <small>Available PDF copies include every detail as submitted.</small>
                </span>
              </label>
              {error && <p className="hr-app-error" role="alert">{error}</p>}
              <div className="hr-applicant-report-actions">
                <button type="submit" className="hr-app-button hr-app-button--primary" disabled={!selectedApplications.length}>
                  <SideIcon type="document" />{generating ? 'Preparing PDF…' : 'Preview PDF'}
                </button>
              </div>
            </section>
          </fieldset>
        </form>
      )}
      {pdf && <DocumentPreview {...pdf} closeClassName="hr-button secondary"
        downloadClassName="hr-button hr-applicant-report-download" downloadIcon={<Icon name="download" />}
        downloadLabel="Download PDF" onClose={() => setPdf(null)} />}
    </div>
  )
}
