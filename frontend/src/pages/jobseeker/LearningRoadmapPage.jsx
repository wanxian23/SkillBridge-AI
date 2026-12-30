import { useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import VacancyEmptyState from '../../components/jobseeker/VacancyEmptyState'
import SavedVacancyList from '../../components/jobseeker/SavedVacancyList'
import SavedVacancyTable from '../../components/jobseeker/SavedVacancyTable'
import JobFact from '../../components/jobseeker/JobFact'
import useApiLoad from '../../hooks/useApiLoad'
import { generateRoadmap, refreshRoadmap, loadRoadmaps, updateRoadmapActivity } from '../../services/jobSeekerRoadmaps'
import { formatDuration } from '../../utils/duration'
import '../../styles/jobseeker/LearningRoadmapDetail.css'

const statusLabels = { NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' }
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'Asia/Kuala_Lumpur' })
const timeFormat = new Intl.DateTimeFormat('en-MY', { timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' })

export default function LearningRoadmapPage() {
  const { jobId, roadmapId } = useParams()
  if (jobId || roadmapId) {
    return <RoadmapDetails key={jobId ?? roadmapId} jobId={jobId} roadmapId={roadmapId} />
  }
  return <SavedRoadmaps />
}

function SavedRoadmaps() {
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState('todo')
  const result = useApiLoad(loadRoadmaps, undefined, attempt)
  const records = result.data ?? []
  const remaining = records.filter(roadmap => roadmap.status !== 'COMPLETED')
  const completed = records.filter(roadmap => roadmap.status === 'COMPLETED')
  const shown = view === 'completed' ? completed : remaining
  return (
    <div className="js-page">
      <PageHeading title="Your learning roadmaps"
        subtitle="Pick up where you left off and track your skill development for each role." />
      {result.status === 'loading' && <p role="status">Loading your learning roadmaps…</p>}
      {result.status === 'error' && <RoadmapError error={result.error} retry={() => setAttempt(attempt + 1)} />}
      {result.status === 'ready' && result.data.length === 0 && (
        <VacancyEmptyState title="No learning roadmaps yet">
          Analyse the skill gaps for a vacancy, then select <strong>Generate learning roadmap</strong> to save a plan.
        </VacancyEmptyState>
      )}
      {records.length > 0 && (
        <div className="js-vacancy-views" role="group" aria-label="Learning roadmap progress views">
          <button type="button" aria-pressed={view === 'todo'} onClick={() => setView('todo')}>
            To Do <span className="js-vacancy-views__count">{remaining.length}</span>
          </button>
          <button type="button" aria-pressed={view === 'completed'} onClick={() => setView('completed')}>
            Completed <span className="js-vacancy-views__count">{completed.length}</span>
          </button>
        </div>
      )}
      {records.length > 0 && shown.length === 0 && (
        <Card title={view === 'completed' ? 'No completed roadmaps yet' : 'No unfinished roadmaps'}>
          <p>{view === 'completed' ? 'Finished roadmaps will appear here.' : 'You can revisit your finished roadmaps in the Completed tab.'}</p>
        </Card>
      )}
      {shown.length > 0 && (
        <SavedVacancyList key={view} records={shown} statuses={statusLabels} dateField="createdAt" searchCompany={false}
          searchPlaceholder="Search by role title" titleSortLabel="Role title A–Z">
          {roadmaps => (
            <SavedVacancyTable title="Saved Roadmaps" total={shown.length}
              columns={['Role', 'Progress', 'Saved On']}
              rows={roadmaps.map(roadmap => ({
                id: roadmap.id,
                to: `/jobseeker/learning-roadmap/${roadmap.id}`,
                cells: [
                  <strong>{roadmap.title}</strong>,
                  <RoadmapStatus status={roadmap.status} />,
                  <time dateTime={roadmap.createdAt}>
                    {dateFormat.format(new Date(roadmap.createdAt))}
                    <small>{timeFormat.format(new Date(roadmap.createdAt))}</small>
                  </time>,
                ],
              }))} />
          )}
        </SavedVacancyList>
      )}
    </div>
  )
}

function RoadmapDetails({ jobId, roadmapId }) {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(jobId ? generateRoadmap : refreshRoadmap, jobId ?? roadmapId, attempt)
  if (result.status === 'loading') return <p className="js-page" role="status">Loading learning roadmap…</p>
  if (result.status === 'error') {
    return (
      <div className="js-page">
        <PageHeading title="Learning roadmap" />
        <RoadmapError error={result.error} retry={() => setAttempt(attempt + 1)} />
        <Button to="/jobseeker/learning-roadmap" variant="tint">Back to saved roadmaps</Button>
      </div>
    )
  }
  return <RoadmapContent initial={result.data} />
}

function RoadmapError({ error, retry }) {
  const status = error?.response?.status
  const messages = {
    401: 'Sign in again, then reopen the roadmap.',
    403: 'The server refused the request. Sign in as a job seeker and try again.',
  }
  const message = messages[status]
    || (status < 500 && error.response.data?.message)
    || (status ? `The request failed (HTTP ${status}). Please try again.` : 'Could not reach the backend. Check your connection and try again.')
  return <Card title="Could not load the roadmap">
    <p role="alert">{message}</p>
    <Button variant="tint" onClick={retry}>Try again</Button>
  </Card>
}

function RoadmapStatus({ status }) {
  return <span className="js-saved-roadmap__status" data-status={status}>{statusLabels[status]}</span>
}

function RoadmapContent({ initial }) {
  const [plan, setPlan] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [resourceCheck, setResourceCheck] = useState('')
  const { roadmap, activities, uncoveredSkills } = plan
  const active = activities.filter(activity => activity.active || activity.status === 'COMPLETED')
  const completed = active.filter(activity => activity.status === 'COMPLETED').length
  const roadmapSkillIds = [...new Set(active.filter(activity => activity.status === 'COMPLETED')
    .flatMap(activity => activity.skillIds ?? []))]
  const minutes = active.reduce((total, activity) => total + activity.durationMinutes, 0)
  const progress = active.length > 0 ? Math.round(completed / active.length * 100) : 0

  async function update(activity) {
    setSaving(true)
    setError('')
    try {
      const next = activity.status === 'NOT_STARTED' ? 'IN_PROGRESS' : 'COMPLETED'
      setPlan(await updateRoadmapActivity(roadmap.id, activity.id, next))
    } catch {
      setError('Could not save your progress. Try the activity again.')
    } finally {
      setSaving(false)
    }
  }

  async function checkResources() {
    setSaving(true)
    setError('')
    setResourceCheck('Checking the catalogue…')
    try {
      const refreshed = await refreshRoadmap(roadmap.id)
      setPlan(refreshed)
      setResourceCheck(refreshed.activities.length > activities.length
        ? 'New resources were added to your roadmap.'
        : 'No new resources are available yet.')
    } catch {
      setResourceCheck('')
      setError('Could not check the catalogue. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="js-page js-roadmap-detail">
      <header className="js-roadmap-detail-heading">
        <div className="js-detail-identity">
          <JobFact icon="book" />
          <div>
            <p>Learning roadmap</p>
            <h1>{roadmap.title}</h1>
          </div>
        </div>
        <RoadmapStatus status={roadmap.status} />
      </header>
      {activities.length > 0 && (
        <Card className="js-roadmap-progress-card">
          <div className="js-roadmap-progress-heading">
            <h2>Your progress</h2>
            {active.length > 0 && <strong>{progress}%</strong>}
          </div>
          {active.length > 0 && <>
            <progress max={active.length} value={completed} aria-label="Activities completed" />
            <dl className="js-roadmap-progress-facts">
              <div>
                <dt><JobFact icon="book">Activities completed</JobFact></dt>
                <dd>{completed} of {active.length}</dd>
              </div>
              {minutes > 0 && (
                <div>
                  <dt><JobFact icon="clock">Estimated total time</JobFact></dt>
                  <dd>{formatDuration(minutes)}</dd>
                </div>
              )}
            </dl>
          </>}
          {active.length === 0 && <p>No active resources are available in this roadmap.</p>}
          {roadmap.status === 'COMPLETED' && <p>Add examples from your completed activities to your skill evidence.</p>}
        </Card>
      )}
      {error && <p role="alert" className="js-error">{error}</p>}
      {activities.length === 0 && uncoveredSkills.length === 0 && (
        <Card title="No learning activities needed">
          <p>No skill gaps were identified for this role when the roadmap was created.</p>
        </Card>
      )}
      {uncoveredSkills.length > 0 && (
        <Card className="js-roadmap-waiting">
          <div className="js-roadmap-resource-check">
            <div className="js-stack">
              <h2>Skills awaiting catalogue resources</h2>
              <ul className="js-roadmap-skills" aria-label="Skills awaiting resources">
                {uncoveredSkills.map(skill => <li key={skill}>{skill}</li>)}
              </ul>
              <p>Matching resources are added automatically when you open this roadmap.</p>
            </div>
            <div className="js-roadmap-resource-check__action">
              <Button variant="tint" showArrow={false} disabled={saving} onClick={checkResources}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 11a8 8 0 1 0-2 6m2-11v5h-5" />
                </svg>
                Check for new resources
              </Button>
            </div>
          </div>
          <div aria-live="polite">
            {resourceCheck && <p className="js-roadmap-check-result">{resourceCheck}</p>}
          </div>
        </Card>
      )}
      {uncoveredSkills.length === 0 && resourceCheck && (
        <Card><p role="status">{resourceCheck}</p></Card>
      )}
      {activities.length > 0 && (
        <section className="js-roadmap-activities" aria-labelledby="roadmap-activities-heading">
          <h2 id="roadmap-activities-heading">Learning activities</h2>
          <ol>
            {activities.map((activity, index) => (
              <li key={activity.id}>
                <RoadmapActivity activity={activity} index={index} saving={saving} onUpdate={() => update(activity)} />
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className="js-actions js-roadmap-detail-actions">
        <Button to="/jobseeker/learning-roadmap" variant="tint">Back to saved roadmaps</Button>
        <Button to="/jobseeker/profile/edit#skills" state={{ roadmapSkillIds }} variant="tint">Update skill evidence</Button>
      </div>
    </div>
  )
}

function RoadmapActivity({ activity, index, saving, onUpdate }) {
  return (
    <Card className="js-roadmap-activity">
      <header className="js-roadmap-activity-heading">
        <span className="js-roadmap-step" aria-hidden="true">{index + 1}</span>
        <h3>{activity.title}</h3>
        <RoadmapStatus status={activity.status} />
      </header>
      <div className="js-roadmap-facts">
        {activity.type && <JobFact icon="book">{activity.type.toLowerCase()}</JobFact>}
        {activity.difficulty && <JobFact icon="experience">{activity.difficulty.toLowerCase()}</JobFact>}
        {activity.durationMinutes > 0 && <JobFact icon="clock">{formatDuration(activity.durationMinutes)}</JobFact>}
        {URL.canParse(activity.url) && <span>{new URL(activity.url).hostname}</span>}
      </div>
      {activity.description && <p className="js-roadmap-activity-description">{activity.description}</p>}
      {activity.skills.length > 0 && <ul className="js-roadmap-skills" aria-label="Skills covered">
        {activity.skills.map(skill => <li key={skill}>{skill}</li>)}
      </ul>}
      <footer className="js-actions js-roadmap-activity-actions">
        {activity.active ? (
          <>
            <a className="js-resource-link" href={activity.url} target="_blank" rel="noreferrer">Open resource ↗</a>
            {activity.status !== 'COMPLETED' && (
              <Button disabled={saving} onClick={onUpdate}>
                {activity.status === 'NOT_STARTED' ? 'Start activity' : 'Mark as complete'}
              </Button>
            )}
          </>
        ) : <p>This resource is no longer active in the catalogue.</p>}
      </footer>
    </Card>
  )
}
