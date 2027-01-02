import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import AuthMessage from '../../components/auth/AuthMessage'
import JobFact from '../../components/jobseeker/JobFact'
import ResumeStudioPagination from '../../components/jobseeker/ResumeStudioPagination'
import useApiLoad from '../../hooks/useApiLoad'
import { getApplication, getSubmittedResume, listApplications, withdrawApplication } from '../../services/jobSeekerApplications'
import { buildResumeDocument } from '../../utils/resumeDocument'
import { formatApplicationSalary } from '../../utils/applicationSalary'
import { vacancyModerationNotice } from '../../utils/jobSeekerVacancyDisplay'
import VacancyDeactivationNotice from '../../components/VacancyDeactivationNotice'
import '../../styles/jobseeker/ApplicationsList.css'
import '../../styles/jobseeker/ResumePreview.css'
import '../../components/common/DocumentPreview.css'
import SubmittedResumePdf from '../../components/common/SubmittedResumePdf'

const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'Asia/Kuala_Lumpur' })
const statuses = {
  SUBMITTED: ['Submitted', 'Your application was sent to the hiring team.'],
  IN_REVIEW: ['In review', 'The hiring team is reviewing your application.'],
  SHORTLISTED: ['Shortlisted', 'The hiring team has shortlisted your application.'],
  ACCEPTED: ['Accepted', 'The hiring team has accepted your application.'],
  REJECTED: ['Rejected', 'The hiring team has declined your application.'],
  WITHDRAWN: ['Withdrawn', 'This application was withdrawn.'],
}

function applicationDate(value) {
  return dateFormat.format(new Date(value))
}

function responseDueDate(appliedAt, days) {
  const due = new Date(appliedAt)
  due.setDate(due.getDate() + days)
  return dateFormat.format(due)
}

export default function ApplicationsPage() {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listApplications, undefined, attempt)
  const applications = result.data ?? []

  return (
    <div className="js-page js-applications-list">
      <div className="js-applications-list__heading">
        <PageHeading title="My applications" subtitle="Track your submissions and see the latest status from each hiring team." />
        {applications.length > 0 && <div className="js-application-browse-actions">
          <Button to="/jobseeker/jobs">Browse jobs</Button>
        </div>}
      </div>
      {result.status === 'loading' && <p role="status">Loading applications…</p>}
      {result.status === 'error' && <Card title="Could not load applications">
        <div className="js-actions"><Button onClick={() => setAttempt(current => current + 1)}>Try again</Button></div>
      </Card>}
      {result.status === 'ready' && applications.length === 0 && <Card title="No applications yet">
        <p>Once you apply for a vacancy, you can track it here.</p>
        <div className="js-actions js-application-browse-actions"><Button to="/jobseeker/jobs">Browse jobs</Button></div>
      </Card>}
      {applications.length > 0 && (
        <>
          <div className="js-stats js-applications-list__stats">
            <div className="js-stat"><JobFact icon="employment">Total applications</JobFact><strong>{applications.length}</strong></div>
            <div className="js-stat"><JobFact icon="calendar">Submitted</JobFact><strong>{applications.filter(item => item.status === 'SUBMITTED').length}</strong></div>
            <div className="js-stat"><JobFact icon="clock">In review</JobFact><strong>{applications.filter(item => item.status === 'IN_REVIEW').length}</strong></div>
          </div>
          <section className="js-card js-applications-list__register" aria-labelledby="applications-list-title">
            <h2 className="js-applications-list__register-heading" id="applications-list-title">Application history</h2>
            <div className="js-applications-list__columns" aria-hidden="true">
              <span>Vacancy</span>
              <span>Status</span>
              <span>Date Applied</span>
            </div>
            <ul>
              {applications.map(application => (
                <li key={application.id}>
                  <Link to={`/jobseeker/applications/${application.id}`} className="js-hover-surface js-applications-list__row">
                    <div className="js-applications-list__vacancy">
                      <strong>{application.title}</strong>
                      <div className="js-applications-list__facts">
                        {application.company && <JobFact icon="company">{application.company}</JobFact>}
                        {application.location && <JobFact icon="location">{application.location}</JobFact>}
                      </div>
                    </div>
                    <ApplicationStatus status={application.status} />
                    <time dateTime={application.appliedAt}>
                      <span className="js-applications-list__date-prefix">Applied </span>
                      {applicationDate(application.appliedAt)}
                    </time>
                    <svg className="js-applications-list__arrow" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}

export function ApplicationStatusPage() {
  const { applicationId } = useParams()
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(getApplication, applicationId, attempt)
  const application = result.data
  const notFound = result.error?.response?.status === 404

  return (
    <div className="js-page js-application-detail">
      <PageHeading title="Application status"
        subtitle="Track your progress and see updates from the hiring team." />
      {result.status === 'loading' && <p role="status">Loading application…</p>}
      {result.status === 'error' && <Card title={notFound ? 'Application unavailable' : 'Could not load application'}>
        {notFound ? <p>Choose an application from your list.</p> : <div className="js-actions">
          <Button onClick={() => setAttempt(current => current + 1)}>Try again</Button>
        </div>}
      </Card>}
      {application && <ApplicationDetails key={application.id} initialApplication={application} />}
    </div>
  )
}

function ApplicationStatus({ status }) {
  return <span className="js-badge js-application-status" data-status={status}>{statuses[status]?.[0] ?? status}</span>
}

function ApplicationTimeline({ application }) {
  const { status, appliedAt, updatedAt } = application
  const stages = ['SUBMITTED', 'IN_REVIEW', 'SHORTLISTED', 'DECISION']
  if (['ACCEPTED', 'REJECTED', 'WITHDRAWN'].includes(status)) stages[3] = status
  return (
    <section className="js-application-timeline" aria-label="Application progress">
      <ol>
        {stages.map(stage => {
          const current = stage === status
          const date = stage === 'SUBMITTED' ? appliedAt : current ? updatedAt : null
          return (
            <li key={stage} data-state={current ? 'current' : stage === 'SUBMITTED' ? 'recorded' : undefined}
              data-status={stage} aria-current={current ? 'step' : undefined}>
              <span className="js-application-timeline__marker" aria-hidden="true" />
              <div>
                <strong>{statuses[stage]?.[0] ?? 'Decision'}</strong>
                {current && <span className="js-application-timeline__current">Current stage</span>}
                {date && <time dateTime={date}>{applicationDate(date)}</time>}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function ApplicationDetails({ initialApplication }) {
  const [withdrawn, setWithdrawn] = useState(null)
  const [withdrawDialog, setWithdrawDialog] = useState('')
  const [withdrawing, setWithdrawing] = useState(false)
  const [withdrawError, setWithdrawError] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const application = withdrawn ?? initialApplication
  const { contact } = application
  const moderationNotice = vacancyModerationNotice(application.vacancyStatus)
  const showDecision = ['SHORTLISTED', 'ACCEPTED', 'REJECTED'].includes(application.status)
  const canWithdraw = ['SUBMITTED', 'IN_REVIEW', 'SHORTLISTED'].includes(application.status)

  async function confirmWithdrawal() {
    if (withdrawing) return
    setWithdrawing(true)
    setWithdrawError('')
    try {
      setWithdrawn(await withdrawApplication(application.id))
      setWithdrawDialog('success')
    } catch (error) {
      setWithdrawError(error.response?.data?.message ?? 'Could not withdraw the application. Please try again.')
    } finally {
      setWithdrawing(false)
    }
  }

  function closeWithdrawal() {
    setWithdrawDialog('')
    setWithdrawError('')
  }

  return (
    <>
      <Card className="js-application-detail__overview">
        <div className="js-application-update-meta">
          <div className="js-application-update-heading">
            <h2>{application.title}</h2>
            <div className="js-applications-list__facts">
              {application.company && <JobFact icon="company">{application.company}</JobFact>}
              {application.location && <JobFact icon="location">{application.location}</JobFact>}
            </div>
          </div>
          <div className="js-application-detail__vacancy-link">
            <Button to={`/jobseeker/jobs/${application.jobId}`} variant="tint">View vacancy</Button>
          </div>
        </div>
        <div className="js-application-detail__update">
          <div className="js-application-detail__update-heading">
            <div className="js-application-detail__update-status">
              <h3>Latest update</h3>
              <ApplicationStatus status={application.status} />
            </div>
            <JobFact icon="calendar">
              <time className="js-application-update-date" dateTime={application.updatedAt || application.appliedAt}>
                {application.updatedAt ? 'Updated' : 'Submitted'} {applicationDate(application.updatedAt || application.appliedAt)}
              </time>
            </JobFact>
          </div>
          <p>{statuses[application.status]?.[1]}</p>
        </div>
        {application.vacancyStatus === 'INACTIVE'
          ? <VacancyDeactivationNotice>{moderationNotice}</VacancyDeactivationNotice>
          : moderationNotice && <p className="js-vacancy-moderation-notice" role="status">{moderationNotice}</p>}
        {showDecision && <section className="js-application-decision-message">
          <h3>Message from the recruiter</h3>
          <p>{application.decisionMessage?.trim() || 'The recruiter hasn’t added a message yet.'}</p>
        </section>}
        {canWithdraw && (
          <div className="js-application-detail__withdraw">
            <button type="button" className="js-button" onClick={() => setWithdrawDialog('confirm')}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 8H4m0 0 4-4M4 8l4 4m4-4h2a5 5 0 0 1 0 10h-3" />
              </svg>
              Withdraw application
            </button>
          </div>
        )}
      </Card>
      <Card title="Application progress">
        <ApplicationTimeline application={application} />
      </Card>
      {application.resultResponseDays && <Card title="Expected response from employer" className="js-application-response-window">
        <p>The employer aims to update you within <strong>{application.resultResponseDays} days</strong> of your application, by <strong>{responseDueDate(application.appliedAt, application.resultResponseDays)}</strong>.</p>
        <p>{application.noUpdateOutcome === 'NOT_SELECTED'
          ? 'The employer has asked applicants to consider no update by this date as not selected. Your recorded application status will only change when the hiring team updates it.'
          : 'If you have not received an update by this date, your application may still be under review. Your recorded status will only change when the hiring team updates it.'}</p>
        {application.aiAssistLowMatch && <p>This vacancy uses AI-assisted review for applications with a match below 50%. The employer makes the final decision.</p>}
      </Card>}
      <div className="js-application-detail__support">
        <Card title="Application details" className="js-application-detail__submission js-application-detail__details">
          <div className="js-application-detail__resume">
            <dl>
              <dt><JobFact icon="document">Submitted resume</JobFact></dt>
              <dd>{application.resumeTitle}</dd>
            </dl>
            <button type="button" className="js-button js-button--tint" aria-haspopup="dialog"
              aria-label="Preview submitted resume" onClick={() => setPreviewOpen(true)}>
              <JobFact icon="eye">Preview resume</JobFact>
            </button>
          </div>
          {application.expectedSalary && (
            <dl className="js-application-detail__salary">
              <dt><JobFact icon="salary">Expected salary</JobFact></dt>
              <dd>{formatApplicationSalary(application.expectedSalary, application.salaryCurrency)}</dd>
            </dl>
          )}
        </Card>
        {contact && <Card title="Hiring contact" className="js-application-detail__submission">
          <div className="js-application-detail__recruiter">
            <strong>{contact.name}</strong>
            {contact.position && <p>{contact.position}</p>}
          </div>
          {(contact.email || contact.phone) && (
            <dl className="js-application-detail__contact">
              {contact.email && <div>
                <dt>Email</dt>
                <dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd>
              </div>}
              {contact.phone && <div>
                <dt>Phone</dt>
                <dd><a href={`tel:${contact.phone}`}>{contact.phone}</a></dd>
              </div>}
            </dl>
          )}
        </Card>}
      </div>
      {previewOpen && <SubmittedResumePreview application={application} onClose={() => setPreviewOpen(false)} />}
      {withdrawDialog === 'confirm' && (
        <AuthMessage className="auth-message--jobseeker" label="Confirmation" tone="warning"
          title="Withdraw this application?" message={`Your application for ${application.title} will be marked as Withdrawn.`}
          detail="The recruiter will see the new status. You can still view your application afterward."
          action={{ label: withdrawing ? 'Withdrawing…' : 'Confirm withdrawal', run: confirmWithdrawal,
            danger: true, keepOpen: true, disabled: withdrawing }}
          secondary={withdrawing ? undefined : { label: 'Cancel', run: closeWithdrawal }}
          onDismiss={withdrawing ? undefined : closeWithdrawal}>
          {withdrawError && <p className="auth-message-detail" role="alert">{withdrawError}</p>}
        </AuthMessage>
      )}
      {withdrawDialog === 'success' && (
        <AuthMessage className="auth-message--jobseeker" label="Success" title="Application withdrawn"
          message="Your application status has been updated."
          action={{ label: 'Done', run: closeWithdrawal }} onDismiss={closeWithdrawal} />
      )}
    </>
  )
}

function SubmittedResumePreview({ application, onClose }) {
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="document-preview js-submitted-resume-preview" aria-labelledby={titleId} onClose={onClose}>
      <header>
        <div>
          <h2 id={titleId}>Submitted resume</h2>
          <p>{application.resumeTitle}</p>
        </div>
        <Button variant="tint" showArrow={false} onClick={() => dialog.current.close()}>Close preview</Button>
      </header>
      <div className="js-submitted-resume-preview__body">
        {application.hasResumePdf
          ? <SubmittedResumePdf endpoint={`/job-seekers/applications/${encodeURIComponent(application.id)}/submitted-resume/pdf`}
            filename={application.resumeTitle || 'Submitted resume'} actionClassName="js-button js-button--tint" />
          : <SubmittedResumeSnapshot applicationId={application.id} />}
      </div>
    </dialog>
  )
}

function SubmittedResumeSnapshot({ applicationId }) {
  const paper = useRef(null)
  const result = useApiLoad(getSubmittedResume, applicationId)
  const document = useMemo(() => result.data ? buildResumeDocument(result.data) : null, [result.data])
  const [overflow, setOverflow] = useState(false)

  return <>
    {result.status === 'loading' && <p role="status">Loading resume…</p>}
    {result.status === 'error' && <p role="alert">{result.error?.response?.status === 404
      ? 'A preview is unavailable for this submission.'
      : 'Could not load the resume. Close the preview and try again.'}</p>}
    {document && <ResumeStudioPagination document={document} paperRef={paper} onOverflow={setOverflow} />}
    {overflow && <p role="status">The preview shows the first two pages.</p>}
  </>
}
