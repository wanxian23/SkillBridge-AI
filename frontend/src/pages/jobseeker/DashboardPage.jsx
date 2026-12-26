import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import useApiLoad from '../../hooks/useApiLoad'
import { getJobSeekerDashboard } from '../../services/jobSeekerDashboard'
import { jobSeekerGreeting } from '../../utils/jobSeekerGreeting'
import { vacancySalary } from '../../utils/jobSeekerVacancyDisplay'
import { formatDuration } from '../../utils/duration'
import mapIcon from '../../assets/jobseeker/map.svg'
import sparkIcon from '../../assets/jobseeker/spark.svg'

const scoreFormat = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const learningLabels = { NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' }

export default function DashboardPage() {
  const { fullName } = useOutletContext()
  const firstName = fullName.trim().split(/\s+/)[0]
  const [greeting, setGreeting] = useState(jobSeekerGreeting)
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(getJobSeekerDashboard, undefined, attempt)

  useEffect(() => {
    const timer = window.setInterval(() => setGreeting(jobSeekerGreeting()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="js-page">
      <PageHeading
        title={firstName ? `${greeting}, ${firstName}` : greeting}
        subtitle="Review your job matches, learning progress, and next steps."
      />
      {result.status === 'loading' && <p role="status">Loading your dashboard…</p>}
      {result.status === 'error' && (
        <Card title="Could not load your dashboard">
          <Button variant="tint" onClick={() => setAttempt(value => value + 1)}>Try again</Button>
        </Card>
      )}
      {result.status === 'ready' && <DashboardContent data={result.data} />}
    </div>
  )
}

function DashboardContent({ data }) {
  const { recommendation, skillGaps, learning, profile } = data
  const vacancy = recommendation?.vacancy
  const score = recommendation?.score
  const analysisPath = skillGaps ? `/jobseeker/skill-gaps/${skillGaps.id}` : '/jobseeker/skill-gaps'
  const roadmapPath = learning ? `/jobseeker/learning-roadmap/${learning.id}` : '/jobseeker/learning-roadmap'

  return (
    <>
      <div className="js-stats">
        <Link className="js-stat" to="/jobseeker/jobs">
          <span>Top job match</span>
          <strong>{score == null ? '—' : `${scoreFormat.format(score)}%`}</strong>
          <b>Browse jobs →</b>
        </Link>
        <Link className="js-stat" to={analysisPath}>
          <span>Priority skill gaps</span>
          <strong>{skillGaps?.priorityCount ?? '—'}</strong>
          {skillGaps && <span>{skillGaps.title}</span>}
          <b>Review skill gaps →</b>
        </Link>
        <Link className="js-stat" to={roadmapPath}>
          <span>Learning progress</span>
          <strong>{learning?.total ? `${learning.completed} of ${learning.total}` : '—'}</strong>
          <b>Open roadmap →</b>
        </Link>
      </div>
      <div className="js-columns js-dashboard-priorities">
        <Card>
          <p className="js-eyebrow">RECOMMENDED FOR YOU</p>
          {vacancy ? (
            <>
              <h2 className="js-feature-title">{vacancy.title}</h2>
              <p>{[vacancy.company, vacancy.location, vacancy.employmentType].filter(Boolean).join(' · ')}</p>
              <strong>{vacancySalary(vacancy)}</strong>
              {recommendation.skillNames.length > 0 && <div className="js-tags">
                {recommendation.skillNames.slice(0, 5).map(skill => <span key={skill}>{skill}</span>)}
                {recommendation.skillNames.length > 5 && <span>+{recommendation.skillNames.length - 5} more</span>}
              </div>}
              {recommendation.matchStatus === 'PROVISIONAL' && <p className="js-note">Some requirements still need profile evidence.</p>}
              <div><Button to={`/jobseeker/jobs/${vacancy.id}`}>View job</Button></div>
            </>
          ) : (
            <>
              <h2 className="js-feature-title">No new vacancies to recommend</h2>
              <p>Open Browse Jobs to see the current listings.</p>
              <div><Button to="/jobseeker/jobs">Browse jobs</Button></div>
            </>
          )}
        </Card>
        <Card title="Continue learning">
          {learning ? (
            <>
              <span className="js-badge">{learningLabels[learning.status]}</span>
              <h3>{learning.nextActivity?.title ?? learning.title}</h3>
              {learning.nextActivity && <p className="js-small">{[
                learning.nextActivity.type?.toLowerCase(), learning.nextActivity.difficulty?.toLowerCase(),
                formatDuration(learning.nextActivity.durationMinutes),
              ].filter(Boolean).join(' · ')}</p>}
              {learning.total > 0 ? (
                <>
                  <progress max={learning.total} value={learning.completed} aria-label="Learning progress" />
                  <p className="js-small">{learning.completed} of {learning.total} activities completed</p>
                </>
              ) : <p className="js-small">This roadmap has no learning activities yet.</p>}
            </>
          ) : <p>Analyse the skill gaps for a vacancy to create your first roadmap.</p>}
          <Link className="js-icon-link" to={roadmapPath}>
            <img src={mapIcon} alt="" />
            {learning ? 'Open roadmap' : 'View learning roadmaps'}
          </Link>
        </Card>
      </div>
      <div className="js-columns js-readiness">
        <Card title={`Profile completeness · ${profile.completed} of ${profile.total} sections`}>
          <progress max={profile.total} value={profile.completed} aria-label="Profile completeness" />
          <Link className="js-text-link" to={profile.nextSection === 'Skills' ? '/jobseeker/profile/edit#skills' : '/jobseeker/profile/edit'}>
            {profile.nextSection ? `Complete ${profile.nextSection.toLowerCase()}` : 'Review your profile'} →
          </Link>
        </Card>
        <Card tint className="js-resume-banner">
          <div>
            <h3>Prepare your next application</h3>
            <p>Create or refine your resume, then review it before applying.</p>
          </div>
          <Link className="js-icon-link" to="/jobseeker/resume-studio">
            <img src={sparkIcon} alt="" />
            Resume studio
          </Link>
        </Card>
      </div>
    </>
  )
}
