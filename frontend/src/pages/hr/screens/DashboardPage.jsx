import { Button } from '../HrShared'
import useApiLoad from '../../../hooks/useApiLoad'
import { getRecruiterVacancies } from '../../../services/recruiterVacancies'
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
  const published = (vacancies.data || []).filter(item => item.status === 'PUBLISHED')
  const drafts = (vacancies.data || []).filter(item => item.status === 'DRAFT')
  const underReview = (vacancies.data || []).filter(item => item.status === 'UNDER_REVIEW')
  const applicants = applications.data || []
  const metrics = [
    { label: 'Published vacancies', value: published.length, route: 'vacancies', action: 'Manage vacancies' },
    { label: 'Applications received', value: applicants.length, route: 'applicants/all', action: 'Review applicants' },
    { label: 'Shortlisted', value: applicants.filter(item => item.status === 'SHORTLISTED').length,
      route: 'applicants/all', action: 'View applications' },
  ]

  return (
    <>
      <div className="hr-dashboard-context">
        <span>HR / RECRUITER</span>
        <span>{recruiterProfile?.name || 'HR / RECRUITER'}</span>
      </div>
      <header className="hr-dashboard-heading">
        <div>
          <h1>Recruitment overview</h1>
          <p>{recruiterProfile?.companyDisplayName || 'Your company'} · Track roles and applications.</p>
        </div>
        <Button onClick={() => go('vacancy/new')}>Create vacancy <span>→</span></Button>
      </header>
      {(vacancies.status === 'error' || applications.status === 'error') && (
        <p role="alert">Some dashboard data could not be loaded. Refresh the page to try again.</p>
      )}
      {underReview.length > 0 && (
        <section className="hr-vacancy-review-notice" aria-labelledby="hr-vacancy-review-title">
          <div>
            <h2 id="hr-vacancy-review-title">{underReview.length === 1 ? 'Vacancy under review' : `${underReview.length} vacancies under review`}</h2>
            <p>{underReview.length === 1
              ? 'A job seeker reported this listing. It is hidden from job discovery while an administrator reviews it.'
              : 'Job seekers reported these listings. They are hidden from job discovery while an administrator reviews them.'}</p>
            <ul>{underReview.map(vacancy => <li key={vacancy.id}>{vacancy.title}</li>)}</ul>
          </div>
          <Button onClick={() => go('vacancies')}>Manage vacancies</Button>
        </section>
      )}
      <div className="hr-dashboard-metrics">
        {metrics.map(metric => (
          <button className="hr-dashboard-metric" key={metric.label} onClick={() => go(metric.route)}>
            <span>{metric.label}</span>
            <strong>{vacancies.status === 'ready' && applications.status === 'ready' ? metric.value : '—'}</strong>
            <b>{metric.action} <i>→</i></b>
          </button>
        ))}
      </div>
      <div className="hr-dashboard-panels">
        <section className="hr-card hr-pipeline-card">
          <div className="hr-eyebrow">YOUR HIRING PIPELINE</div>
          <h2>Your published vacancies</h2>
          {published.map(vacancy => (
            <button className="hr-pipeline-row" key={vacancy.id}
              onClick={() => go(`applicants/all?vacancyId=${encodeURIComponent(vacancy.id)}`)}>
              <span><strong>{vacancy.title}</strong><small>{vacancy.location} · Published</small></span>
              <b>{vacancy.applicationCount} applicants</b>
            </button>
          ))}
          {vacancies.status === 'ready' && published.length === 0 && <p>No published vacancies yet.</p>}
          <Button onClick={() => go('vacancies')}>Manage vacancies <span>→</span></Button>
        </section>
        <section className="hr-card hr-snapshot-card">
          <h2>Recent applications</h2>
          {applicants.slice(0, 5).map(application => (
            <button className="hr-snapshot-row" key={application.id}
              onClick={() => go(`applicants/detail/${encodeURIComponent(application.id)}`)}>
              <span><strong>{application.name}</strong><small>{application.title}</small></span>
              <b>{statusLabels[application.status]}</b>
            </button>
          ))}
          {applications.status === 'ready' && applicants.length === 0 && <p>No applications yet.</p>}
          <Button onClick={() => go('applicants/all')}>Review applicants <span>→</span></Button>
        </section>
      </div>
      {drafts.length > 0 && (
        <button className="hr-draft-banner" onClick={() => go(`vacancy/edit/${encodeURIComponent(drafts[0].id)}`)}>
          <span><strong>Continue your vacancy draft</strong><small>{drafts[0].title} · Draft</small></span>
          <b>Continue draft <i>→</i></b>
        </button>
      )}
    </>
  )
}
