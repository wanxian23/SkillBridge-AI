import { Button } from '../HrShared'

const dashboardMetrics = [
  {
    label: 'Published vacancies',
    value: '2',
    link: 'Manage vacancies',
    route: 'vacancies',
  },
  {
    label: 'Applications received',
    value: '18',
    link: 'Review applicants',
    route: 'applicants',
  },
  {
    label: 'Shortlisted',
    value: '4',
    link: 'View applicant stages',
    route: 'shortlisted',
  },
]

const applicantSnapshot = [
  { name: 'Daniel Tan', state: 'In review', score: '91%' },
  { name: 'Farah Lee', state: 'Submitted', score: '76%' },
  { name: 'Aina Rahman', state: 'In review', score: '74%' },
]

function ApplicantSnapshot({ setSelected, setSelectedRole, go }) {
  function openApplicant(name) {
    setSelected(name)
    setSelectedRole('Junior Software Developer')
    go('applicants/review')
  }

  return (
    <section className="hr-card hr-snapshot-card">
      <h2>Applicant snapshot</h2>
      <p>Junior Software Developer · Highest match first</p>

      {applicantSnapshot.map(applicant => (
        <button
          className="hr-snapshot-row"
          key={applicant.name}
          onClick={() => openApplicant(applicant.name)}
        >
          <span>
            <strong>{applicant.name}</strong>
            <small>{applicant.state}</small>
          </span>
          <b>{applicant.score}</b>
        </button>
      ))}

      <small className="hr-score-note">
        Illustrative scores · Recalculate all with v1 before ranking. Your hiring
        team makes the final decision.
      </small>
    </section>
  )
}

export function DashboardPage({ page, go, setSelected, setSelectedRole }) {
  function openApplicantList(route) {
    go(route)
  }

  return (
    <>
      <div className="hr-dashboard-context">
        <span>
          {page.startsWith('verification')
            ? 'HR / RECRUITER · Maya Lim'
            : 'HR / RECRUITER'}
        </span>
        <span>
          {page.startsWith('verification')
            ? ''
            : page.startsWith('applicants') || page === 'evidence'
              ? 'Maya Lim · Straits Digital'
              : 'Maya Lim · HR / RECRUITER'}
        </span>
      </div>

      <header className="hr-dashboard-heading">
        <div>
          <h1>Recruitment overview</h1>
          <p>Straits Digital · Track open roles and applications awaiting review.</p>
        </div>
        <Button onClick={() => go('vacancy/new')}>
          Create vacancy <span>→</span>
        </Button>
      </header>

      <div className="hr-dashboard-metrics">
        {dashboardMetrics.map(metric => (
          <button
            className="hr-dashboard-metric"
            key={metric.label}
            onClick={() => go(metric.route)}
          >
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <b>{metric.link} <i>→</i></b>
          </button>
        ))}
      </div>

      <div className="hr-dashboard-panels">
        <section className="hr-card hr-pipeline-card">
          <div className="hr-eyebrow">YOUR HIRING PIPELINE</div>
          <h2>Your published vacancies</h2>
          <p className="hr-panel-subtitle">
            Prioritise applicant review for your open roles.
          </p>

          <button
            className="hr-pipeline-row"
            onClick={() => openApplicantList('applicants')}
          >
            <span>
              <strong>Junior Software Developer</strong>
              <small>Melaka · Published</small>
            </span>
            <b>12 applicants</b>
          </button>
          <button
            className="hr-pipeline-row"
            onClick={() => openApplicantList('applicants/graduate')}
          >
            <span>
              <strong>Graduate QA Analyst</strong>
              <small>Kuala Lumpur · Published</small>
            </span>
            <b>6 applicants</b>
          </button>

          <Button onClick={() => go('applicants')}>
            Review applicants <span>→</span>
          </Button>
        </section>

        <ApplicantSnapshot
          setSelected={setSelected}
          setSelectedRole={setSelectedRole}
          go={go}
        />
      </div>

      <button className="hr-draft-banner" onClick={() => go('vacancy/new')}>
        <span>
          <strong>Continue your vacancy draft</strong>
          <small>Junior Software Developer · Selangor · Draft</small>
          <em>Review the role details and requirements before publishing.</em>
        </span>
        <b>▣ Manage vacancies <i>→</i></b>
      </button>
    </>
  )
}
