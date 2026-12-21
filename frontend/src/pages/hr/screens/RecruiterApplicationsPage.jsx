import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ResumeDocument from '../../../components/jobseeker/ResumeDocument'
import useApiLoad from '../../../hooks/useApiLoad'
import {
  getRecruiterApplication,
  listRecruiterApplications,
  updateRecruiterApplication,
} from '../../../services/recruiterApplications'
import { buildResumeDocument } from '../../../utils/resumeDocument'
import { printResume } from '../../../utils/printResume'
import '../../../styles/hr-applications.css'

const statuses = {
  SUBMITTED: 'Submitted',
  IN_REVIEW: 'In review',
  SHORTLISTED: 'Shortlisted',
  ACCEPTED: 'Approved',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}
const closed = new Set(['ACCEPTED', 'REJECTED', 'WITHDRAWN'])
const dateFormat = new Intl.DateTimeFormat('en-MY', {
  dateStyle: 'medium',
  timeZone: 'Asia/Kuala_Lumpur',
})

function formatDate(value) {
  return value ? dateFormat.format(new Date(value)) : '—'
}

function StatusBadge({ status }) {
  return <span className="hr-app-status" data-status={status}>{statuses[status] || status}</span>
}

function LoadError({ retry }) {
  return (
    <section className="hr-app-panel" role="alert">
      <h2>Could not load applications</h2>
      <p>Check your connection and company verification status.</p>
      <button className="hr-app-button" onClick={retry}>Try again</button>
    </section>
  )
}

function ResumeExport({ resume, paper }) {
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  async function exportResume(format) {
    setExporting(true)
    setError('')
    const document = buildResumeDocument(resume)
    try {
      if (format === 'pdf') {
        await printResume(paper.current, document.filename)
      } else {
        const { createResumeDocx } = await import('../../../utils/exportResumeDocx')
        const file = await createResumeDocx(document)
        const url = URL.createObjectURL(file)
        const download = window.document.createElement('a')
        download.href = url
        download.download = `${document.filename}.docx`
        download.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch {
      setError('Could not export the resume. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <section className="hr-app-panel">
      <h2>Export resume</h2>
      <p>Download the submitted version. For PDF, choose Save as PDF in the print dialog.</p>
      <div className="hr-app-decision-buttons">
        <button className="hr-app-button" disabled={exporting} onClick={() => exportResume('pdf')}>PDF</button>
        <button className="hr-app-button" disabled={exporting} onClick={() => exportResume('docx')}>Word (.docx)</button>
      </div>
      {error && <p className="hr-app-error" role="alert">{error}</p>}
    </section>
  )
}

export function RecruiterApplicationsPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const vacancyId = params.get('vacancyId') || ''
  const [stage, setStage] = useState('ALL')
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listRecruiterApplications, vacancyId, attempt)
  const applications = result.status === 'ready' ? result.data : []
  const visible = applications.filter(item => stage === 'ALL' || item.status === stage)

  function openApplication(id) {
    const query = vacancyId ? `?vacancyId=${encodeURIComponent(vacancyId)}` : ''
    navigate(`/hr/applicants/detail/${encodeURIComponent(id)}${query}`)
  }

  return (
    <div className="hr-applications-ui">
      <header className="hr-app-heading">
        <div>
          <span className="hr-app-eyebrow">Recruitment</span>
          <h1>Applicants</h1>
          <p>{vacancyId ? 'Review applications for the selected vacancy.' : 'Review applications for your vacancies.'}</p>
        </div>
        {vacancyId && <button className="hr-app-button" onClick={() => navigate('/hr/applicants/all')}>All vacancies</button>}
      </header>

      {result.status === 'loading' && <p role="status">Loading applications…</p>}
      {result.status === 'error' && <LoadError retry={() => setAttempt(attempt + 1)} />}
      {result.status === 'ready' && (
        <section className="hr-app-panel">
          <div className="hr-app-list-tools">
            <div>
              <h2>Application list</h2>
              <p>{visible.length} {visible.length === 1 ? 'application' : 'applications'}</p>
            </div>
            <label className="hr-app-filter">
              <span>Application status</span>
              <select value={stage} onChange={event => setStage(event.target.value)}>
                <option value="ALL">All statuses</option>
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
          <div className="hr-app-table-wrap">
            <table className="hr-app-table">
              <thead><tr><th>Applicant</th><th>Vacancy</th><th>Applied</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {visible.map(item => (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.title}</td>
                    <td>{formatDate(item.appliedAt)}</td>
                    <td><StatusBadge status={item.status} /></td>
                    <td><button className="hr-app-button" onClick={() => openApplication(item.id)}>View application</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visible.length === 0 && <p className="hr-app-empty">No applications in this status.</p>}
        </section>
      )}
    </div>
  )
}

export function RecruiterApplicationDetails({ id }) {
  const navigate = useNavigate()
  const paper = useRef(null)
  const [params] = useSearchParams()
  const [attempt, setAttempt] = useState(0)
  const [decision, setDecision] = useState('')
  const [saved, setSaved] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const result = useApiLoad(getRecruiterApplication, id, attempt)
  const application = saved || result.data
  const vacancyId = params.get('vacancyId')

  function back() {
    const query = vacancyId ? `?vacancyId=${encodeURIComponent(vacancyId)}` : ''
    navigate(`/hr/applicants/all${query}`)
  }

  async function confirmDecision() {
    setSaving(true)
    setError('')
    try {
      setSaved(await updateRecruiterApplication(id, decision))
      setDecision('')
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not update this application. Refresh and try again.')
    } finally {
      setSaving(false)
    }
  }

  if (result.status === 'loading') return <p role="status">Loading application…</p>
  if (result.status === 'error') return <LoadError retry={() => setAttempt(attempt + 1)} />
  if (!application) return null

  return (
    <div className="hr-applications-ui">
      <button className="hr-app-back" onClick={back}>← Back to applicants</button>
      <header className="hr-app-heading">
        <div>
          <span className="hr-app-eyebrow">Application review</span>
          <h1>{application.name}</h1>
          <p>{application.title} · Applied {formatDate(application.appliedAt)}</p>
        </div>
        <StatusBadge status={application.status} />
      </header>
      <div className="hr-app-review-layout">
        <section className="hr-app-panel hr-app-resume-panel">
          <div className="hr-app-panel-heading">
            <h2>Submitted resume</h2>
            <p>Resume provided with this application.</p>
          </div>
          {application.resume
            ? <div className="hr-app-resume"><ResumeDocument document={buildResumeDocument(application.resume)} paperRef={paper} /></div>
            : <p className="hr-app-empty">No resume snapshot is available for this application.</p>}
        </section>
        <aside className="hr-app-review-sidebar">
          {application.resume && <ResumeExport resume={application.resume} paper={paper} />}
          <section className="hr-app-panel">
            <h2>Application details</h2>
            <dl className="hr-app-facts">
              <div><dt>Vacancy</dt><dd>{application.title}</dd></div>
              <div><dt>Email</dt><dd><a href={`mailto:${application.email}`}>{application.email}</a></dd></div>
              {application.salaryMin != null && (
                <div><dt>Expected salary</dt><dd>MYR {application.salaryMin}–{application.salaryMax} / {application.salaryPeriod?.toLowerCase()}</dd></div>
              )}
              {application.updatedAt && <div><dt>Last updated</dt><dd>{formatDate(application.updatedAt)}</dd></div>}
            </dl>
          </section>
          <section className="hr-app-panel">
            <h2>Review decision</h2>
            {closed.has(application.status) ? <p>This application is closed.</p> : (
              <>
                <p>Choose a status after reviewing the resume.</p>
                <div className="hr-app-decision-buttons">
                  {['IN_REVIEW', 'SHORTLISTED', 'ACCEPTED', 'REJECTED'].filter(status => status !== application.status).map(status => (
                    <button key={status} className="hr-app-button" data-action={status}
                      disabled={saving} onClick={() => setDecision(status)}>{statuses[status]}</button>
                  ))}
                </div>
                {decision && (
                  <div className="hr-app-confirm">
                    <p>Confirm status change to <strong>{statuses[decision]}</strong>?</p>
                    <div className="hr-app-decision-buttons">
                      <button className="hr-app-button" data-action={decision} disabled={saving} onClick={confirmDecision}>Confirm</button>
                      <button className="hr-app-button" disabled={saving} onClick={() => setDecision('')}>Cancel</button>
                    </div>
                  </div>
                )}
              </>
            )}
            {error && <p className="hr-app-error" role="alert">{error}</p>}
          </section>
        </aside>
      </div>
    </div>
  )
}
