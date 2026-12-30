import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import JobFact from '../../components/jobseeker/JobFact'
import useApiLoad from '../../hooks/useApiLoad'
import { getJobSeekerDashboard } from '../../services/jobSeekerDashboard'
import { jobSeekerGreeting } from '../../utils/jobSeekerGreeting'
import { vacancyMatchTone, vacancySalary } from '../../utils/jobSeekerVacancyDisplay'
import { formatDuration } from '../../utils/duration'
import mapIcon from '../../assets/jobseeker/map.svg'
import sparkIcon from '../../assets/jobseeker/spark.svg'
import profileIcon from '../../assets/icons/person.svg'
import skillsIcon from '../../assets/icons/bar-chart-line.svg'
import applicationIcon from '../../assets/icons/file-earmark-person.svg'
import '../../styles/jobseeker/JobSeekerDashboard.css'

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
    <div className="js-page js-dashboard">
      <header className="js-dashboard-heading">
        <PageHeading
          title={firstName ? `${greeting}, ${firstName}` : greeting}
          subtitle="See your progress and pick up where you left off."
        />
        <Button to="/jobseeker/jobs">Browse jobs</Button>
      </header>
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
  const nextActivity = learning?.nextActivity
  const duration = formatDuration(nextActivity?.durationMinutes)
  const vacancy = recommendation?.vacancy
  const score = recommendation?.score
  const profilePath = profile.nextSection === 'Skills' ? '/jobseeker/profile/edit#skills' : '/jobseeker/profile/edit'
  const analysisPath = skillGaps ? `/jobseeker/skill-gaps/${skillGaps.id}` : '/jobseeker/skill-gaps'
  const roadmapPath = learning ? `/jobseeker/learning-roadmap/${learning.id}` : '/jobseeker/learning-roadmap'

  return (
    <>
      <section className="js-dashboard-overview" aria-label="Your progress">
        <ProgressLink icon={profileIcon} label="Profile completeness" value={`${profile.completed} of ${profile.total} sections`}
          detail={profile.nextSection ? `Next: ${profile.nextSection}` : 'Review your profile'} to={profilePath}>
          {profile.total > 0 && <progress max={profile.total} value={profile.completed} aria-label="Profile completeness" />}
        </ProgressLink>
        <ProgressLink icon={skillsIcon} label="Priority skill gaps" value={skillGaps?.priorityCount ?? 'No analysis yet'}
          detail={skillGaps?.title || 'Choose a vacancy to analyse'} to={analysisPath} />
        <ProgressLink icon={mapIcon} label="Learning progress"
          value={learning?.total ? `${learning.completed} of ${learning.total} activities` : learning ? 'No activities yet' : 'No roadmap yet'}
          detail={learning?.title || 'Find a roadmap'} to={roadmapPath} />
      </section>
      <div className="js-dashboard-panels">
        <Card title="Recommended vacancy">
          {vacancy ? (
            <>
              <div className="js-dashboard-role">
                <div>
                  <h3>{vacancy.title}</h3>
                  <div className="js-dashboard-facts">
                    {vacancy.company && <JobFact icon="company">{vacancy.company}</JobFact>}
                    {vacancy.location && <JobFact icon="location">{vacancy.location}</JobFact>}
                    {vacancy.employmentType && <JobFact icon="employment">{vacancy.employmentType}</JobFact>}
                  </div>
                </div>
                <div className="js-vacancy-match" data-match-tone={vacancyMatchTone(score)}>
                  <span className="js-vacancy-match__label">Profile match</span>
                  <strong>{score == null ? 'Unavailable' : `${scoreFormat.format(score)}%`}</strong>
                </div>
              </div>
              <JobFact icon="salary"><strong>{vacancySalary(vacancy)}</strong></JobFact>
              {recommendation.skillNames.length > 0 && <div className="js-tags">
                {recommendation.skillNames.slice(0, 5).map(skill => <span key={skill}>{skill}</span>)}
                {recommendation.skillNames.length > 5 && <span>+{recommendation.skillNames.length - 5} more</span>}
              </div>}
              {recommendation.matchStatus === 'PROVISIONAL' && <p className="js-note">Some requirements still need profile evidence.</p>}
              <div className="js-dashboard-panel-action"><Button to={`/jobseeker/jobs/${vacancy.id}`}>View job</Button></div>
            </>
          ) : (
            <>
              <p>No new vacancy recommendations yet. Browse jobs to see current listings.</p>
            </>
          )}
        </Card>
        <Card title="Continue learning">
          {learning ? (
            <>
              <div className="js-dashboard-role">
                <h3>{learning.title}</h3>
                <span className="js-badge">{learningLabels[learning.status]}</span>
              </div>
              {nextActivity && <div className="js-dashboard-next-activity">
                <JobFact icon="book"><strong>Up next</strong></JobFact>
                <p>{nextActivity.title}</p>
                <div className="js-dashboard-facts">
                  {nextActivity.type && <span className="js-dashboard-activity-type">{nextActivity.type.toLowerCase()}</span>}
                  {nextActivity.difficulty && <JobFact icon="experience">{nextActivity.difficulty.toLowerCase()}</JobFact>}
                  {duration && <JobFact icon="clock">{duration}</JobFact>}
                </div>
              </div>}
              {learning.total > 0 ? (
                <>
                  <progress max={learning.total} value={learning.completed} aria-label="Learning progress" />
                  <p className="js-small">{learning.completed} of {learning.total} activities completed</p>
                </>
              ) : <p className="js-small">This roadmap has no learning activities yet.</p>}
            </>
          ) : <p>Analyse the skill gaps for a vacancy to create your first roadmap.</p>}
          <div className="js-dashboard-panel-action">
            <Button variant="tint" to={roadmapPath}>{learning ? 'Open roadmap' : 'View roadmaps'}</Button>
          </div>
        </Card>
      </div>
      <Card title="Manage your applications">
        <div className="js-dashboard-tools">
          <ProgressLink icon={sparkIcon} label="Resume Studio" detail="Create or update a resume" to="/jobseeker/resume-studio" />
          <ProgressLink icon={applicationIcon} label="My Applications" detail="Track your submitted applications" to="/jobseeker/applications" />
        </div>
      </Card>
    </>
  )
}

function ProgressLink({ icon, label, value, detail, to, children }) {
  return (
    <Link className="js-dashboard-link" to={to}>
      <span aria-hidden="true" className="js-dashboard-link-icon" style={{ '--dashboard-icon': `url("${icon}")` }} />
      <span className="js-dashboard-link-content">
        <span className="js-dashboard-link-label">{label}</span>
        {value != null && <strong>{value}</strong>}
        <span className="js-dashboard-link-detail">{detail}</span>
        {children}
      </span>
      <span className="js-dashboard-link-arrow" aria-hidden="true">→</span>
    </Link>
  )
}
