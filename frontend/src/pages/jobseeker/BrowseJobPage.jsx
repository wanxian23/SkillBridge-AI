import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import SaveJobButton from '../../components/jobseeker/SaveJobButton'
import { listJobSeekerVacancies } from '../../services/jobSeekerVacancies'
import { listApplications } from '../../services/jobSeekerApplications'
import useApiLoad from '../../hooks/useApiLoad'
import useSavedJobs from '../../hooks/useSavedJobs'
import { experienceLabels, vacancyClosingDate, vacancyMatchTone, vacancySalary } from '../../utils/jobSeekerVacancyDisplay'

const emptySearch = { keyword: '', location: '' }
const matchScore = new Intl.NumberFormat('en-MY', { style: 'percent', maximumFractionDigits: 2 })
const appliedDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'Asia/Kuala_Lumpur' })
const views = { all: 'All jobs', saved: 'Saved jobs', applied: 'Applied jobs' }

function VacancyMatch({ score, status }) {
  const unavailable = score == null
  return (
    <div className="js-vacancy-match" data-match-tone={vacancyMatchTone(score)}>
      <span className="js-vacancy-match__label">Profile match</span>
      <strong>{unavailable ? 'Unavailable' : matchScore.format(score / 100)}</strong>
      {status === 'PROVISIONAL' && <span className="js-vacancy-match__status">Provisional</span>}
    </div>
  )
}

export default function BrowseJobPage() {
  const [draft, setDraft] = useState(emptySearch)
  const [search, setSearch] = useState(emptySearch)
  const [category, setCategory] = useState('')
  const [type, setType] = useState('')
  const [experience, setExperience] = useState('')
  const [result, setResult] = useState({ status: 'loading', jobs: [] })
  const [attempt, setAttempt] = useState(0)
  const [applicationAttempt, setApplicationAttempt] = useState(0)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get('view')
  const view = requestedView === 'saved' || requestedView === 'applied' ? requestedView : 'all'
  const { status: savedStatus, saved, pending, saveError, toggleSaved, retry: retrySaved } = useSavedJobs()
  const applications = useApiLoad(listApplications, undefined, applicationAttempt)
  const appliedByJob = new Map((applications.data ?? []).map(application => [application.jobId, application]).reverse())

  useEffect(() => {
    const controller = new AbortController()
    listJobSeekerVacancies(controller.signal).then((jobs) => {
      if (!controller.signal.aborted) setResult({ status: 'ready', jobs })
    }, () => {
      if (!controller.signal.aborted) setResult({ status: 'error', jobs: [] })
    })
    return () => controller.abort()
  }, [attempt])

  const { jobs } = result
  const status = applications.status !== 'ready' ? applications.status : view === 'saved' ? savedStatus
    : view === 'applied' ? 'ready' : result.status
  const openJobs = new Map(jobs.map(job => [job.vacancy.id, job]))
  const savedJobs = [...saved.values()]
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))
  const appliedJobs = [...appliedByJob.values()].sort((a, b) => Date.parse(b.appliedAt) - Date.parse(a.appliedAt))
  let visibleJobs = jobs.filter(({ vacancy }) => !appliedByJob.has(vacancy.id))
  if (view === 'saved') {
    visibleJobs = savedJobs.map(job => ({
      ...(openJobs.get(job.id) ?? { vacancy: job, skillNames: [], summaryOnly: true }),
      application: appliedByJob.get(job.id),
    }))
  } else if (view === 'applied') {
    visibleJobs = appliedJobs.map(application => ({
      ...(openJobs.get(application.jobId) ?? {
        vacancy: { ...application, ...saved.get(application.jobId), id: application.jobId }, skillNames: [], summaryOnly: true,
      }),
      application,
    }))
  }
  const categories = [...new Set(visibleJobs.map(({ vacancy }) => vacancy.category).filter(Boolean))].sort()
  const types = [...new Set(visibleJobs.map(({ vacancy }) => vacancy.employmentType).filter(Boolean))].sort()
  const results = visibleJobs.filter(({ vacancy: job, skillNames }) => {
    const text = [job.title, job.company, ...skillNames].join(' ').toLowerCase()
    return text.includes(search.keyword.trim().toLowerCase()) &&
      job.location.toLowerCase().includes(search.location.trim().toLowerCase()) &&
      (!category || job.category === category) && (!type || job.employmentType === type) &&
      (!experience || job.experienceType === experience)
  })

  function resetSearch() {
    setDraft(emptySearch)
    setSearch(emptySearch)
    setCategory('')
    setType('')
    setExperience('')
  }

  function switchView(nextView) {
    if (nextView === view) return
    resetSearch()
    setSearchParams(nextView === 'all' ? {} : { view: nextView })
  }

  return (
    <div className="js-page">
      <PageHeading title="Find your next opportunity"
        subtitle="Explore open vacancies and see how your saved profile compares." />
      {saveError && <p className="js-error" role="alert">{saveError}</p>}
      {view !== 'saved' && savedStatus === 'error' && <p role="alert">Could not load saved jobs.{' '}
        <button type="button" className="js-text-button" onClick={retrySaved}>Retry</button>
      </p>}
      <form className="js-card js-search" onSubmit={(event) => {
        event.preventDefault()
        setSearch(draft)
      }}>
        <label>
          Job title, company or skill
          <input value={draft.keyword} placeholder="Software developer, Java, SQL…"
            onChange={(event) => setDraft({ ...draft, keyword: event.target.value })} />
        </label>
        <label>
          Location
          <input value={draft.location} placeholder="e.g. Melaka"
            onChange={(event) => setDraft({ ...draft, location: event.target.value })} />
        </label>
        <Button type="submit">Search jobs</Button>
      </form>
      <div className="js-vacancy-views" role="group" aria-label="Vacancy view">
        {Object.entries(views).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={view === key} onClick={() => switchView(key)}>
            {label}
            {applications.status === 'ready' && key === 'saved' && savedStatus === 'ready' && (
              <span className="js-vacancy-views__count">{savedJobs.length}</span>
            )}
            {applications.status === 'ready' && key === 'applied' && <span className="js-vacancy-views__count">{appliedJobs.length}</span>}
          </button>
        ))}
      </div>
      <div className="js-columns">
        <div className="js-stack">
          {status === 'loading' && <p role="status">Loading {views[view].toLowerCase()}…</p>}
          {status === 'error' && (
            <Card title={`Could not load ${applications.status === 'error' ? 'applications' : views[view].toLowerCase()}`}>
              <p role="alert">Please try again.</p>
              <Button variant="tint" onClick={() => {
                if (applications.status === 'error') setApplicationAttempt(value => value + 1)
                else if (view === 'saved') retrySaved()
                else {
                  setResult({ status: 'loading', jobs: [] })
                  setAttempt(value => value + 1)
                }
              }}>Try again</Button>
            </Card>
          )}
          {status === 'ready' && (
            <>
              <h3>{results.length} {view === 'all' ? (results.length === 1 ? 'open vacancy' : 'open vacancies')
                : `${view} ${results.length === 1 ? 'job' : 'jobs'}`}</h3>
              {results.map(({ vacancy: job, skillNames, score, matchStatus, summaryOnly, application, vacancyStatus }) => {
                const destination = application || !summaryOnly || job.open ? `/jobseeker/jobs/${job.id}` : null
                const listingStatus = vacancyStatus ?? application?.vacancyStatus ?? job.vacancyStatus
                return (
                <Card key={job.id} className={destination ? 'js-job-card js-hover-surface' : 'js-job-card'}>
                  <div className="js-vacancy-card-header">
                    <div>
                      <h2>{destination ? (
                        <Link className="js-job-card__link" to={destination} state={{ browseView: view }}>{job.title}</Link>
                      ) : job.title}</h2>
                      <p>{job.company} · {job.location}</p>
                    </div>
                    {(!summaryOnly || listingStatus === 'UNDER_REVIEW') && (
                      <div className="js-vacancy-score-status">
                        {listingStatus === 'UNDER_REVIEW' && <span className="js-vacancy-review-badge">Your report is under review</span>}
                        {!summaryOnly && <VacancyMatch score={score} status={matchStatus} />}
                      </div>
                    )}
                  </div>
                  {job.employmentType && <strong>{summaryOnly ? job.employmentType : `${vacancySalary(job)} · ${job.employmentType}`}</strong>}
                  {skillNames.length > 0 && <p>{skillNames.join(', ')}</p>}
                  <div className="js-job-card__footer">
                    <p className="js-small">
                      {application ? `Applied ${appliedDate.format(new Date(application.appliedAt))}` : <>
                        {experienceLabels[job.experienceType] || experienceLabels.UNSPECIFIED}
                        {summaryOnly ? (job.open ? '' : ' · Vacancy unavailable') : ` · Closes ${vacancyClosingDate(job.closingDate)}`}
                      </>}
                    </p>
                    {listingStatus === 'INACTIVE' && <span className="js-vacancy-moderation-notice">Vacancy deactivated</span>}
                    {listingStatus !== 'INACTIVE' && <SaveJobButton job={job} saved={saved.has(job.id)}
                      disabled={savedStatus !== 'ready' || Boolean(pending[job.id]) || (summaryOnly && !job.open && !saved.has(job.id))}
                      onClick={() => toggleSaved(job)} />}
                  </div>
                </Card>
                )
              })}
              {results.length === 0 && (
                <Card title={visibleJobs.length ? 'No jobs match your filters' : view === 'all' ? 'No open vacancies' : `No ${view} jobs yet`}>
                  {visibleJobs.length > 0 && <Button variant="tint" onClick={resetSearch}>Reset search</Button>}
                  {view === 'saved' && visibleJobs.length === 0 && <p>Select a vacancy’s bookmark to save it here.</p>}
                  {view === 'applied' && visibleJobs.length === 0 && <p>Jobs you apply to will appear here.</p>}
                </Card>
              )}
            </>
          )}
        </div>
        <Card title="Refine your search">
          <label>
            Job category
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {categories.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>
            Employment type
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">All types</option>
              {types.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>
            Experience requirement
            <select value={experience} onChange={(event) => setExperience(event.target.value)}>
              <option value="">Any requirement</option>
              {Object.entries(experienceLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <h3 className="js-accent">Match scores explained</h3>
          <p>Open a job to see which requirements your saved profile meets.</p>
          <Button to="/jobseeker/profile" variant="tint">Review my profile</Button>
        </Card>
      </div>
    </div>
  )
}
