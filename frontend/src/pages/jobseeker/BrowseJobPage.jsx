import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import SaveJobButton from '../../components/jobseeker/SaveJobButton'
import JobFact from '../../components/jobseeker/JobFact'
import { educationRequirements, employmentTypes, filterOptions, filterValue, jobCategories,
  matchesSalaryRange, qualificationFilterValue, salaryRanges } from '../../data/jobBrowseFilters'
import { listJobSeekerVacancies } from '../../services/jobSeekerVacancies'
import { listApplications } from '../../services/jobSeekerApplications'
import useApiLoad from '../../hooks/useApiLoad'
import useSavedJobs from '../../hooks/useSavedJobs'
import { experienceLabels, vacancyClosingDate, vacancyMatchTone, vacancySalary } from '../../utils/jobSeekerVacancyDisplay'
import '../../styles/jobseeker/BrowseJobResults.css'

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
  const [search, setSearch] = useState(emptySearch)
  const [category, setCategory] = useState('')
  const [type, setType] = useState('')
  const [experience, setExperience] = useState('')
  const [salary, setSalary] = useState('')
  const [education, setEducation] = useState('')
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
  const categories = filterOptions(jobCategories, visibleJobs.map(({ vacancy }) => vacancy.category))
  const types = filterOptions(employmentTypes, visibleJobs.map(({ vacancy }) => vacancy.employmentType))
  const educationOptions = new Map(Object.entries(educationRequirements))
  for (const { vacancy } of visibleJobs) {
    const key = qualificationFilterValue(vacancy.minimumQualificationLevel)
    if (!educationOptions.has(key)) educationOptions.set(key, vacancy.minimumQualificationLevel.trim())
  }
  const salaryRange = salary === '' ? undefined : salaryRanges[Number(salary)]
  const hasFilters = Boolean(search.keyword.trim() || search.location.trim() || category || type || experience || salary || education)
  const results = visibleJobs.filter(({ vacancy: job, skillNames }) => {
    const text = [job.title, job.company, ...skillNames].join(' ').toLowerCase()
    return text.includes(search.keyword.trim().toLowerCase()) &&
      filterValue(job.location).includes(search.location.trim().toLowerCase()) &&
      (!category || filterValue(job.category) === category) &&
      (!type || filterValue(job.employmentType) === type) &&
      (!experience || (job.experienceType?.trim().toUpperCase() || 'UNSPECIFIED') === experience) &&
      (!education || qualificationFilterValue(job.minimumQualificationLevel) === education) &&
      matchesSalaryRange(job, salaryRange)
  })

  function resetSearch() {
    setSearch(emptySearch)
    setCategory('')
    setType('')
    setExperience('')
    setSalary('')
    setEducation('')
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
      <div className="js-card js-search" role="search" aria-label="Search jobs">
        <label>
          Job title, company or skill
          <input type="search" value={search.keyword} placeholder="Software developer, Java, SQL…"
            onChange={(event) => setSearch({ ...search, keyword: event.target.value })} />
        </label>
        <label>
          Location
          <input type="search" value={search.location} placeholder="e.g. Melaka"
            onChange={(event) => setSearch({ ...search, location: event.target.value })} />
        </label>
      </div>
      <div className="js-browse-results">
        <Card title="Refine your search" className="js-browse-refine">
          <label>
            Job category
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {[...categories].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>
            Employment type
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">All types</option>
              {[...types].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>
            Estimated monthly salary
            <select value={salary} onChange={(event) => setSalary(event.target.value)}>
              <option value="">Any salary range</option>
              {salaryRanges.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
            </select>
          </label>
          <label>
            Minimum education required
            <select value={education} onChange={(event) => setEducation(event.target.value)}>
              <option value="">Any education level</option>
              {[...educationOptions].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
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
          <div className="js-browse-match-help">
            <h3>How matches work</h3>
            <p>Open a job to see which requirements your saved profile meets.</p>
            <Link className="js-text-link" to="/jobseeker/profile">Review my profile →</Link>
          </div>
        </Card>
        <section className="js-browse-results-list" aria-label="Job results">
          {status === 'loading' && <Card><p role="status">Loading {views[view].toLowerCase()}…</p></Card>}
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
              <h2 className="js-browse-results-count" aria-live="polite">
                {results.length} {view === 'all' ? (results.length === 1 ? 'open vacancy' : 'open vacancies')
                  : `${view} ${results.length === 1 ? 'job' : 'jobs'}`}
              </h2>
              {results.map(({ vacancy: job, skillNames, score, matchStatus, summaryOnly, application, vacancyStatus }) => {
                const destination = application || !summaryOnly || job.open ? `/jobseeker/jobs/${job.id}` : null
                const listingStatus = vacancyStatus ?? application?.vacancyStatus ?? job.vacancyStatus
                return (
                <Card key={job.id} className={`js-job-card js-browse-result${destination ? ' js-hover-surface' : ''}`}>
                  <div className="js-browse-result-heading">
                    <div className="js-browse-result-name">
                      {listingStatus === 'UNDER_REVIEW' && <span className="js-vacancy-review-badge">Your report is under review</span>}
                      {job.aiAssistLowMatch && <span className="js-vacancy-ai-badge">AI-assisted review</span>}
                      <h3>{destination ? (
                        <Link className="js-job-card__link" to={destination} state={{ browseView: view }}>{job.title}</Link>
                      ) : job.title}</h3>
                      <div className="js-browse-result-context">
                        {job.company && <JobFact icon="company">{job.company}</JobFact>}
                        {job.location && <JobFact icon="location">{job.location}</JobFact>}
                      </div>
                    </div>
                    {!summaryOnly && <VacancyMatch score={score} status={matchStatus} />}
                  </div>
                  {(!summaryOnly || job.employmentType) && <div className="js-browse-result-facts">
                    {!summaryOnly && <JobFact icon="salary"><strong>{vacancySalary(job)}</strong></JobFact>}
                    {job.employmentType && <JobFact icon="employment">{job.employmentType}</JobFact>}
                  </div>}
                  {skillNames.length > 0 && <ul className="js-browse-result-skills" aria-label="Required skills">
                    {skillNames.map(skill => <li key={skill}>{skill}</li>)}
                  </ul>}
                  <div className="js-job-card__footer">
                    <div className="js-browse-result-meta">
                      <div className="js-browse-result-context">
                        {application ? <JobFact icon="calendar">Applied {appliedDate.format(new Date(application.appliedAt))}</JobFact> : (
                          <>
                            <JobFact icon="experience">{experienceLabels[job.experienceType] || experienceLabels.UNSPECIFIED}</JobFact>
                            {!summaryOnly && job.closingDate && <JobFact icon="calendar">Closes {vacancyClosingDate(job.closingDate)}</JobFact>}
                          </>
                        )}
                      </div>
                      {listingStatus === 'INACTIVE' ? <span className="js-vacancy-moderation-notice">Vacancy deactivated</span>
                        : summaryOnly && !job.open && !application && <p className="js-small">Vacancy unavailable</p>}
                    </div>
                    {listingStatus !== 'INACTIVE' && <SaveJobButton job={job} saved={saved.has(job.id)}
                      disabled={savedStatus !== 'ready' || Boolean(pending[job.id]) || (summaryOnly && !job.open && !saved.has(job.id))}
                      onClick={() => toggleSaved(job)} />}
                  </div>
                </Card>
                )
              })}
              {results.length === 0 && (
                <Card className="js-browse-empty" title={hasFilters ? 'No jobs match your filters' : view === 'all' ? 'No open vacancies' : `No ${view} jobs yet`}>
                  {hasFilters && <p>Try a different keyword or clear your filters to see more listings.</p>}
                  {hasFilters && <Button variant="tint" onClick={resetSearch}>Reset search</Button>}
                  {!hasFilters && view === 'saved' && <p>Select a vacancy’s bookmark to save it here.</p>}
                  {!hasFilters && view === 'applied' && <p>Jobs you apply to will appear here.</p>}
                  {!hasFilters && view === 'all' && <p>New openings will appear here when they become available.</p>}
                </Card>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
