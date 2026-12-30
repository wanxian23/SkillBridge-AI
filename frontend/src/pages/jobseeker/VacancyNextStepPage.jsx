import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import VacancyAdvice from '../../components/jobseeker/VacancyAdvice'
import SkillComparisonRows from '../../components/jobseeker/SkillComparisonRows'
import { saveSkillGapAnalysis } from '../../services/jobSeekerVacancies'
import { vacancyNextSteps, vacancyRecommendation, vacancySkillGaps } from '../../utils/jobSeekerNextSteps'
import '../../styles/jobseeker/SkillGaps.css'

export default function VacancyNextStepPage() {
  const { jobId } = useParams()
  return <VacancyNextStep key={jobId} jobId={jobId} />
}

function VacancyNextStep({ jobId }) {
  const [result, setResult] = useState({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    const load = saveSkillGapAnalysis(jobId, controller.signal).then(analysis => analysis.detail)
    load.then((details) => {
      if (!controller.signal.aborted) setResult({ status: 'ready', details })
    }, (error) => {
      if (!controller.signal.aborted) {
        setResult({ status: error.response?.status === 404 ? 'missing' : 'error' })
      }
    })
    return () => controller.abort()
  }, [jobId])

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
  return <VacancySkillGaps vacancy={vacancy} match={match} back={back} />
}

function VacancySkillGaps({ vacancy, match, back }) {
  const gaps = vacancySkillGaps(match)
  const met = match.skills.length - gaps.length

  return (
    <div className="js-page js-skill-gaps js-skill-gap-detail">
      <header className="js-gap-detail-heading">
        <PageHeading title="Skill gap analysis" subtitle={`${vacancy.title} · ${vacancy.company}`} />
      </header>
      <Card title="How your skills compare">
        {match.skills.length > 0 ? (
          <dl className="js-gap-current-summary">
            <div><dt>Skills meeting the required level</dt><dd>{met} of {match.skills.length}</dd></div>
            <div><dt>Skills needing attention</dt><dd>{gaps.length}</dd></div>
          </dl>
        ) : <p>This vacancy lists no skill requirements.</p>}
        {match.skills.length > 0 && gaps.length === 0 && <p>Your profile meets every listed skill requirement.</p>}
        <SkillComparisonRows skills={gaps} />
      </Card>
      <Card title="What to work on first" className="js-vacancy-next-step">
        <p>{vacancyRecommendation(match, vacancyNextSteps(match))}</p>
        {gaps.length > 0 && <VacancyAdvice jobId={vacancy.id} actionLabel="Analyse gaps with AI" heading="AI skill gap advice" />}
      </Card>
      <div className="js-actions js-gap-detail-actions">
        {gaps.length > 0 && <Button to={`${back}/roadmap`}>Generate learning roadmap</Button>}
        <Button to={back} variant="tint">Back to job</Button>
        <Button to="/jobseeker/skill-gaps" variant="tint">Saved analyses</Button>
        <Button to="/jobseeker/jobs" variant="tint">Change vacancy</Button>
      </div>
    </div>
  )
}
