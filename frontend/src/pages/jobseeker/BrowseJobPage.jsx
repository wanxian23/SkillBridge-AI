import { useEffect, useState } from 'react'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import { listJobSeekerVacancies } from '../../services/jobSeekerVacancies'
import { experienceLabels, vacancyClosingDate, vacancyMatchTone, vacancySalary } from '../../utils/jobSeekerVacancyDisplay'

const emptySearch = { keyword: '', location: '' }
const matchScore = new Intl.NumberFormat('en-MY', { style: 'percent', maximumFractionDigits: 2 })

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

  useEffect(() => {
    const controller = new AbortController()
    listJobSeekerVacancies(controller.signal).then((jobs) => {
      if (!controller.signal.aborted) setResult({ status: 'ready', jobs })
    }, () => {
      if (!controller.signal.aborted) setResult({ status: 'error', jobs: [] })
    })
    return () => controller.abort()
  }, [attempt])

  const { status, jobs } = result
  const categories = [...new Set(jobs.map(({ vacancy }) => vacancy.category))].sort()
  const types = [...new Set(jobs.map(({ vacancy }) => vacancy.employmentType))].sort()
  const results = jobs.filter(({ vacancy: job, skillNames }) => {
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

  return (
    <div className="js-page">
      <PageHeading title="Find your next opportunity"
        subtitle="Explore open vacancies and see how your saved profile compares." />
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
      <div className="js-columns">
        <div className="js-stack">
          {status === 'loading' && <p role="status">Loading vacancies…</p>}
          {status === 'error' && (
            <Card title="Could not load vacancies">
              <p role="alert">Please try again.</p>
              <Button variant="tint" onClick={() => {
                setResult({ status: 'loading', jobs: [] })
                setAttempt((value) => value + 1)
              }}>Try again</Button>
            </Card>
          )}
          {status === 'ready' && (
            <>
              <h3>{results.length} {results.length === 1 ? 'open vacancy' : 'open vacancies'}</h3>
              {results.map(({ vacancy: job, skillNames, score, matchStatus }) => (
                <Card key={job.id} className="js-job-card">
                  <div className="js-vacancy-card-header">
                    <div><h2>{job.title}</h2><p>{job.company} · {job.location}</p></div>
                    <VacancyMatch score={score} status={matchStatus} />
                  </div>
                  <strong>{vacancySalary(job)} · {job.employmentType}</strong>
                  {skillNames.length > 0 && <p>{skillNames.join(', ')}</p>}
                  <div className="js-between">
                    <p className="js-small">
                      {experienceLabels[job.experienceType] || experienceLabels.UNSPECIFIED}
                      {' · Closes '}{vacancyClosingDate(job.closingDate)}
                    </p>
                    <Button to={`/jobseeker/jobs/${job.id}`}>View job</Button>
                  </div>
                </Card>
              ))}
              {results.length === 0 && (
                <Card title={jobs.length ? 'No jobs match your filters' : 'No open vacancies'}>
                  {jobs.length > 0 && <Button variant="tint" onClick={resetSearch}>Reset search</Button>}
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
