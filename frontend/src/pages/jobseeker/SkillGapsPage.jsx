import { useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import SkillComparisonRows from '../../components/jobseeker/SkillComparisonRows'
import VacancyEmptyState from '../../components/jobseeker/VacancyEmptyState'
import SavedVacancyList from '../../components/jobseeker/SavedVacancyList'
import useApiLoad from '../../hooks/useApiLoad'
import { getSkillGapAnalysis, listSkillGapAnalyses } from '../../services/jobSeekerVacancies'
import { vacancyMatchTone } from '../../utils/jobSeekerVacancyDisplay'

const dateFormat = new Intl.DateTimeFormat('en-MY', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur',
})
const numberFormat = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const categoryNames = { SKILLS: 'Skills', EDUCATION: 'Education', EXPERIENCE: 'Work experience' }
const analysisStatuses = { COMPLETE: 'Complete', PROVISIONAL: 'Provisional', UNAVAILABLE: 'Score unavailable' }

export default function SkillGapsPage() {
  const { analysisId } = useParams()
  return <SavedSkillGaps key={analysisId ?? 'list'} analysisId={analysisId} />
}

function SavedSkillGaps({ analysisId }) {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(analysisId ? getSkillGapAnalysis : listSkillGapAnalyses, analysisId, attempt)
  if (result.status === 'ready' && analysisId) return <AnalysisDetails saved={result.data} />

  return (
    <div className="js-page">
      <PageHeading title={analysisId ? 'Saved skill gap analysis' : 'Your skill gap analyses'}
        subtitle={analysisId ? undefined : 'Review your latest skill gap analysis for each vacancy.'} />
      {result.status === 'loading' && <p role="status">Loading skill gap analyses…</p>}
      {result.status === 'error' && (
        <Card title="Could not load the analysis">
          <div className="js-actions">
            <Button onClick={() => setAttempt(attempt + 1)} variant="tint">Try again</Button>
            {analysisId && <Button to="/jobseeker/skill-gaps" variant="tint">Back to saved analyses</Button>}
          </div>
        </Card>
      )}
      {result.status === 'ready' && result.data.length === 0 && (
        <VacancyEmptyState title="No skill gap analyses yet">
          Open a vacancy and select <strong>Analyse skill gaps</strong> to compare its requirements with your profile.
        </VacancyEmptyState>
      )}
      {result.status === 'ready' && result.data.length > 0 && (
        <SavedVacancyList records={result.data} statuses={analysisStatuses} dateField="analysedAt" includeMatchSort>
          {analyses => (
          <div className="js-saved-list-panel">
          <div className="js-saved-list-head" aria-hidden="true">
            <span>Vacancy &amp; Company</span><span>Match Result</span><span>Analysed at</span><span>Action</span>
          </div>
          <ul className="js-saved-roadmaps" aria-label="Saved skill gap analyses">
            {analyses.map(analysis => (
              <li className="js-saved-roadmap" key={analysis.id}>
                <div className="js-saved-roadmap__job">
                  <div>
                    <h2>{analysis.title}</h2>
                  <p>{analysis.company}</p>
                  </div>
                </div>
                <div className="js-saved-roadmap__meta">
                  <AnalysisScore analysis={analysis} />
                  <span className="js-saved-roadmap__detail">{analysis.matchedSkills} of {analysis.totalSkills} skills met</span>
                </div>
                <time className="js-saved-roadmap__date" dateTime={analysis.analysedAt}>
                  {dateFormat.format(new Date(analysis.analysedAt))}
                </time>
                <Button to={`/jobseeker/skill-gaps/${analysis.id}`} variant="tint">View analysis</Button>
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

function AnalysisScore({ analysis }) {
  return (
    <span className="js-vacancy-match js-saved-analysis-score" data-match-tone={vacancyMatchTone(analysis.score)}>
      {analysis.score == null ? 'Score unavailable' : `${numberFormat.format(analysis.score)}% match`}
      {analysis.status === 'PROVISIONAL' && ' · Provisional'}
    </span>
  )
}

function AnalysisDetails({ saved }) {
  const { analysis, skills, categories } = saved
  return (
    <div className="js-page">
      <PageHeading title={analysis.title} subtitle={`${analysis.company} · Saved skill gap analysis`} />
      <Card title="Saved comparison">
        <div className="js-saved-comparison-summary">
          <div className="js-vacancy-match js-saved-comparison-match" data-match-tone={vacancyMatchTone(analysis.score)}>
            <span>Overall match</span>
            <strong>{analysis.score == null ? 'Unavailable' : `${numberFormat.format(analysis.score)}%`}</strong>
            {analysis.status === 'PROVISIONAL' && <small>Provisional</small>}
          </div>
          <dl className="js-saved-comparison-meta">
            <div>
              <dt>Analysed on</dt>
              <dd><time dateTime={analysis.analysedAt}>{dateFormat.format(new Date(analysis.analysedAt))}</time></dd>
            </div>
            {analysis.possibleUpperBound != null && <div>
              <dt>Possible match with confirmed evidence</dt>
              <dd>{numberFormat.format(analysis.possibleUpperBound)}%</dd>
            </div>}
          </dl>
        </div>
        <dl className="js-vacancy-facts js-saved-score-cards">
          {categories.map(category => (
            <div key={category.category}>
              <dt>{categoryNames[category.category]}</dt>
              <dd>{category.status === 'NOT_APPLICABLE' ? 'Not scored' : category.earnedPoints == null
                ? 'Evidence needed'
                : <><strong>{numberFormat.format(category.earnedPoints)}</strong><span>/ {category.weight} pts</span></>}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="Skill comparison">
        <p>{skills.length
          ? `${analysis.matchedSkills} of ${analysis.totalSkills} skills met at the time of analysis.`
          : 'No skill comparisons were recorded for this analysis.'}</p>
        <SkillComparisonRows skills={skills} />
      </Card>
      <div className="js-actions">
        {skills.some(skill => skill.status !== 'MET') && (
          <Button to={`/jobseeker/jobs/${analysis.vacancyId}/roadmap`}>Generate learning roadmap</Button>
        )}
        <Button to={`/jobseeker/jobs/${analysis.vacancyId}/skill-gaps`} variant="tint">Run current analysis</Button>
        <Button to="/jobseeker/skill-gaps" variant="tint">Back to saved analyses</Button>
      </div>
    </div>
  )
}
