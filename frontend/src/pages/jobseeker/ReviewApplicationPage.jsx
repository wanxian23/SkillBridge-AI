import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import AuthMessage from '../../components/auth/AuthMessage'
import Button from '../../components/jobseeker/Button'
import Card from '../../components/jobseeker/Card'
import PageHeading from '../../components/jobseeker/PageHeading'
import ResumeDocument from '../../components/jobseeker/ResumeDocument'
import useApiLoad from '../../hooks/useApiLoad'
import { getApplicationResume, listApplications, submitApplication } from '../../services/jobSeekerApplications'
import { getJobSeekerVacancy } from '../../services/jobSeekerVacancies'
import { getResume, listResumes } from '../../services/resumeDrafts'
import { getCurrentUser } from '../../services/auth'
import { vacancySalary } from '../../utils/jobSeekerVacancyDisplay'
import { buildResumeDocument } from '../../utils/resumeDocument'
import { missingResumeDetails } from '../../utils/resumeEntries'
import { formatApplicationSalary, parseApplicationSalary } from '../../utils/applicationSalary'

const loadApplicant = (_key, signal) => getCurrentUser(signal)
const loadDraft = async (id, signal) => ({ resume: await getResume(id, signal) })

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
  const [salary, setSalary] = useState({ min: '', max: '', period: 'MONTH' })
  const { expectedSalary, error: salaryError } = parseApplicationSalary(salary)
  const vacancyResult = useApiLoad(getJobSeekerVacancy, jobId)
  const applicationsResult = useApiLoad(listApplications)
  const library = useApiLoad(listResumes)
  const selected = library.data?.find(resume => resume.id === resumeId)
  const applicant = useApiLoad(loadApplicant).data
  const existing = applicationsResult.data?.find(application => application.jobId === jobId)
  const { vacancy } = vacancyResult.data ?? {}
  const back = `/jobseeker/jobs/${jobId}`
  const salaryStep = <ExpectedSalaryStep salary={salary} onChange={setSalary} error={salaryError}
    disabled={submitting || Boolean(submitted)} />

  async function submit(review) {
    if (salaryError) return
    setConfirming(false)
    setSubmitting(true)
    setError('')
    try {
      setSubmitted(await submitApplication({ jobId, resumeId, revision: review.revision, expectedSalary }))
    } catch (failure) {
      const status = failure.response?.status
      if (status === 409 || status === 404) setResumeAttempt(current => current + 1)
      setError(failure.response?.data?.message || 'Could not submit the application. Please try again.')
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
          <Card title={vacancy.title}>
            <p>{[vacancy.company, vacancy.location, vacancy.employmentType, vacancySalary(vacancy)].filter(Boolean).join(' · ')}</p>
          </Card>
          <div className="js-columns js-review-columns">
            <div className="js-stack">
              <Card title="1. Choose a resume">
                {library.status === 'loading' && <p role="status">Loading saved resumes…</p>}
                {library.status === 'error' && <p role="alert">Saved resumes could not be loaded. Refresh the page to try again.</p>}
                {library.status === 'ready' && (
                  library.data.length > 0 ? <label>
                    Resume to submit
                    <select value={resumeId} disabled={submitting || Boolean(submitted)} onChange={event => {
                      setResumeId(event.target.value)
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
                <div className="js-actions">
                  <Button to="/jobseeker/resume-studio" variant="tint">Create or edit a resume</Button>
                </div>
              </Card>
              {salaryStep}
              {selected ? (
                <SelectedResume key={resumeId} id={resumeId} attempt={resumeAttempt} draft={selected.status !== 'READY'}
                  submitting={submitting || Boolean(submitted)} canSubmit={applicationsResult.status === 'ready' && !salaryError}
                  expectedSalary={expectedSalary}
                  confirming={confirming} onConfirm={setConfirming} onSubmit={submit} back={back} vacancy={vacancy} />
              ) : (
                <>
                  <Card title="3. Review the selected resume"><p>Select a resume to see what the hiring team will receive.</p></Card>
                  <div className="js-actions">
                    <Button disabled>Submit application</Button>
                    <Button to={back} variant="tint">Back to job</Button>
                  </div>
                </>
              )}
              {(error || applicationsResult.status === 'error') && <p className="js-error" role="alert">
                {error || 'Could not check for an existing application. Refresh the page to try again.'}
              </p>}
            </div>
            <ApplicationSummary applicant={applicant} company={vacancy.company} resume={selected} />
          </div>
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

function ExpectedSalaryStep({ salary, onChange, error, disabled }) {
  return (
    <Card title="2. Expected salary (optional)">
      <p>Enter a range in MYR, or leave the maximum blank to provide one amount.</p>
      <div className="js-form-grid">
        <label>Minimum or single amount (MYR)
          <input inputMode="decimal" value={salary.min} disabled={disabled}
            onChange={event => onChange({ ...salary, min: event.target.value })} />
        </label>
        <label>Maximum amount (MYR)
          <input inputMode="decimal" value={salary.max} disabled={disabled}
            onChange={event => onChange({ ...salary, max: event.target.value })} />
        </label>
        <label>Pay period
          <select value={salary.period} disabled={disabled}
            onChange={event => onChange({ ...salary, period: event.target.value })}>
            <option value="MONTH">Per month</option>
            <option value="YEAR">Per year</option>
          </select>
        </label>
      </div>
      {error && <p role="alert" className="js-error">{error}</p>}
    </Card>
  )
}

function ApplicationSummary({ applicant, company, resume }) {
  return (
    <Card title="Application summary">
      <dl className="js-review-summary">
        {applicant?.fullName && <div><dt>Applicant</dt><dd>{applicant.fullName}</dd></div>}
        <div><dt>Company</dt><dd>{company}</dd></div>
        <div><dt>Resume</dt><dd>{resume?.title ?? 'Select a resume'}</dd></div>
      </dl>
      <p className="js-small">The company receives a copy of your selected resume when you submit.</p>
    </Card>
  )
}

function SelectedResume({ id, attempt, draft, submitting, canSubmit, expectedSalary, confirming, onConfirm, onSubmit, back, vacancy }) {
  const result = useApiLoad(draft ? loadDraft : getApplicationResume, id, attempt)
  const review = result.data
  const missing = draft && review ? missingResumeDetails(review.resume) : []
  return (
    <>
      <Card title="3. Review the selected resume">
        {result.status === 'loading' && <p role="status">Loading resume…</p>}
        {result.status === 'error' && <p role="alert">Could not load this resume. Check it in Resume Studio or select another.</p>}
        {review && (
          <>
            <h3>{review.resume.name} · {review.resume.title}</h3>
            {review.resume.objective && <p>{review.resume.objective}</p>}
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
            <details className="js-application-resume">
              <summary>Preview full resume</summary>
              <ResumeDocument document={buildResumeDocument(review.resume)} />
            </details>
          </>
        )}
      </Card>
      <div className="js-actions">
        <Button disabled={!review?.revision || !canSubmit || submitting} onClick={() => onConfirm(true)}>
          {submitting ? 'Submitting…' : 'Submit application'}
        </Button>
        <Button to={back} variant="tint" disabled={submitting}>Back to job</Button>
      </div>
      {confirming && review && <AuthMessage className="auth-message--jobseeker" label="Confirmation"
        title="Submit this application?"
        message={`Send “${review.resume.title}” to ${vacancy.company} for ${vacancy.title}?`}
        detail={expectedSalary ? `Expected salary: ${formatApplicationSalary(expectedSalary)}` : undefined}
        action={{ label: 'Submit application', run: () => onSubmit(review) }}
        secondary={{ label: 'Cancel', run: () => onConfirm(false) }} onDismiss={() => onConfirm(false)} />}
    </>
  )
}
