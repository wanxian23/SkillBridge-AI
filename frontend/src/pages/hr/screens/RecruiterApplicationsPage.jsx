import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import applicationIcon from '../../../assets/icons/file-earmark-person.svg'
import AuthMessage from '../../../components/auth/AuthMessage'
import MatchScoreExplanation, { DetailMatchScore, MatchScoreNote } from '../../../components/MatchScoreExplanation'
import ApplicantAssistant from './ApplicantAssistant'
import PaginatedResume from '../../../components/jobseeker/PaginatedResume'
import useApiLoad from '../../../hooks/useApiLoad'
import {
  getRecruiterApplication,
  listRecruiterApplications,
  updateRecruiterApplication,
} from '../../../services/recruiterApplications'
import { buildResumeDocument } from '../../../utils/resumeDocument'
import { formatApplicationSalary } from '../../../utils/applicationSalary'
import { vacancyMatchTone } from '../../../utils/jobSeekerVacancyDisplay'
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
const reviewStatuses = ['IN_REVIEW', 'SHORTLISTED', 'ACCEPTED', 'REJECTED']
const applicantSorts = {
  match: { label: 'Highest match' },
  lowestMatch: { label: 'Lowest match', compare: (a, b) => (a.matchScore ?? Infinity) - (b.matchScore ?? Infinity) },
  newest: { label: 'Newest applied', compare: (a, b) => Date.parse(b.appliedAt) - Date.parse(a.appliedAt) },
  oldest: { label: 'Oldest applied', compare: (a, b) => Date.parse(a.appliedAt) - Date.parse(b.appliedAt) },
  nameAsc: { label: 'Applicant name (A–Z)', compare: (a, b) => a.name.localeCompare(b.name) },
  nameDesc: { label: 'Applicant name (Z–A)', compare: (a, b) => b.name.localeCompare(a.name) },
}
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

const scoreFormat = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const matchCategories = { SKILLS: 'Skills', EDUCATION: 'Education', EXPERIENCE: 'Work experience' }
const evidenceLabels = { MET: 'Meets requirement', NOT_MET: 'Does not meet requirement', BELOW_REQUIRED: 'Below required level', UNKNOWN: 'Evidence needed' }

function MatchScore({ score, status }) {
  return <span className="hr-app-match-score" data-tone={vacancyMatchTone(score)}>
    <span className="hr-app-match-score__value">{score == null ? 'Unavailable' : `${scoreFormat.format(score)}%`}</span>
    {status === 'PROVISIONAL' && <small>Provisional</small>}
  </span>
}

function ApplicantMatch({ match }) {
  if (!match) return null
  return (
    <section className="hr-app-panel hr-app-match">
      <h2 className="hr-app-match-title">Vacancy match</h2>
      <div className="match-score-summary">
        <DetailMatchScore score={match.score} />
        <div className="match-score-summary__details">
          <MatchScoreExplanation match={match} />
        </div>
        <MatchScoreNote score={match.score} profileLabel="the applicant’s current profile" />
      </div>
      {match.status === 'PROVISIONAL' && <p className="hr-app-match-note">Some vacancy requirements are unconfirmed.
        {match.possibleUpperBound != null && ` The score could reach ${scoreFormat.format(match.possibleUpperBound)}% if the missing evidence is confirmed.`}
      </p>}
      <h3 className="match-breakdown-heading">Detailed breakdown</h3>
      {match.categories.map(category => (
        <section className="hr-app-match-category" key={category.name}>
          <div className="hr-app-heading">
            <h4>{matchCategories[category.name]}</h4>
            <span className="hr-app-match-points">{category.status === 'NOT_APPLICABLE' ? 'Not scored' : `${scoreFormat.format(category.earnedPoints)} / ${category.weight} points`}</span>
          </div>
          {category.explanation && <p>{category.explanation}</p>}
          {category.educationEvidence?.qualification && <dl className="hr-app-match-values">
            <div><dt>Recorded qualification</dt><dd>{category.educationEvidence.qualification}</dd></div>
            {category.educationEvidence.fieldOfStudy && <div><dt>Field of study</dt><dd>{category.educationEvidence.fieldOfStudy}</dd></div>}
          </dl>}
          {(category.name === 'SKILLS' ? match.skills.map(skill => ({
            label: skill.name, required: skill.requiredProficiency, recorded: skill.currentProficiency,
            status: skill.status, mandatory: skill.mandatory,
          })) : category.checks ?? []).map((check, index) => (
            <div className="hr-app-match-check" key={`${check.label}-${index}`}>
              <div className="hr-app-match-check__heading">
                <h4>{check.label}{check.mandatory && <small>Required skill</small>}</h4>
                <span className="hr-app-evidence-status" data-evidence={check.status}>{evidenceLabels[check.status] ?? check.status}</span>
              </div>
              <dl className="hr-app-match-values">
                <div><dt>Vacancy requirement</dt><dd>{check.required || 'Not specified'}</dd></div>
                <div><dt>Applicant’s profile</dt><dd>{check.recorded || 'Not recorded'}</dd></div>
              </dl>
            </div>
          ))}
        </section>
      ))}
    </section>
  )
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

function ResumeExport({ document, paper, layout }) {
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  async function exportResume(format) {
    setExporting(true)
    setError('')
    if (!layout || layout.overflow) return
    try {
      if (format === 'pdf') {
        await printResume(paper.current, document.filename)
      } else {
        const { createResumeDocx } = await import('../../../utils/exportResumeDocx')
        const file = await createResumeDocx(document, layout.pages)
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
      <div className="hr-app-decision-buttons hr-app-export-buttons">
        <button className="hr-app-button" disabled={exporting || !layout || layout.overflow} onClick={() => exportResume('pdf')}>PDF</button>
        <button className="hr-app-button" disabled={exporting || !layout || layout.overflow} onClick={() => exportResume('docx')}>Word (.docx)</button>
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
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('match')
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listRecruiterApplications, vacancyId, attempt)
  const applications = result.status === 'ready' ? result.data : []
  const keyword = search.trim().toLowerCase()
  const visible = applications.filter(item =>
    (stage === 'ALL' || item.status === stage)
    && (!keyword || item.name.toLowerCase().includes(keyword) || item.title.toLowerCase().includes(keyword)))
  const compare = applicantSorts[sort].compare
  if (compare) visible.sort(compare)

  function openApplication(id) {
    const query = vacancyId ? `?vacancyId=${encodeURIComponent(vacancyId)}` : ''
    navigate(`/hr/applicants/detail/${encodeURIComponent(id)}${query}`)
  }

  return (
    <div className="hr-applications-ui">
      <header className="hr-app-heading">
        <div>
          <h1>Applicants</h1>
          <p>{vacancyId ? 'Review applications for the selected vacancy.' : 'Review applications for your vacancies.'}</p>
        </div>
        {vacancyId && <button className="hr-app-button" onClick={() => navigate('/hr/applicants/all')}>All vacancies</button>}
      </header>

      {result.status === 'loading' && <p role="status">Loading applications…</p>}
      {result.status === 'error' && <LoadError retry={() => setAttempt(attempt + 1)} />}
      {result.status === 'ready' && (
        <>
          <div className="hr-list-filter-panel hr-app-list-filters" role="group" aria-label="Filter and sort applications">
            <label className="hr-app-filter">
              <span>Search applicants</span>
              <input type="search" placeholder="Search by applicant name or vacancy" value={search}
                onChange={event => setSearch(event.target.value)} />
            </label>
            <label className="hr-app-filter">
              <span>Application status</span>
              <select value={stage} onChange={event => setStage(event.target.value)}>
                <option value="ALL">All statuses</option>
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="hr-app-filter">
              <span>Sort by</span>
              <select value={sort} onChange={event => setSort(event.target.value)}>
                {Object.entries(applicantSorts).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
              </select>
            </label>
          </div>
          <section className="hr-app-panel">
            <div className="hr-app-list-tools">
              <h2>Application list</h2>
              <p>{visible.length} {visible.length === 1 ? 'application' : 'applications'}</p>
            </div>
            <div className="hr-app-table-wrap">
              <table className="hr-app-table">
                <thead><tr>
                  <th scope="col">Applicant</th><th scope="col">Vacancy</th><th scope="col">Applied</th>
                  <th scope="col" className="hr-app-table-center">Match Score</th>
                  <th scope="col" className="hr-app-table-center">Status</th>
                  <th scope="col" className="hr-app-table-center">Action</th>
                </tr></thead>
                <tbody>
                  {visible.map(item => (
                    <tr key={item.id}>
                      <td><strong>{item.name}</strong></td>
                      <td>{item.title}</td>
                      <td>{formatDate(item.appliedAt)}</td>
                      <td className="hr-app-table-center"><MatchScore score={item.matchScore} status={item.matchStatus} /></td>
                      <td className="hr-app-table-center"><StatusBadge status={item.status} /></td>
                      <td className="hr-app-table-center">
                        <div className="hr-vacancy-actions">
                          <span className="hr-vacancy-action">
                            <button type="button" aria-label={`View application for ${item.name}`} onClick={() => openApplication(item.id)}>
                              <span className="hr-remove-skill-icon" aria-hidden="true" style={{ '--icon-url': `url("${applicationIcon}")` }} />
                            </button>
                            <span className="hr-remove-skill-hint" aria-hidden="true">View application</span>
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {visible.length === 0 && <p className="hr-app-empty">
              {keyword || stage !== 'ALL' ? 'No applications match your search and filters.' : 'No applications yet.'}
            </p>}
          </section>
        </>
      )}
    </div>
  )
}

export function RecruiterApplicationDetails({ id }) {
  const paper = useRef(null)
  const [resumeLayout, setResumeLayout] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [decision, setDecision] = useState('')
  const [decisionMessage, setDecisionMessage] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [saved, setSaved] = useState(null)
  const [messageAdded, setMessageAdded] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const result = useApiLoad(getRecruiterApplication, id, attempt)
  const application = saved || result.data
  const addingMessage = Boolean(application?.needsDecisionMessage && decision === application.status)
  const resume = application?.resume
  const resumeDocument = useMemo(() => resume ? buildResumeDocument(resume) : null, [resume])
  const messagePlaceholder = {
    SHORTLISTED: 'Example: You’ve been shortlisted. Please check your email this week for interview scheduling details.',
    ACCEPTED: 'Example: We’d like to offer you the role. Please reply to our email to confirm your proposed start date.',
    REJECTED: 'Example: This role requires hands-on SQL reporting experience. We encourage you to apply again after building a reporting project.',
  }[decision]

  function dismissDecision() {
    setConfirming(false)
    if (addingMessage) setDecision('')
  }

  async function confirmDecision() {
    if (saving || !decision || (messagePlaceholder && !decisionMessage.trim())) return
    setSaving(true)
    setError('')
    try {
      setSaved(await updateRecruiterApplication(id, decision, decisionMessage.trim()))
      setMessageAdded(addingMessage)
      setDecision('')
      setDecisionMessage('')
      setConfirming(false)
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
      <header className="hr-app-heading">
        <h1>{application.name}</h1>
      </header>
      <div className="hr-app-review-layout">
        <div className="hr-app-review-main">
          <section className="hr-app-panel">
            <h2>Application details</h2>
            <dl className="hr-app-facts">
              <div><dt>Vacancy</dt><dd>{application.title}</dd></div>
              <div><dt>Applied on</dt><dd>{formatDate(application.appliedAt)}</dd></div>
              {application.age != null && <div><dt>Age</dt><dd>{application.age} years</dd></div>}
              {application.email && <div><dt>Email</dt><dd><a href={`mailto:${application.email}`}>{application.email}</a></dd></div>}
              {application.phone?.trim() && <div><dt>Phone</dt><dd><a href={`tel:${application.phone}`}>{application.phone}</a></dd></div>}
              <div><dt>Expected salary</dt><dd>{application.salaryMin == null ? 'Not provided' : formatApplicationSalary({
                min: application.salaryMin,
                max: application.salaryMax ?? application.salaryMin,
                period: application.salaryPeriod,
              })}</dd></div>
              {application.updatedAt && <div><dt>Last updated</dt><dd>{formatDate(application.updatedAt)}</dd></div>}
            </dl>
          </section>
          <ApplicantMatch match={application.match} />
          <section className="hr-app-panel">
            <div className="hr-app-panel-heading"><h2>Submitted resume</h2></div>
            {resumeDocument
              ? <PaginatedResume document={resumeDocument} paperRef={paper} onLayout={setResumeLayout} />
              : <p className="hr-app-empty">No resume snapshot is available for this application.</p>}
          </section>
        </div>
        <aside className="hr-app-review-sidebar">
          <section className="hr-app-panel hr-app-decision">
            <h2>Application decision</h2>
            <div className="hr-app-current-status">
              <span>Current status</span><StatusBadge status={application.status} />
            </div>
            {closed.has(application.status) ? <p>This application is closed.</p> : (
              <>
                <label className="hr-app-filter">
                  New status
                  <select value={decision} disabled={saving} onChange={event => {
                    setDecision(event.target.value)
                    setDecisionMessage('')
                    setError('')
                  }}>
                    <option value="">Select a status</option>
                    {reviewStatuses.filter(status => status !== application.status).map(status => (
                      <option key={status} value={status}>{statuses[status]}</option>
                    ))}
                  </select>
                </label>
                <button type="button" className="hr-app-button hr-app-button--primary"
                  disabled={!decision || saving} onClick={() => setConfirming(true)}>Review status change</button>
              </>
            )}
            {application.needsDecisionMessage && <button type="button" className="hr-app-button"
              disabled={saving} onClick={() => {
                if (!addingMessage) setDecisionMessage('')
                setDecision(application.status)
                setError('')
                setConfirming(true)
              }}>Add message to applicant</button>}
            {saved && !decision && <p className="hr-app-success" role="status">
              {messageAdded ? 'Message saved.' : `Status updated to ${statuses[saved.status]}.`}
            </p>}
          </section>
          {resumeDocument && <ResumeExport document={resumeDocument} paper={paper} layout={resumeLayout} />}
        </aside>
      </div>
      <ApplicantAssistant key={application.id} applicationId={application.id}
        applicant={application.name} vacancy={application.title} />
      {confirming && (
        <AuthMessage label="Confirmation" title={addingMessage ? 'Add a message to the applicant' : 'Update application status?'}
          message={addingMessage ? `Add a message for ${application.name} about the ${statuses[decision].toLowerCase()} decision.`
            : `Change ${application.name}’s status from ${statuses[application.status]} to ${statuses[decision]}?`}
          detail={addingMessage ? 'The applicant will see your message in My Applications.' : closed.has(decision)
            ? 'This decision closes the application. The applicant will see your message in My Applications.'
            : messagePlaceholder ? 'The applicant will see your message in My Applications.'
              : 'The applicant will see the new status in My Applications.'}
          action={{ label: saving ? 'Saving…' : addingMessage ? 'Save message' : 'Confirm update', run: confirmDecision,
            disabled: saving || Boolean(messagePlaceholder && !decisionMessage.trim()), danger: !addingMessage && decision === 'REJECTED', keepOpen: true }}
          secondary={saving ? undefined : { label: 'Cancel', run: dismissDecision }}
          onDismiss={saving ? undefined : dismissDecision}>
          {messagePlaceholder && <label className="hr-app-decision-message">
            <span>{decision === 'REJECTED' ? 'Reason for rejection' : 'Message to applicant'} <span aria-hidden="true">*</span></span>
            <textarea value={decisionMessage} onChange={event => setDecisionMessage(event.target.value)}
              placeholder={messagePlaceholder} rows={4} maxLength={2000} required disabled={saving} />
          </label>}
          {error && <p className="hr-app-error" role="alert">{error}</p>}
        </AuthMessage>
      )}
    </div>
  )
}
