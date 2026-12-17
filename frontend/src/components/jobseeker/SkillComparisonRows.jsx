const labels = { MET: 'Meets requirement', BELOW_REQUIRED: 'Below required level', UNKNOWN: 'Evidence needed' }
const levels = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' }

export default function SkillComparisonRows({ skills }) {
  if (!skills.length) return null
  return (
    <ul className="js-vacancy-skill-list js-vacancy-skill-comparison">
      {skills.map(skill => (
        <li key={skill.skillId}>
          <div className="js-vacancy-skill-name">
            <strong>{skill.name}</strong>
            <span>{skill.mandatory ? 'Mandatory' : 'Optional'}</span>
          </div>
          <dl className="js-vacancy-skill-levels">
            <div><dt>Required level</dt><dd>{levels[skill.requiredProficiency] ?? skill.requiredProficiency}</dd></div>
            <div><dt>Your level</dt><dd>{levels[skill.currentProficiency] ?? skill.currentProficiency ?? 'Not recorded'}</dd></div>
          </dl>
          <span className={`js-vacancy-skill-status is-${skill.status.toLowerCase()}`}>{labels[skill.status]}</span>
        </li>
      ))}
    </ul>
  )
}
