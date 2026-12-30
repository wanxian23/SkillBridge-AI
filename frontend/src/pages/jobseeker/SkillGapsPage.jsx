import { useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import SkillComparisonRows from '../../components/jobseeker/SkillComparisonRows'
import VacancyEmptyState from '../../components/jobseeker/VacancyEmptyState'
import SavedVacancyList from '../../components/jobseeker/SavedVacancyList'
import SavedVacancyTable from '../../components/jobseeker/SavedVacancyTable'
import JobFact from '../../components/jobseeker/JobFact'
import useApiLoad from '../../hooks/useApiLoad'
import { getSkillGapAnalysis, listSkillGapAnalyses } from '../../services/jobSeekerVacancies'
import { vacancyMatchTone } from '../../utils/jobSeekerVacancyDisplay'
import '../../styles/jobseeker/SkillGaps.css'

const timeZone = 'Asia/Kuala_Lumpur'
const dateFormat = new Intl.DateTimeFormat('en-MY', {
  dateStyle: 'medium', timeStyle: 'short', timeZone,
})
const dateOnly = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone })
const timeOnly = new Intl.DateTimeFormat('en-MY', { timeStyle: 'short', timeZone })
const numberFormat = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const categoryNames = { SKILLS: 'Skills', EDUCATION: 'Education', EXPERIENCE: 'Work experience' }
const analysisStatuses = { COMPLETE: 'Complete', PROVISIONAL: 'Provisional', UNAVAILABLE: 'Score unavailable' }

export default function SkillGapsPage() {
  const { analysisId } = useParams()
  return <SavedSkillGaps key={analysisId ?? 'list'} analysisId={analysisId} />
}

function SavedSkillGaps({ analysisId }) {
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState('review')
  const result = useApiLoad(analysisId ? getSkillGapAnalysis : listSkillGapAnalyses, analysisId, attempt)
  const unavailable = Boolean(analysisId && result.error?.response?.status === 404)
  if (result.status === 'ready' && analysisId) return <AnalysisDetails saved={result.data} />
  const records = result.data ?? []
  const fullMatches = records.filter(analysis => analysis.score === 100)
  const needsReview = records.filter(analysis => analysis.score !== 100)
  const shownRecords = view === 'full' ? fullMatches : needsReview

  return (
    <div className="js-page js-skill-gaps">
      <PageHeading title={analysisId ? 'Saved skill gap analysis' : 'Your skill gap analyses'}
        subtitle={analysisId ? undefined : 'Review your latest skill gap analysis for each vacancy.'} />
      {result.status === 'loading' && <p role="status">Loading skill gap analyses…</p>}
      {result.status === 'error' && (
        <Card title={unavailable ? 'Analysis unavailable' : 'Could not load the analysis'}>
          {unavailable && <p>{result.error.response.data?.message || 'This saved analysis is no longer available.'}</p>}
          <div className="js-actions">
            {!unavailable && <Button onClick={() => setAttempt(attempt + 1)} variant="tint">Try again</Button>}
            {analysisId && <Button to="/jobseeker/skill-gaps" variant="tint">Back to saved analyses</Button>}
          </div>
        </Card>
      )}
      {result.status === 'ready' && result.data.length === 0 && (
        <VacancyEmptyState title="No skill gap analyses yet">
          Open a vacancy and select <strong>Analyse skill gaps</strong> to compare its requirements with your profile.
        </VacancyEmptyState>
      )}
      {result.status === 'ready' && records.length > 0 && (
        <div className="js-vacancy-views" role="group" aria-label="Skill gap match views">
          <button type="button" aria-pressed={view === 'review'} onClick={() => setView('review')}>
            Needs Review <span className="js-vacancy-views__count">{needsReview.length}</span>
          </button>
          <button type="button" aria-pressed={view === 'full'} onClick={() => setView('full')}>
            100% Match <span className="js-vacancy-views__count">{fullMatches.length}</span>
          </button>
        </div>
      )}
      {result.status === 'ready' && records.length > 0 && shownRecords.length === 0 && (
        <Card title={view === 'full' ? 'No 100% matches yet' : 'No analyses need review'}>
          <p>{view === 'full' ? 'Analyses with a 100% match will appear here.' : 'Your saved analyses are in the 100% Match tab.'}</p>
        </Card>
      )}
      {result.status === 'ready' && shownRecords.length > 0 && (
        <SavedVacancyList key={view} records={shownRecords} statuses={analysisStatuses} dateField="analysedAt" includeMatchSort>
          {analyses => (
            <SavedVacancyTable title="Saved Analyses" total={shownRecords.length}
              columns={['Vacancy & Company', 'Match Result', 'Analysed On']}
              rows={analyses.map(analysis => ({
                id: analysis.id,
                to: `/jobseeker/skill-gaps/${analysis.id}`,
                cells: [
                  <><strong>{analysis.title}</strong><p>{analysis.company}</p></>,
                  <><AnalysisScore analysis={analysis} /><p>{analysis.matchedSkills} of {analysis.totalSkills} skills met</p></>,
                  <time dateTime={analysis.analysedAt}>
                    {dateOnly.format(new Date(analysis.analysedAt))}
                    <small>{timeOnly.format(new Date(analysis.analysedAt))}</small>
                  </time>,
                ],
              }))} />
          )}
        </SavedVacancyList>
      )}
    </div>
  )
}

function AnalysisScore({ analysis }) {
  return (
    <span className="js-vacancy-match js-saved-analysis-score" data-match-tone={vacancyMatchTone(analysis.score)}>
      <span>{analysis.score == null ? 'Score unavailable' : `${numberFormat.format(analysis.score)}% match`}</span>
      {analysis.status === 'PROVISIONAL' && <small>Provisional</small>}
    </span>
  )
}

function AnalysisDetails({ saved }) {
  const { analysis, skills, categories } = saved
  return (
    <div className="js-page js-skill-gaps js-skill-gap-detail">
      <header className="js-gap-detail-heading">
        <div className="js-detail-identity">
          <JobFact icon="document" />
          <div>
            <h1>{analysis.title}</h1>
            {analysis.company && <span className="js-gap-detail-company">{analysis.company}</span>}
          </div>
        </div>
      </header>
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
            <div>
              <dt>Skills met</dt>
              <dd>{analysis.matchedSkills} of {analysis.totalSkills}</dd>
            </div>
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
      <div className="js-actions js-gap-detail-actions">
        {skills.some(skill => skill.status !== 'MET') && (
          <Button to={`/jobseeker/jobs/${analysis.vacancyId}/roadmap`}>Generate learning roadmap</Button>
        )}
        <Button to={`/jobseeker/jobs/${analysis.vacancyId}/skill-gaps`} variant="tint">Run current analysis</Button>
        <Button to="/jobseeker/skill-gaps" variant="tint">Back to saved analyses</Button>
      </div>
    </div>
  )
}
