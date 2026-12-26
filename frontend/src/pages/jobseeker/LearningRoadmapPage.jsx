import { useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import VacancyEmptyState from '../../components/jobseeker/VacancyEmptyState'
import SavedVacancyList from '../../components/jobseeker/SavedVacancyList'
import useApiLoad from '../../hooks/useApiLoad'
import { generateRoadmap, refreshRoadmap, loadRoadmaps, updateRoadmapActivity } from '../../services/jobSeekerRoadmaps'

const statusLabels = { NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' }
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })

export default function LearningRoadmapPage() {
  const { jobId, roadmapId } = useParams()
  if (jobId || roadmapId) {
    return <RoadmapDetails key={jobId ?? roadmapId} jobId={jobId} roadmapId={roadmapId} />
  }
  return <SavedRoadmaps />
}

function SavedRoadmaps() {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(loadRoadmaps, undefined, attempt)
  return (
    <div className="js-page">
      <PageHeading title="Your learning roadmaps"
        subtitle="Pick up where you left off and track your progress for each vacancy." />
      {result.status === 'loading' && <p role="status">Loading your learning roadmaps…</p>}
      {result.status === 'error' && <RoadmapError retry={() => setAttempt(attempt + 1)} />}
      {result.status === 'ready' && result.data.length === 0 && (
        <VacancyEmptyState title="No learning roadmaps yet">
          Analyse the skill gaps for a vacancy, then select <strong>Generate learning roadmap</strong> to save a plan.
        </VacancyEmptyState>
      )}
      {result.data?.length > 0 && (
        <SavedVacancyList records={result.data} statuses={statusLabels} dateField="createdAt">
          {roadmaps => (
        <div className="js-saved-list-panel">
        <div className="js-saved-list-head" aria-hidden="true">
          <span>Vacancy &amp; Company</span><span>Progress</span><span>Saved on</span><span>Action</span>
        </div>
        <ul className="js-saved-roadmaps" aria-label="Saved learning roadmaps">
          {roadmaps.map(roadmap => (
            <li className="js-saved-roadmap" key={roadmap.id}>
              <div className="js-saved-roadmap__job">
                <div>
                  <h2>{roadmap.title}</h2>
                  <p>{roadmap.company}</p>
                </div>
              </div>
              <div className="js-saved-roadmap__meta">
                <span className="js-saved-roadmap__status" data-status={roadmap.status}>
                  {statusLabels[roadmap.status]}
                </span>
              </div>
                <time className="js-saved-roadmap__date" dateTime={roadmap.createdAt}>
                  {dateFormat.format(new Date(roadmap.createdAt))}
                </time>
              <Button to={`/jobseeker/learning-roadmap/${roadmap.id}`} variant="tint">Open roadmap</Button>
            </li>
          ))}
        </ul>
        </div>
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
        <RoadmapError retry={() => setAttempt(attempt + 1)} />
        <Button to="/jobseeker/learning-roadmap" variant="tint">Back to saved roadmaps</Button>
      </div>
    )
  }
  return <RoadmapContent initial={result.data} />
}

function RoadmapError({ retry }) {
  return <Card title="Could not load the roadmap">
    <Button variant="tint" onClick={retry}>Try again</Button>
  </Card>
}

function RoadmapContent({ initial }) {
  const [plan, setPlan] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [resourceCheck, setResourceCheck] = useState('')
  const { roadmap, activities, uncoveredSkills } = plan
  const active = activities.filter(activity => activity.active || activity.status === 'COMPLETED')
  const completed = active.filter(activity => activity.status === 'COMPLETED').length
  const minutes = active.reduce((total, activity) => total + activity.durationMinutes, 0)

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
    <div className="js-page js-learning">
      <PageHeading title="Learning roadmap" subtitle={`${roadmap.title} · ${roadmap.company}`} />
      {activities.length > 0 && (
        <Card title="Your progress">
          <p><strong>{completed} of {active.length} activities completed</strong>{minutes > 0 && ` · ${minutes} min estimated total`}</p>
          {active.length > 0 && <progress max={active.length} value={completed} aria-label="Activities completed" />}
          {roadmap.status === 'COMPLETED' && <p>Add examples from your completed activities to your skill evidence.</p>}
        </Card>
      )}
      {error && <p role="alert" className="js-error">{error}</p>}
      {activities.length === 0 && uncoveredSkills.length === 0 && (
        <Card title="No learning activities needed">
          <p>Your profile has no scored skill gaps for this vacancy.</p>
        </Card>
      )}
      {uncoveredSkills.length > 0 && (
        <Card>
          <div className="js-roadmap-resource-check">
            <div className="js-stack">
              <h2>Skills awaiting catalogue resources</h2>
              <p>{uncoveredSkills.join(', ')}</p>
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
              <p className="js-small" role="status">{resourceCheck}</p>
            </div>
          </div>
        </Card>
      )}
      {uncoveredSkills.length === 0 && resourceCheck && (
        <Card><p role="status">{resourceCheck}</p></Card>
      )}
      {activities.map(activity => (
        <Card key={activity.id}>
          <div className="js-between">
            <h2>{activity.title}</h2>
            <span className="js-saved-roadmap__status" data-status={activity.status}>{statusLabels[activity.status]}</span>
          </div>
          {activity.skills.length > 0 && <p className="js-ink">{activity.skills.join(', ')}</p>}
          <p className="js-small">
            {URL.canParse(activity.url) && `${new URL(activity.url).hostname} · `}
            {activity.type.toLowerCase()} · {activity.difficulty.toLowerCase()} · {activity.durationMinutes} min
          </p>
          {activity.description && <p>{activity.description}</p>}
          {activity.active ? (
            <div className="js-actions">
              <a className="js-resource-link" href={activity.url} target="_blank" rel="noreferrer">Open resource ↗</a>
              {activity.status !== 'COMPLETED' && (
                <Button disabled={saving} onClick={() => update(activity)}>
                  {activity.status === 'NOT_STARTED' ? 'Start activity' : 'Mark as complete'}
                </Button>
              )}
            </div>
          ) : <p className="js-small">This resource is no longer active in the catalogue.</p>}
        </Card>
      ))}
      <div className="js-actions">
        <Button to={roadmap.analysisId ? `/jobseeker/skill-gaps/${roadmap.analysisId}` : '/jobseeker/skill-gaps'}
          variant="tint">Back to skill gaps</Button>
        <Button to="/jobseeker/profile/edit#skills" variant="tint">Update skill evidence</Button>
      </div>
    </div>
  )
}
