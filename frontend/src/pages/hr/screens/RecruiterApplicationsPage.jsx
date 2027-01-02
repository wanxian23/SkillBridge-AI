import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import applicationIcon from '../../../assets/icons/eye.svg'
import AuthMessage from '../../../components/auth/AuthMessage'
import DocumentPreview from '../../../components/common/DocumentPreview'
import SubmittedResumePdf from '../../../components/common/SubmittedResumePdf'
import MatchScoreExplanation, { DetailMatchScore, MatchScoreNote } from '../../../components/MatchScoreExplanation'
import ApplicantAssistant from './ApplicantAssistant'
import { SideIcon } from '../HrShared'
import RecruitmentPageNav from '../RecruitmentPageNav'
import PaginatedResume from '../../../components/jobseeker/PaginatedResume'
import useApiLoad from '../../../hooks/useApiLoad'
import {
  getRecruiterApplication,
  listRecruiterApplications,
  recruiterApplicantPhotoUrl,
  recruiterApplicationStatuses as statuses,
  updateRecruiterApplication,
} from '../../../services/recruiterApplications'
import { buildResumeDocument } from '../../../utils/resumeDocument'
import { formatApplicationSalary } from '../../../utils/applicationSalary'
import { vacancyMatchTone } from '../../../utils/jobSeekerVacancyDisplay'
import { printResume } from '../../../utils/printResume'
import '../../../styles/hr-applications.css'
import '../../../styles/hr-applicant-detail.css'

const closed = new Set(['ACCEPTED', 'REJECTED', 'WITHDRAWN'])
const reviewStatuses = ['IN_REVIEW', 'SHORTLISTED', 'ACCEPTED', 'REJECTED']
const decisionMessageDrafts = {
  SHORTLISTED: 'Thank you for applying. You’ve been shortlisted for the next stage. We’ll contact you with more information about the next steps.',
  ACCEPTED: 'Congratulations! We’d like to offer you the role. We’ll be in touch to discuss the offer and confirm the next steps.',
  REJECTED: 'Thank you for applying and for your interest in the role. After reviewing your application, we’ve decided not to move forward. We appreciate your time and wish you well in your job search.',
}
const applicantViews = [
  { value: 'ALL', label: 'All Applicants' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'ACCEPTED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
]
const matchViews = [
  { value: 'ALL', label: 'All matches' },
  { value: 'HIGH', label: '50% and above' },
  { value: 'LOW', label: 'Below 50%' },
  { value: 'UNKNOWN', label: 'Score unavailable' },
]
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

function applicantInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase()
}

function ApplicantSectionHeading({ icon, children }) {
  return <h2 className="hr-applicant-detail__section-title"><span><SideIcon type={icon} /></span>{children}</h2>
}

function ApplicantPhoto({ application }) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const [photoFailed, setPhotoFailed] = useState(false)
  if (!application.hasProfilePhoto || photoFailed) {
    return <span className="hr-applicant-detail__initials" aria-hidden="true">{applicantInitials(application.name)}</span>
  }

  const url = recruiterApplicantPhotoUrl(application.id)
  return (
    <>
      <button type="button" className="hr-applicant-detail__photo" aria-label={`View profile photo of ${application.name}`}
        aria-haspopup="dialog" onClick={() => setPreviewOpen(true)}>
        <img src={url} alt="" onError={() => setPhotoFailed(true)} />
      </button>
      {previewOpen && <div className="hr-applicant-photo-preview">
        <DocumentPreview title={`${application.name}’s profile photo`} evidenceUrl={url}
          closeClassName="hr-app-button" onClose={() => setPreviewOpen(false)} />
      </div>}
    </>
  )
}

function StatusBadge({ status }) {
  return <span className="hr-app-status" data-status={status}>{statuses[status] || status}</span>
}

const scoreFormat = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const matchCategories = { SKILLS: 'Skills', EDUCATION: 'Education', EXPERIENCE: 'Work experience' }
const matchCategoryIcons = { SKILLS: 'checklist', EDUCATION: 'education', EXPERIENCE: 'briefcase' }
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
      <ApplicantSectionHeading icon="checklist">Vacancy match</ApplicantSectionHeading>
      <div className="match-score-summary">
        <DetailMatchScore score={match.score} />
        <div className="match-score-summary__details">
          <MatchScoreExplanation match={match}
            renderCategoryIcon={name => <SideIcon type={matchCategoryIcons[name] ?? 'checklist'} />} />
        </div>
        <MatchScoreNote score={match.score} profileLabel="the applicant’s current profile" />
      </div>
      {match.status === 'PROVISIONAL' && <p className="hr-app-match-note">Some vacancy requirements are unconfirmed.
        {match.possibleUpperBound != null && ` The score could reach ${scoreFormat.format(match.possibleUpperBound)}% if the missing evidence is confirmed.`}
      </p>}
      {match.categories.length > 0 && (
        <section className="hr-app-breakdown" aria-labelledby="hr-app-breakdown-title">
          <h3 className="match-breakdown-heading" id="hr-app-breakdown-title">Detailed breakdown</h3>
          {match.categories.map(category => <ApplicantMatchCategory key={category.name} category={category} skills={match.skills} />)}
        </section>
      )}
    </section>
  )
}

function ApplicantMatchCategory({ category, skills }) {
  const checks = category.name === 'SKILLS' ? skills.map(skill => ({
    label: skill.name, required: skill.requiredProficiency, recorded: skill.currentProficiency,
    status: skill.status, mandatory: skill.mandatory,
  })) : category.checks ?? []
  const education = category.educationEvidence
  return (
    <section className="hr-app-match-category">
      <header className="hr-app-breakdown__category-heading">
        <h4><SideIcon type={matchCategoryIcons[category.name] ?? 'checklist'} />{matchCategories[category.name] ?? category.name}</h4>
        <span className="hr-app-match-points">
          {category.status === 'NOT_APPLICABLE' ? 'Not scored' : `${scoreFormat.format(category.earnedPoints)} / ${category.weight} points`}
        </span>
      </header>
      {category.explanation && <p className="hr-app-breakdown__description">{category.explanation}</p>}
      {education?.qualification && (
        <dl className="hr-app-match-values hr-app-breakdown__education">
          <div><dt>Recorded qualification</dt><dd>{education.qualification}</dd></div>
          {education.fieldOfStudy && <div><dt>Field of study</dt><dd>{education.fieldOfStudy}</dd></div>}
        </dl>
      )}
      {checks.length > 0 && (
        <ul className="hr-app-breakdown__checks">
          {checks.map((check, index) => (
            <li className="hr-app-breakdown__check" key={`${check.label}-${index}`}>
              <div className="hr-app-breakdown__check-name">
                <h5>{check.label}</h5>
                {check.mandatory && <span>Required skill</span>}
              </div>
              <dl className="hr-app-match-values">
                <div><dt>Vacancy requirement</dt><dd>{check.required || 'Not specified'}</dd></div>
                <div><dt>Applicant evidence</dt><dd>{check.recorded || 'Not recorded'}</dd></div>
              </dl>
              <span className="hr-app-evidence-status" data-evidence={check.status}>{evidenceLabels[check.status] ?? check.status}</span>
            </li>
          ))}
        </ul>
      )}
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

function ResumeExport({ document, paper, layout, wordOnly = false }) {
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  async function exportResume(format) {
    if (!wordOnly && (!layout || layout.overflow)) return
    setExporting(true)
    setError('')
    try {
      if (format === 'pdf') {
        await printResume(paper.current, document.filename)
      } else {
        const { createResumeDocx } = await import('../../../utils/exportResumeDocx')
        const file = await createResumeDocx(document, layout?.pages)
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

  if (wordOnly) {
    return <>
      <button className="hr-app-button" type="button" disabled={exporting} onClick={() => exportResume('docx')}>Word (.docx)</button>
      {error && <p className="hr-app-error" role="alert">{error}</p>}
    </>
  }

  return (
    <section className="hr-applicant-detail__export" aria-label="Export resume">
      <div className="hr-applicant-detail__export-copy">
        <h3>Export resume</h3>
        <p>For PDF, choose Save as PDF in the print dialog.</p>
      </div>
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
  const [params, setParams] = useSearchParams()
  const vacancyId = params.get('vacancyId') || ''
  const [stage, setStage] = useState('ALL')
  const view = applicantViews.find(option => option.value === params.get('view'))?.value ?? 'ALL'
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('match')
  const [selectedIds, setSelectedIds] = useState([])
  const [confirmReject, setConfirmReject] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [rejectError, setRejectError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listRecruiterApplications, vacancyId, attempt)
  const applications = result.status === 'ready' ? result.data : []
  const keyword = search.trim().toLowerCase()
  const activeStage = view === 'ALL' ? stage : view
  const matchView = matchViews.find(option => option.value === params.get('match'))?.value ?? 'ALL'
  const activeMatchView = closed.has(activeStage) ? 'ALL' : matchView
  const statusScopedApplications = applications.filter(item => activeStage === 'ALL' || item.status === activeStage)
  const visible = applications.filter(item =>
    (activeStage === 'ALL' || item.status === activeStage)
    && (activeMatchView === 'ALL'
      || (activeMatchView === 'LOW' && item.matchScore != null && item.matchScore < 50)
      || (activeMatchView === 'HIGH' && item.matchScore != null && item.matchScore >= 50)
      || (activeMatchView === 'UNKNOWN' && item.matchScore == null))
    && (!keyword || item.name.toLowerCase().includes(keyword) || item.title.toLowerCase().includes(keyword)))
  const compare = applicantSorts[sort].compare
  if (compare) visible.sort(compare)
  const eligibleForBulkReject = visible.filter(item => item.matchScore != null && item.matchScore < 50 && !closed.has(item.status))
  const selectedForReject = eligibleForBulkReject.filter(item => selectedIds.includes(item.id))
  const allEligibleSelected = eligibleForBulkReject.length > 0 && eligibleForBulkReject.every(item => selectedIds.includes(item.id))
  const reportQuery = new URLSearchParams({ sort })
  if (vacancyId) reportQuery.set('vacancyId', vacancyId)
  if (activeStage !== 'ALL') reportQuery.set('status', activeStage)
  if (activeMatchView !== 'ALL') reportQuery.set('match', activeMatchView)
  if (search.trim()) reportQuery.set('search', search.trim())

  function setView(value) {
    const next = new URLSearchParams(params)
    if (value === 'ALL') next.delete('view')
    else next.set('view', value)
    if (closed.has(value)) next.delete('match')
    setParams(next)
    setSelectedIds([])
  }

  function setMatchBand(value) {
    const next = new URLSearchParams(params)
    if (value === 'ALL') next.delete('match')
    else next.set('match', value)
    setParams(next)
    setSelectedIds([])
    setRejectError('')
  }

  async function rejectSelectedLowMatches() {
    const selected = eligibleForBulkReject.filter(item => selectedIds.includes(item.id))
    if (!selected.length || rejecting) return
    setRejecting(true)
    setRejectError('')
    let failed = 0
    for (const item of selected) {
      try {
        await updateRecruiterApplication(item.id, 'REJECTED', decisionMessageDrafts.REJECTED)
      } catch {
        failed += 1
      }
    }
    setRejecting(false)
    setConfirmReject(false)
    setSelectedIds([])
    setAttempt(value => value + 1)
    if (failed) setRejectError(`${selected.length - failed} rejected. ${failed} could not be updated; reload and review those applications.`)
  }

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
        {vacancyId && <Link className="hr-app-button" to="/hr/applicants/all">All vacancies</Link>}
      </header>
      <RecruitmentPageNav type="applicants" />

      {result.status === 'loading' && <p role="status">Loading applications…</p>}
      {result.status === 'error' && <LoadError retry={() => setAttempt(attempt + 1)} />}
      {result.status === 'ready' && (
        <>
          <div className="adm-catalogue-views adm-management-list-views hr-app-views" role="group" aria-label="Applicant views">
            {applicantViews.map(({ value, label }) => (
              <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>
                {label}
                {value !== 'ALL' && <span>{applications.filter(item => item.status === value).length}</span>}
              </button>
            ))}
          </div>
          {!closed.has(activeStage) && <div className="hr-app-match-views" role="group" aria-label="Filter applicants by match score">
            {matchViews.map(({ value, label }) => {
              const count = statusScopedApplications.filter(item => value === 'ALL'
                || (value === 'LOW' && item.matchScore != null && item.matchScore < 50)
                || (value === 'HIGH' && item.matchScore != null && item.matchScore >= 50)
                || (value === 'UNKNOWN' && item.matchScore == null)).length
              return <button key={value} type="button" aria-pressed={activeMatchView === value}
                onClick={() => setMatchBand(value)}>{label}<span>{count}</span></button>
            })}
          </div>}
          <div className="hr-list-filter-panel hr-app-list-filters" role="group" aria-label="Filter and sort applications">
            <label className="hr-app-filter">
              <span>Search applicants</span>
              <input type="search" placeholder="Search by applicant name or vacancy" value={search}
                onChange={event => {
                  setSearch(event.target.value)
                  setSelectedIds([])
                }} />
            </label>
            {view === 'ALL' && <label className="hr-app-filter">
              <span>Application status</span>
              <select value={stage} onChange={event => {
                setStage(event.target.value)
                setSelectedIds([])
                if (closed.has(event.target.value)) {
                  const next = new URLSearchParams(params)
                  next.delete('match')
                  setParams(next)
                }
              }}>
                <option value="ALL">All statuses</option>
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>}
            <label className="hr-app-filter">
              <span>Sort by</span>
              <select value={sort} onChange={event => setSort(event.target.value)}>
                {Object.entries(applicantSorts).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
              </select>
            </label>
          </div>
          <section className="hr-app-panel hr-applicant-register" aria-labelledby="hr-applicant-list-title">
            {activeMatchView === 'LOW' && <aside className="hr-app-low-match-note">
              <strong>Below 50% match</strong>
              <span>Select applicants to include them in a report. Open applications can also be rejected together after confirmation. AI assistance is available when enabled for that vacancy; it does not reject applicants automatically.</span>
            </aside>}
            <div className="hr-app-list-tools">
              <h2 id="hr-applicant-list-title">Application list</h2>
              <p>{visible.length} {visible.length === 1 ? 'application' : 'applications'}</p>
              <Link className="hr-app-button hr-applicant-register__report-link"
                to={{ pathname: '/hr/applicants/reports', search: reportQuery.toString() }}
                state={{ applicationIds: selectedIds }}>
                Generate Report{selectedIds.length ? ` (${selectedIds.length})` : ''}
              </Link>
              {activeMatchView === 'LOW' && <div className="hr-app-bulk-controls">
                <button type="button" className="hr-app-button" disabled={!eligibleForBulkReject.length || rejecting}
                  aria-label={`${allEligibleSelected ? 'Deselect' : 'Select'} all open applications below 50%`}
                  onClick={() => setSelectedIds(ids => {
                    const eligibleIds = new Set(eligibleForBulkReject.map(item => item.id))
                    return allEligibleSelected
                      ? ids.filter(id => !eligibleIds.has(id))
                      : [...new Set([...ids, ...eligibleIds])]
                  })}>{allEligibleSelected ? 'Deselect all' : 'Select all'}</button>
                {selectedForReject.length > 0 && <button type="button" className="hr-app-button hr-app-button--danger"
                  disabled={rejecting} onClick={() => setConfirmReject(true)}>Reject selected ({selectedForReject.length})</button>}
              </div>}
            </div>
            {rejectError && <p className="hr-app-error" role="alert">{rejectError}</p>}
            {visible.length > 0 ? <div className="hr-app-table-wrap">
              <table className="hr-app-table" role="table" aria-labelledby="hr-applicant-list-title">
                <thead role="rowgroup"><tr role="row">
                  <th scope="col">Applicant</th><th scope="col">Vacancy</th>
                  <th scope="col" className="hr-app-table-center">Date Applied</th>
                  <th scope="col" className="hr-app-table-center">Match Score</th>
                  <th scope="col" className="hr-app-table-center">Status</th>
                  <th scope="col" className="hr-app-table-center">Action</th>
                </tr></thead>
                <tbody role="rowgroup">
                  {visible.map(item => (
                    <tr key={item.id} role="row">
                      <td role="cell">
                        <div className="hr-applicant-register__person">
                          <input className="hr-applicant-register__select" type="checkbox"
                            aria-label={`Select ${item.name} for the report${activeMatchView === 'LOW' && !closed.has(item.status) ? ' or bulk rejection' : ''}`}
                            checked={selectedIds.includes(item.id)}
                            onChange={event => {
                              const checked = event.target.checked
                              setSelectedIds(ids => checked ? [...ids, item.id] : ids.filter(id => id !== item.id))
                            }} />
                          <ApplicantTableAvatar application={item} />
                          <strong>{item.name}</strong>
                        </div>
                      </td>
                      <td role="cell" className="hr-applicant-register__vacancy">{item.title}</td>
                      <td role="cell" className="hr-app-table-center hr-applicant-register__date">
                        <span className="hr-applicant-register__mobile-label" aria-hidden="true">Applied </span>
                        <time dateTime={item.appliedAt}>{formatDate(item.appliedAt)}</time>
                      </td>
                      <td role="cell" className="hr-app-table-center hr-applicant-register__score">
                        <span className="hr-applicant-register__mobile-label" aria-hidden="true">Match </span>
                        <MatchScore score={item.matchScore} status={item.matchStatus} />
                      </td>
                      <td role="cell" className="hr-app-table-center hr-applicant-register__status"><StatusBadge status={item.status} /></td>
                      <td role="cell" className="hr-app-table-center hr-applicant-register__actions">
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
            </div> : <p className="hr-app-empty">
              {keyword || (view === 'ALL' && stage !== 'ALL') ? 'No applications match your search and filters.'
                : 'No applications in this view.'}
            </p>}
          </section>
          {confirmReject && <AuthMessage label="Confirmation" title="Reject selected applications?"
            message={`Reject ${selectedForReject.length} selected application${selectedForReject.length === 1 ? '' : 's'} with a match score below 50%?`}
            detail="Each applicant will receive the standard rejection message and an application status notification. This action closes the selected applications."
            action={{ label: rejecting ? 'Rejecting…' : `Reject ${selectedForReject.length} application${selectedForReject.length === 1 ? '' : 's'}`,
              run: rejectSelectedLowMatches, disabled: rejecting, danger: true, keepOpen: true }}
            secondary={rejecting ? undefined : { label: 'Cancel', run: () => setConfirmReject(false) }}
            onDismiss={rejecting ? undefined : () => setConfirmReject(false)} />}
        </>
      )}
    </div>
  )
}

function ApplicantTableAvatar({ application }) {
  const [photoFailed, setPhotoFailed] = useState(false)
  return (
    <span aria-hidden="true">
      {application.hasProfilePhoto && !photoFailed
        ? <img src={recruiterApplicantPhotoUrl(application.id)} alt="" loading="lazy" onError={() => setPhotoFailed(true)} />
        : applicantInitials(application.name)}
    </span>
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
  const requiresDecisionMessage = Boolean(decisionMessageDrafts[decision])

  function dismissDecision() {
    setConfirming(false)
    if (addingMessage) setDecision('')
  }

  async function confirmDecision() {
    if (saving || !decision || (requiresDecisionMessage && !decisionMessage.trim())) return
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
    <div className="hr-applications-ui hr-applicant-detail">
      <header className="hr-app-panel hr-applicant-detail__heading">
        <div className="hr-applicant-detail__identity">
          <ApplicantPhoto key={application.id} application={application} />
          <h1>{application.name}</h1>
        </div>
        <StatusBadge status={application.status} />
      </header>
      <div className="hr-app-review-layout">
          <section className="hr-app-panel hr-applicant-detail__facts">
            <ApplicantSectionHeading icon="person">Application details</ApplicantSectionHeading>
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
          <section className="hr-app-panel hr-applicant-detail__resume">
            <ApplicantSectionHeading icon="document">Submitted resume</ApplicantSectionHeading>
            {application.hasResumePdf
              ? <SubmittedResumePdf key={application.id} endpoint={`/recruiters/applications/${encodeURIComponent(application.id)}/submitted-resume/pdf`}
                filename={resumeDocument?.filename || 'Submitted resume'} actionClassName="hr-app-button">
                {resumeDocument && <ResumeExport document={resumeDocument} wordOnly />}
              </SubmittedResumePdf>
              : resumeDocument
              ? <>
                <ResumeExport document={resumeDocument} paper={paper} layout={resumeLayout} />
                <PaginatedResume document={resumeDocument} paperRef={paper} onLayout={setResumeLayout} />
              </>
              : <p className="hr-app-empty">No resume snapshot is available for this application.</p>}
          </section>
          <section className="hr-app-panel hr-app-decision">
            <ApplicantSectionHeading icon="shield">Application decision</ApplicantSectionHeading>
            {closed.has(application.status) ? <p>This application is closed.</p> : (
              <>
                <label className="hr-app-filter">
                  New status
                  <select value={decision} disabled={saving} onChange={event => {
                    setDecision(event.target.value)
                    setDecisionMessage(decisionMessageDrafts[event.target.value] ?? '')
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
                if (!addingMessage) setDecisionMessage(decisionMessageDrafts[application.status] ?? '')
                setDecision(application.status)
                setError('')
                setConfirming(true)
              }}>Add message to applicant</button>}
            {saved && !decision && <p className="hr-app-success" role="status">
              {messageAdded ? 'Message saved.' : `Status updated to ${statuses[saved.status]}.`}
            </p>}
          </section>
      </div>
      {application.aiAssistLowMatch && application.matchScore != null && application.matchScore < 50 &&
        <ApplicantAssistant key={application.id} applicationId={application.id}
          applicant={application.name} vacancy={application.title} />}
      {confirming && (
        <AuthMessage label="Confirmation" title={addingMessage ? 'Add a message to the applicant' : 'Update application status?'}
          message={addingMessage ? `Add a message for ${application.name} about the ${statuses[decision].toLowerCase()} decision.`
            : `Change ${application.name}’s status from ${statuses[application.status]} to ${statuses[decision]}?`}
          detail={addingMessage ? 'The applicant will see your message in My Applications.' : closed.has(decision)
            ? 'This decision closes the application. The applicant will see your message in My Applications.'
            : requiresDecisionMessage ? 'The applicant will see your message in My Applications.'
              : 'The applicant will see the new status in My Applications.'}
          action={{ label: saving ? 'Saving…' : addingMessage ? 'Save message' : 'Confirm update', run: confirmDecision,
            disabled: saving || (requiresDecisionMessage && !decisionMessage.trim()), danger: !addingMessage && decision === 'REJECTED', keepOpen: true }}
          secondary={saving ? undefined : { label: 'Cancel', run: dismissDecision }}
          onDismiss={saving ? undefined : dismissDecision}>
          {requiresDecisionMessage && <label className="hr-app-decision-message">
            <span>{decision === 'REJECTED' ? 'Reason for rejection' : 'Message to applicant'} <span aria-hidden="true">*</span></span>
            <textarea value={decisionMessage} onChange={event => setDecisionMessage(event.target.value)}
              rows={4} maxLength={2000} required disabled={saving} />
          </label>}
          {error && <p className="hr-app-error" role="alert">{error}</p>}
        </AuthMessage>
      )}
    </div>
  )
}
