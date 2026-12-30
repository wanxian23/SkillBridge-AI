import { useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import AuthMessage from '../../components/auth/AuthMessage'
import Button from '../../components/jobseeker/Button'
import Card from '../../components/jobseeker/Card'
import JobFact from '../../components/jobseeker/JobFact'
import PageHeading from '../../components/jobseeker/PageHeading'
import ResumeStudioPagination from '../../components/jobseeker/ResumeStudioPagination'
import useApiLoad from '../../hooks/useApiLoad'
import { getApplicationResume, listApplications, submitApplication } from '../../services/jobSeekerApplications'
import { getJobSeekerVacancy } from '../../services/jobSeekerVacancies'
import { getResume, listResumes } from '../../services/resumeDrafts'
import { getCurrentUser } from '../../services/auth'
import { vacancySalary } from '../../utils/jobSeekerVacancyDisplay'
import { buildResumeDocument } from '../../utils/resumeDocument'
import { missingResumeDetails } from '../../utils/resumeEntries'
import { formatApplicationSalary, parseApplicationSalary } from '../../utils/applicationSalary'
import { captureSubmittedResume } from '../../utils/captureSubmittedResume'
import '../../styles/jobseeker/ResumePreview.css'
import '../../styles/jobseeker/ReviewApplication.css'

const loadApplicant = (_key, signal) => getCurrentUser(signal)
const loadDraft = async (id, signal) => ({ resume: await getResume(id, signal) })
const noResume = async () => null

export default function ReviewApplicationPage() {
  const { jobId } = useParams()
  return <ApplicationReview key={jobId} jobId={jobId} />
}

function ApplicationReview({ jobId }) {
  const navigate = useNavigate()
  const [resumeId, setResumeId] = useState('')
  const [resumeAttempt, setResumeAttempt] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(null)
  const [error, setError] = useState('')
  const [overflow, setOverflow] = useState(false)
  const paper = useRef(null)
  const [salary, setSalary] = useState({ min: '', max: '', period: 'MONTH' })
  const { expectedSalary, error: salaryError } = parseApplicationSalary(salary)
  const vacancyResult = useApiLoad(getJobSeekerVacancy, jobId)
  const applicationsResult = useApiLoad(listApplications)
  const library = useApiLoad(listResumes)
  const selected = library.data?.find(resume => resume.id === resumeId)
  const draft = Boolean(selected && selected.status !== 'READY')
  const resumeResult = useApiLoad(selected ? (draft ? loadDraft : getApplicationResume) : noResume, resumeId, resumeAttempt)
  const review = resumeResult.data
  const canSubmit = Boolean(selected && review?.revision && applicationsResult.status === 'ready'
    && !salaryError && !submitting && !submitted && !overflow)
  const applicant = useApiLoad(loadApplicant).data
  const existing = applicationsResult.data?.find(application => application.jobId === jobId)
  const { vacancy } = vacancyResult.data ?? {}
  const advertisedSalary = vacancy && vacancySalary(vacancy)
  const back = `/jobseeker/jobs/${jobId}`
  const salaryStep = <ExpectedSalaryStep salary={salary} onChange={setSalary} error={salaryError}
    disabled={submitting || Boolean(submitted)} />

  async function submit() {
    if (!canSubmit) return
    setConfirming(false)
    setSubmitting(true)
    setError('')
    try {
      const resumePages = await captureSubmittedResume(paper.current)
      setSubmitted(await submitApplication({ jobId, resumeId, revision: review.revision, expectedSalary, resumePages }))
    } catch (failure) {
      const status = failure.response?.status
      if (status === 409 || status === 404) setResumeAttempt(current => current + 1)
      setError(failure.response?.data?.message || (failure.response ? '' : failure.message)
        || 'Could not submit the application. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function openStatus() {
    navigate(`/jobseeker/applications/${submitted.id}`, { replace: true })
  }

  if (existing) return <Navigate to={`/jobseeker/applications/${existing.id}`} replace />

  return (
    <div className="js-page js-review">
      <PageHeading title="Review your application" subtitle="Choose a saved resume, review it, then submit your application." />
      {applicationsResult.status === 'loading' ? (
        <p role="status">Checking application…</p>
      ) : vacancy ? (
        <>
          <Card className="js-review-vacancy">
            <div className="js-detail-identity">
              <JobFact icon="employment" />
              <div>
                <h2>{vacancy.title}</h2>
                <div className="js-review-vacancy__facts">
                  {vacancy.company && <JobFact icon="company">{vacancy.company}</JobFact>}
                  {vacancy.location && <JobFact icon="location">{vacancy.location}</JobFact>}
                  {vacancy.employmentType && <JobFact icon="employment">{vacancy.employmentType}</JobFact>}
                  {advertisedSalary && <JobFact icon="salary">{advertisedSalary}</JobFact>}
                </div>
              </div>
            </div>
          </Card>
          <div className="js-columns js-review-columns">
            <div className="js-review-steps">
              <ReviewStep number={1} title="Choose a resume">
                {library.status === 'loading' && <p role="status">Loading saved resumes…</p>}
                {library.status === 'error' && <p role="alert">Saved resumes could not be loaded. Refresh the page to try again.</p>}
                {library.status === 'ready' && (
                  library.data.length > 0 ? <label>
                    Resume to submit
                    <select value={resumeId} disabled={submitting || Boolean(submitted)} onChange={event => {
                      setResumeId(event.target.value)
                      setOverflow(false)
                      setError('')
                    }}>
                      <option value="">Select a saved resume</option>
                      {library.data.map(resume => <option key={resume.id} value={resume.id}>
                        {resume.title}{resume.status !== 'READY' ? ' (needs details)' : ''}
                      </option>)}
                    </select>
                  </label>
                  : <p>You don’t have a saved resume yet. Create one in Resume Studio, then return here.</p>
                )}
                <div className="js-actions js-review-resume-tools">
                  <Button to="/jobseeker/resume-studio" variant="tint">Create or edit a resume</Button>
                </div>
              </ReviewStep>
              {salaryStep}
              {selected ? (
                <SelectedResume key={resumeId} id={resumeId} result={resumeResult} draft={draft}
                  paper={paper} overflow={overflow} onOverflow={setOverflow} />
              ) : (
                <>
                  <ReviewStep number={3} title="Review the selected resume">
                    <p className="js-review-preview-empty">Select a resume to see what the hiring team will receive.</p>
                  </ReviewStep>
                </>
              )}
              {(error || applicationsResult.status === 'error') && <p className="js-error" role="alert">
                {error || 'Could not check for an existing application. Refresh the page to try again.'}
              </p>}
            </div>
            <ApplicationSummary applicant={applicant} company={vacancy.company} resume={selected} back={back}
              canSubmit={canSubmit} submitting={submitting} onConfirm={() => setConfirming(true)} />
          </div>
          {confirming && review && <AuthMessage className="auth-message--jobseeker" label="Confirmation"
            title="Submit this application?"
            message={`Send “${review.resume.title}” to ${vacancy.company} for ${vacancy.title}?`}
            detail={expectedSalary ? `Expected salary: ${formatApplicationSalary(expectedSalary)}` : undefined}
            action={{ label: 'Submit application', run: submit }}
            secondary={{ label: 'Cancel', run: () => setConfirming(false) }} onDismiss={() => setConfirming(false)} />}
        </>
      ) : (
        <Card>
          {vacancyResult.status === 'loading' ? <p role="status">Loading vacancy…</p>
            : <p role="alert">This vacancy could not be loaded or is no longer open.</p>}
          <div className="js-actions"><Button to="/jobseeker/jobs" variant="tint">Back to browse jobs</Button></div>
        </Card>
      )}
      {submitted && <AuthMessage className="auth-message--jobseeker" label="Success" title="Application submitted"
        message={`You can track your application to ${submitted.company} and find the hiring contact in My Applications.`}
        action={{ label: 'View application', run: openStatus }} onDismiss={openStatus} />}
    </div>
  )
}

function ReviewStep({ number, title, children }) {
  return (
    <Card className="js-review-step">
      <h2><span aria-hidden="true">{number}</span>{title}</h2>
      {children}
    </Card>
  )
}

function ExpectedSalaryStep({ salary, onChange, error, disabled }) {
  function updateAmount(field, value) {
    if (/^\d{0,8}(\.\d{0,2})?$/.test(value)) {
      onChange({ ...salary, [field]: value })
    }
  }

  return (
    <ReviewStep number={2} title="Expected salary (optional)">
      <div className="js-form-grid js-review-salary">
        <label>Minimum or single amount (MYR)
          <input inputMode="decimal" placeholder="e.g. 2500" value={salary.min} disabled={disabled}
            onChange={event => updateAmount('min', event.target.value)} />
        </label>
        <label>Maximum amount (MYR)
          <input inputMode="decimal" placeholder="Leave blank for a single amount" value={salary.max} disabled={disabled}
            onChange={event => updateAmount('max', event.target.value)} />
        </label>
        <label>Pay period
          <select value={salary.period} disabled={disabled}
            onChange={event => onChange({ ...salary, period: event.target.value })}>
            <option value="MONTH">Per month</option>
            <option value="WEEK">Per week</option>
            <option value="YEAR">Per year</option>
          </select>
        </label>
      </div>
      {error && <p role="alert" className="js-error">{error}</p>}
    </ReviewStep>
  )
}

function ApplicationSummary({ applicant, company, resume, back, canSubmit, submitting, onConfirm }) {
  return (
    <Card title="Application summary" className="js-review-sidebar">
      <dl className="js-review-summary">
        {applicant?.fullName && <div><dt>Applicant</dt><dd>{applicant.fullName}</dd></div>}
        {company && <div><dt>Company</dt><dd>{company}</dd></div>}
        <div><dt>Resume</dt><dd>{resume?.title ?? 'Select a resume'}</dd></div>
      </dl>
      <div className="js-actions js-review-submit">
        <Button disabled={!canSubmit} onClick={onConfirm}>{submitting ? 'Submitting…' : 'Submit application'}</Button>
        <Button to={back} variant="tint" disabled={submitting} showArrow={false}>Back to job</Button>
      </div>
    </Card>
  )
}

function SelectedResume({ id, result, draft, paper, overflow, onOverflow }) {
  const review = result.data
  const document = useMemo(() => review ? buildResumeDocument(review.resume) : null, [review])
  const missing = draft && review ? missingResumeDetails(review.resume) : []
  return (
      <ReviewStep number={3} title="Review the selected resume">
        {result.status === 'loading' && <p role="status">Loading resume…</p>}
        {result.status === 'error' && <p role="alert">Could not load this resume. Check it in Resume Studio or select another.</p>}
        {review && (
          <>
            {draft && (
              <div className="js-stack">
                <h4>Complete this resume before submitting</h4>
                {missing.length > 0 ? <ul className="js-missing-list">
                  {missing.map(detail => <li key={detail}>{detail}</li>)}
                </ul> : <p>Open and save this resume in Resume Studio to refresh its readiness status.</p>}
                <div className="js-actions">
                  <Button to={`/jobseeker/resume-studio/${id}/edit`} variant="tint">Edit this resume</Button>
                </div>
              </div>
            )}
            <div className="js-resume-preview js-application-resume">
              <ResumeStudioPagination document={document} paperRef={paper} onOverflow={onOverflow} />
            </div>
            {overflow && <p className="js-error" role="alert">Shorten this resume to two A4 pages in Resume Studio before submitting.</p>}
          </>
        )}
      </ReviewStep>
  )
}
