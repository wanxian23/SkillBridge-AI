import { Button } from '../HrShared'
import DashboardTile from '../../../components/common/DashboardTile'
import vacancyIcon from '../../../assets/icons/briefcase.svg'
import applicationIcon from '../../../assets/icons/file-earmark-person.svg'
import reviewIcon from '../../../assets/icons/eye.svg'
import shortlistIcon from '../../../assets/icons/person.svg'
import useApiLoad from '../../../hooks/useApiLoad'
import { getRecruiterVacancies, recruiterVacancyStatus } from '../../../services/recruiterVacancies'
import { listRecruiterApplications } from '../../../services/recruiterApplications'

const statusLabels = {
  SUBMITTED: 'Submitted',
  IN_REVIEW: 'In review',
  SHORTLISTED: 'Shortlisted',
  ACCEPTED: 'Approved',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}

function loadVacancies(_key, signal) {
  return getRecruiterVacancies(signal)
}

export function DashboardPage({ go, recruiterProfile }) {
  const vacancies = useApiLoad(loadVacancies)
  const applications = useApiLoad(listRecruiterApplications)
  const published = (vacancies.data || []).filter(item => recruiterVacancyStatus(item) === 'PUBLISHED')
  const drafts = (vacancies.data || []).filter(item => item.status === 'DRAFT')
  const underReview = (vacancies.data || []).filter(item => item.status === 'UNDER_REVIEW')
  const applicants = applications.data || []
  const recent = [...applicants].sort((a, b) => Date.parse(b.appliedAt) - Date.parse(a.appliedAt)).slice(0, 5)
  const metrics = [
    { label: 'Published Vacancies', value: published.length, result: vacancies, to: '/hr/vacancies',
      detail: 'Manage vacancies', icon: vacancyIcon },
    { label: 'Applications Received', value: applicants.length, result: applications, to: '/hr/applicants/all',
      detail: 'View all applicants', icon: applicationIcon },
    { label: 'New Submissions', value: applicants.filter(item => item.status === 'SUBMITTED').length,
      result: applications, to: '/hr/applicants/all?view=SUBMITTED', detail: 'Review new applicants', icon: reviewIcon },
    { label: 'Shortlisted', value: applicants.filter(item => item.status === 'SHORTLISTED').length,
      result: applications, to: '/hr/applicants/all?view=SHORTLISTED', detail: 'Open shortlist', icon: shortlistIcon },
  ]

  return (
    <div className="workspace-dashboard workspace-dashboard--hr">
      <header className="hr-dashboard-heading">
        <div>
          <h1>Recruitment overview</h1>
          <p>{recruiterProfile?.companyDisplayName || 'Your company'} · Track vacancies and review applications.</p>
        </div>
      </header>
      {(vacancies.status === 'error' || applications.status === 'error') && (
        <p role="alert">Some dashboard data could not be loaded. Refresh the page to try again.</p>
      )}
      {underReview.length > 0 && (
        <section className="hr-vacancy-review-notice" aria-labelledby="hr-vacancy-review-title">
          <div>
            <h2 id="hr-vacancy-review-title">{underReview.length === 1 ? 'Vacancy under review' : `${underReview.length} vacancies under review`}</h2>
            <p>Editing and deletion are paused while an administrator reviews the reports.</p>
            <ul>{underReview.map(vacancy => <li key={vacancy.id}>{vacancy.title}</li>)}</ul>
          </div>
          <Button onClick={() => go('vacancies')}>Manage vacancies</Button>
        </section>
      )}
      <div className="workspace-dashboard-tiles">
        {metrics.map(({ result, value, ...tile }) => (
          <DashboardTile key={tile.label} {...tile}
            value={result.status === 'ready' ? value : result.status === 'error' ? 'Unavailable' : '—'} />
        ))}
      </div>
      <div className="hr-dashboard-panels">
        <section className="hr-card hr-pipeline-card">
          <h2>Published vacancies</h2>
          {published.slice(0, 5).map(vacancy => (
            <button className="hr-pipeline-row" key={vacancy.id}
              onClick={() => go(`applicants/all?vacancyId=${encodeURIComponent(vacancy.id)}`)}>
              <span><strong>{vacancy.title}</strong><small>{vacancy.location}</small></span>
              <b>{vacancy.applicationCount} {vacancy.applicationCount === 1 ? 'applicant' : 'applicants'}</b>
            </button>
          ))}
          {vacancies.status === 'loading' && <p role="status">Loading vacancies…</p>}
          {vacancies.status === 'error' && <p>Vacancies are unavailable.</p>}
          {vacancies.status === 'ready' && published.length === 0 && <p>No published vacancies yet.</p>}
          <Button variant="tint" onClick={() => go('vacancies')}>Manage vacancies</Button>
        </section>
        <section className="hr-card hr-snapshot-card">
          <h2>Recent applications</h2>
          {recent.map(application => (
            <button className="hr-snapshot-row" key={application.id}
              onClick={() => go(`applicants/detail/${encodeURIComponent(application.id)}`)}>
              <span><strong>{application.name}</strong><small>{application.title}</small></span>
              <span className="hr-app-status" data-status={application.status}>{statusLabels[application.status] || application.status}</span>
            </button>
          ))}
          {applications.status === 'loading' && <p role="status">Loading applications…</p>}
          {applications.status === 'error' && <p>Applications are unavailable.</p>}
          {applications.status === 'ready' && applicants.length === 0 && <p>No applications yet.</p>}
          <Button variant="tint" onClick={() => go('applicants/all')}>Review applicants</Button>
        </section>
      </div>
      {drafts.length > 0 && (
        <button className="hr-draft-banner" onClick={() => go(`vacancy/edit/${encodeURIComponent(drafts[0].id)}`)}>
          <span><strong>Continue your vacancy draft</strong><small>{drafts[0].title} · Draft</small></span>
          <b>Continue draft <i>→</i></b>
        </button>
      )}
    </div>
  )
}
