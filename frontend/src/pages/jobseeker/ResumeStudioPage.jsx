import { useState } from 'react'
import { Link } from 'react-router-dom'
import editIcon from '../../assets/icons/pencil-square.svg'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import SavedVacancyList from '../../components/jobseeker/SavedVacancyList'
import useApiLoad from '../../hooks/useApiLoad'
import { listResumes } from '../../services/resumeDrafts'

const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'Asia/Kuala_Lumpur' })
const statuses = { DRAFT: 'Needs details', READY: 'Ready' }

export default function ResumeStudioPage() {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listResumes, undefined, attempt)
  const resumes = (result.data ?? []).map(resume => ({ ...resume, lastActivity: resume.updatedAt ?? resume.createdAt }))
  return (
    <div className="js-page">
      <div className="js-between js-resume-studio-heading">
        <PageHeading title="Resume Studio" subtitle="Create, preview, and edit your saved resumes." />
        <Button to="/jobseeker/resume-studio/new">Create new resume</Button>
      </div>
      {result.status === 'loading' && <p role="status">Loading your resumes…</p>}
      {result.status === 'error' && (
        <Card title="Could not load your resumes">
          <div className="js-actions">
            <Button variant="tint" showArrow={false} onClick={() => setAttempt(attempt + 1)}>Try again</Button>
          </div>
        </Card>
      )}
      {result.status === 'ready' && resumes.length === 0 && (
        <Card title="No saved resumes yet">
          <p>Create a resume, review the preview, then select Save resume.</p>
        </Card>
      )}
      {resumes.length > 0 && (
        <SavedVacancyList records={resumes} statuses={statuses} dateField="lastActivity"
          searchPlaceholder="Search by resume title" titleSortLabel="Resume title A–Z">
          {visible => <ResumeList resumes={visible} />}
        </SavedVacancyList>
      )}
    </div>
  )
}

function ResumeList({ resumes }) {
  return (
        <div className="js-saved-list-panel js-resume-list">
          <div className="js-saved-list-head" aria-hidden="true">
            <span>Resume title</span><span>Status</span><span>Last activity</span><span>Actions</span>
          </div>
          <ul className="js-saved-roadmaps" aria-label="Saved resumes">
            {resumes.map(resume => (
              <li className="js-saved-roadmap" key={resume.id}>
                <div className="js-saved-roadmap__job"><h2>{resume.title}</h2></div>
                <div className="js-saved-roadmap__meta">
                  <span className="js-saved-roadmap__status" data-status={resume.status}>
                    {statuses[resume.status]}
                  </span>
                </div>
                <ResumeDate resume={resume} />
                <div className="js-actions js-resume-list__actions">
                  <ResumeAction to={`/jobseeker/resume-studio/${resume.id}/preview`} label="Preview resume">
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round">
                      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                      <circle cx="12" cy="12" r="2.5" />
                    </svg>
                  </ResumeAction>
                  <ResumeAction to={`/jobseeker/resume-studio/${resume.id}/edit`} label="Edit resume">
                    <span aria-hidden="true" className="js-resume-list__icon" style={{ '--icon-url': `url("${editIcon}")` }} />
                  </ResumeAction>
                </div>
              </li>
            ))}
          </ul>
        </div>
  )
}

function ResumeDate({ resume }) {
  const value = resume.lastActivity
  if (!value) return <span className="js-saved-roadmap__date">Date unavailable</span>
  return (
    <time className="js-saved-roadmap__date" dateTime={value}>
      {resume.updatedAt ? 'Updated' : 'Created'} {dateFormat.format(new Date(value))}
    </time>
  )
}

function ResumeAction({ to, label, children }) {
  return (
    <span className="js-resume-list__action">
      <Link to={to} className="js-button js-button--tint" aria-label={label}>{children}</Link>
      <span className="js-resume-list__hint" aria-hidden="true">{label}</span>
    </span>
  )
}
