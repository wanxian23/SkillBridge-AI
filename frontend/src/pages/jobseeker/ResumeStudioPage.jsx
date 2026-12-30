import { useState } from 'react'
import { Link } from 'react-router-dom'
import editIcon from '../../assets/icons/pencil-square.svg'
import trashIcon from '../../assets/icons/trash.svg'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import SavedVacancyList from '../../components/jobseeker/SavedVacancyList'
import SavedVacancyTable from '../../components/jobseeker/SavedVacancyTable'
import JobFact from '../../components/jobseeker/JobFact'
import DeleteResumeDialog from '../../components/jobseeker/DeleteResumeDialog'
import useApiLoad from '../../hooks/useApiLoad'
import { listResumes } from '../../services/resumeDrafts'

const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'Asia/Kuala_Lumpur' })
const timeFormat = new Intl.DateTimeFormat('en-MY', { timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' })
const statuses = { DRAFT: 'Needs details', READY: 'Ready' }

export default function ResumeStudioPage() {
  const [attempt, setAttempt] = useState(0)
  const [deleting, setDeleting] = useState(null)
  const [deletedIds, setDeletedIds] = useState([])
  const result = useApiLoad(listResumes, undefined, attempt)
  const resumes = (result.data ?? []).filter(resume => !deletedIds.includes(resume.id))
    .map(resume => ({ ...resume, lastActivity: resume.updatedAt ?? resume.createdAt }))
  return (
    <div className="js-page js-resume-list">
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
          {visible => <ResumeList resumes={visible} total={resumes.length} onDelete={setDeleting} />}
        </SavedVacancyList>
      )}
      {deleting && <DeleteResumeDialog resume={deleting} onCancel={() => setDeleting(null)} onDeleted={() => {
        setDeletedIds(ids => [...ids, deleting.id])
        setDeleting(null)
      }} />}
    </div>
  )
}

function ResumeList({ resumes, total, onDelete }) {
  return (
    <SavedVacancyTable title="Saved Resumes" columns={['Resume Title', 'Status', 'Last Activity', 'Actions']} total={total}
      rows={resumes.map(resume => ({
        id: resume.id,
        to: `/jobseeker/resume-studio/${resume.id}/preview`,
        cells: [
          <JobFact icon="employment"><strong>{resume.title}</strong></JobFact>,
          <span className="js-saved-roadmap__status" data-status={resume.status}>{statuses[resume.status]}</span>,
          <ResumeDate resume={resume} />,
          <div className="js-actions js-resume-list__actions">
            <ResumeAction to={`/jobseeker/resume-studio/${resume.id}/edit`} label="Edit resume" icon={editIcon} />
            <ResumeAction label="Delete resume" icon={trashIcon} onClick={() => onDelete(resume)} />
          </div>,
        ],
      }))} />
  )
}

function ResumeDate({ resume }) {
  const value = resume.lastActivity
  if (!value) return <p>Date unavailable</p>
  return (
    <time dateTime={value}>
      {dateFormat.format(new Date(value))}
      <small>{resume.updatedAt ? 'Updated' : 'Created'} · {timeFormat.format(new Date(value))}</small>
    </time>
  )
}

function ResumeAction({ to, label, icon, onClick }) {
  const symbol = <span aria-hidden="true" className="js-resume-list__icon" style={{ '--icon-url': `url("${icon}")` }} />
  return (
    <span className="js-resume-list__action">
      {to ? <Link to={to} className="js-button js-button--tint" aria-label={label}>{symbol}</Link>
        : <button type="button" className="js-button js-button--resume-delete" aria-label={label} onClick={onClick}>{symbol}</button>}
      <span className="js-resume-list__hint" aria-hidden="true">{label}</span>
    </span>
  )
}
