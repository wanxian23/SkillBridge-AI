import '../styles/match-score-summary.css'
import { vacancyMatchTone } from '../utils/jobSeekerVacancyDisplay'

const points = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const labels = { SKILLS: 'Skills', EDUCATION: 'Education', EXPERIENCE: 'Work experience' }

export function DetailMatchScore({ score }) {
  return (
    <div className="match-detail-score" data-match-tone={vacancyMatchTone(score)}>
      <span>Documented match</span>
      <strong>{score == null ? 'Unavailable' : `${points.format(score)}%`}</strong>
    </div>
  )
}
function categorySummary(category, skills) {
  if (category.status === 'NOT_APPLICABLE') return 'Excluded from this score'
  if (category.name === 'SKILLS' && skills.length) {
    const met = skills.filter(skill => skill.status === 'MET').length
    const unknown = skills.filter(skill => skill.status === 'UNKNOWN').length
    return `${met} of ${skills.length} listed skills met${unknown ? `, ${unknown} need evidence` : ''}`
  }
  if (category.status === 'PROVISIONAL') return 'Evidence or criteria need confirmation'
  return category.earnedPoints >= category.weight ? 'Requirement met' : 'Requirement not met'
}

export function MatchScoreNote({ score, profileLabel }) {
  if (score == null) return null

  return (
    <div className="match-score-note">
      <p>Based on how {profileLabel} compares with the job’s skills, education, and experience requirements.</p>
      <p>100% means all available points were earned.</p>
    </div>
  )
}

export default function MatchScoreExplanation({ match, renderCategoryIcon }) {
  if (match.score == null) return <p>This vacancy has no requirements that can be scored.</p>

  const totals = match.categories.reduce((total, category) => ({
    earned: total.earned + Number(category.earnedPoints),
    available: total.available + category.weight,
  }), { earned: 0, available: 0 })

  return (
    <div className="match-score-explanation">
      <strong className="match-score-earned-total">
        <b className="match-score-earned">{points.format(totals.earned)}</b> of {points.format(totals.available)} points earned
      </strong>
      <dl className="match-score-breakdown" aria-label="Match points by category">
        {match.categories.map(category => (
          <div key={category.name}>
            <dt>
              {renderCategoryIcon?.(category.name)}
              {labels[category.name] ?? category.name}
            </dt>
            <dd>
              {category.status === 'NOT_APPLICABLE' ? 'Not scored' : (
                <><b className="match-score-earned">{points.format(category.earnedPoints)}</b> / {category.weight} pts</>
              )}
              <span>{categorySummary(category, match.skills)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
