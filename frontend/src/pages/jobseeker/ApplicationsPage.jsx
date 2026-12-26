import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import useApiLoad from '../../hooks/useApiLoad'
import { getApplication, listApplications } from '../../services/jobSeekerApplications'
import { formatApplicationSalary } from '../../utils/applicationSalary'
import { vacancyModerationNotice } from '../../utils/jobSeekerVacancyDisplay'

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

export default function ApplicationsPage() {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listApplications, undefined, attempt)
  const applications = result.data ?? []

  return (
    <div className="js-page">
      <PageHeading title="My applications" subtitle="Track your submissions and see the latest status from each hiring team." />
      {result.status === 'loading' && <p role="status">Loading applications…</p>}
      {result.status === 'error' && <Card title="Could not load applications">
        <div className="js-actions"><Button onClick={() => setAttempt(current => current + 1)}>Try again</Button></div>
      </Card>}
      {result.status === 'ready' && applications.length === 0 && <Card title="No applications yet">
        <p>Once you apply for a vacancy, you can track it here.</p>
        <div className="js-actions"><Button to="/jobseeker/jobs">Browse jobs</Button></div>
      </Card>}
      {applications.length > 0 && (
        <>
          <div className="js-stats js-application-stats">
            <div className="js-stat"><strong>{applications.length}</strong><span>Total applications</span></div>
            <div className="js-stat"><strong>{applications.filter(item => item.status === 'SUBMITTED').length}</strong><span>Submitted</span></div>
            <div className="js-stat"><strong>{applications.filter(item => item.status === 'IN_REVIEW').length}</strong><span>In review</span></div>
          </div>
          <div className="js-stack">
            <h2>Recent applications</h2>
            {applications.map(application => (
              <Link key={application.id} to={`/jobseeker/applications/${application.id}`} className="js-card js-application js-hover-surface">
                <div className="js-between">
                  <h3>{application.title}</h3>
                  <ApplicationStatus status={application.status} />
                </div>
                <p>{application.company} · {application.location}</p>
                <p>Applied {applicationDate(application.appliedAt)}</p>
                <span className="js-accent">View application</span>
              </Link>
            ))}
            <div className="js-actions"><Button to="/jobseeker/jobs">Browse more jobs</Button></div>
          </div>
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
    <div className="js-page">
      <div className="js-actions"><Button to="/jobseeker/applications" variant="tint">Back to my applications</Button></div>
      <PageHeading title="Application status" subtitle={application ? `${application.title} · ${application.company}` : undefined} />
      {result.status === 'loading' && <p role="status">Loading application…</p>}
      {result.status === 'error' && <Card title={notFound ? 'Application unavailable' : 'Could not load application'}>
        {notFound ? <p>Choose an application from your list.</p> : <div className="js-actions">
          <Button onClick={() => setAttempt(current => current + 1)}>Try again</Button>
        </div>}
      </Card>}
      {application && <ApplicationDetails application={application} />}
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
      <h3>Application progress</h3>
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
                {current && <p>{statuses[stage][1]}</p>}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function ApplicationDetails({ application }) {
  const { contact } = application
  const moderationNotice = vacancyModerationNotice(application.vacancyStatus)
  return (
    <div className="js-columns js-application-columns">
      <Card title="Application details">
        <div><ApplicationStatus status={application.status} /></div>
        {moderationNotice && <p className="js-vacancy-moderation-notice" role="status">{moderationNotice}</p>}
        <ApplicationTimeline application={application} />
        <dl className="js-application-facts">
          <div><dt>Resume submitted</dt><dd>{application.resumeTitle}</dd></div>
          {application.expectedSalary && <div><dt>Expected salary</dt>
            <dd>{formatApplicationSalary(application.expectedSalary, application.salaryCurrency)}</dd>
          </div>}
        </dl>
        <div className="js-actions"><Button to={`/jobseeker/jobs/${application.jobId}`} variant="tint">View vacancy</Button></div>
      </Card>
      {contact && <Card title="Hiring contact">
        <div className="js-application-contact">
          <p><strong>{contact.name}</strong>{contact.position ? ` · ${contact.position}` : ''}</p>
          {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
          {contact.phone && <a href={`tel:${contact.phone}`}>{contact.phone}</a>}
        </div>
      </Card>}
    </div>
  )
}
