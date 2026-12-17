import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import VacancyAdvice from '../../components/jobseeker/VacancyAdvice'
import SkillComparisonRows from '../../components/jobseeker/SkillComparisonRows'
import { getJobSeekerVacancy, saveSkillGapAnalysis } from '../../services/jobSeekerVacancies'
import { readJobseekerData } from '../../utils/jobseekerStorage'
import { vacancyNextSteps, vacancyRecommendation, vacancySkillGaps } from '../../utils/jobSeekerNextSteps'

export default function VacancyNextStepPage({ mode }) {
  const { jobId } = useParams()
  return <VacancyNextStep key={`${mode}:${jobId}`} jobId={jobId} mode={mode} />
}

function VacancyNextStep({ jobId, mode }) {
  const [result, setResult] = useState({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    const load = mode === 'skill-gaps'
      ? saveSkillGapAnalysis(jobId, controller.signal).then(analysis => analysis.detail)
      : getJobSeekerVacancy(jobId, controller.signal)
    load.then((details) => {
      if (!controller.signal.aborted) setResult({ status: 'ready', details })
    }, (error) => {
      if (!controller.signal.aborted) {
        setResult({ status: error.response?.status === 404 ? 'missing' : 'error' })
      }
    })
    return () => controller.abort()
  }, [jobId, mode])

  const back = `/jobseeker/jobs/${jobId}`
  if (result.status !== 'ready') {
    return (
      <div className="js-page">
        {result.status === 'loading'
          ? <p role="status">Loading vacancy…</p>
          : <p role="alert">{result.status === 'missing' ? 'This vacancy is unavailable.' : 'Could not load the vacancy.'}</p>}
        <Button to={result.status === 'missing' ? '/jobseeker/jobs' : back} variant="tint">
          {result.status === 'missing' ? 'Back to browse jobs' : 'Back to job'}
        </Button>
      </div>
    )
  }

  const { vacancy, match } = result.details
  if (mode === 'apply') return <ApplicationPreparation vacancy={vacancy} back={back} />
  return <VacancySkillGaps vacancy={vacancy} match={match} back={back} />
}

function VacancySkillGaps({ vacancy, match, back }) {
  const gaps = vacancySkillGaps(match)
  const met = match.skills.length - gaps.length

  return (
    <div className="js-page">
      <PageHeading title="Skill gap analysis" subtitle={`${vacancy.title} · ${vacancy.company}`} />
      <Card title="How your skills compare">
        <p>{match.skills.length
          ? `${met} of ${match.skills.length} skills meet the required level.`
          : 'This vacancy lists no skill requirements.'}</p>
        {match.skills.length > 0 && gaps.length === 0 && <p>Your profile meets every listed skill requirement.</p>}
        <SkillComparisonRows skills={gaps} />
      </Card>
      <Card title="What to work on first" className="js-vacancy-next-step">
        <p>{vacancyRecommendation(match, vacancyNextSteps(match))}</p>
        {gaps.length > 0 && <VacancyAdvice jobId={vacancy.id} actionLabel="Analyse gaps with AI" heading="AI skill gap advice" />}
      </Card>
      <div className="js-actions">
        {gaps.length > 0 && <Button to={`${back}/roadmap`}>Generate learning roadmap</Button>}
        <Button to={back} variant="tint">Back to job</Button>
        <Button to="/jobseeker/skill-gaps" variant="tint">Saved analyses</Button>
        <Button to="/jobseeker/jobs" variant="tint">Change vacancy</Button>
      </div>
    </div>
  )
}

function ApplicationPreparation({ vacancy, back }) {
  const [resumeId, setResumeId] = useState('')
  const resumes = readJobseekerData('resumes', []).filter((resume) => resume.status !== 'Need Details')
  const selected = resumes.find((resume) => resume.id === resumeId)

  return (
    <div className="js-page">
      <PageHeading title="Prepare your application" subtitle={`${vacancy.title} · ${vacancy.company} · ${vacancy.location}`} />
      <Card title="Review your resume">
        <p>Employer submission is currently unavailable. You can prepare and preview your resume here.</p>
        {resumes.length > 0 ? (
          <label>
            Choose a saved resume
            <select value={resumeId} onChange={(event) => setResumeId(event.target.value)}>
              <option value="">Select a resume</option>
              {resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.title}</option>)}
            </select>
          </label>
        ) : <p>Create a resume in Resume Studio to get started.</p>}
        <div className="js-actions">
          {selected && <Button to={`/jobseeker/resume-studio/${selected.id}/preview`}>Preview resume</Button>}
          <Button to="/jobseeker/resume-studio" variant="tint">Resume Studio</Button>
          <Button to={back} variant="tint">Back to job</Button>
        </div>
      </Card>
    </div>
  )
}
