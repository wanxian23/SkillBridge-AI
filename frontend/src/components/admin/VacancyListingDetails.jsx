import Card from './Card'
import Icon from './Icon'

const salary = new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' })
const dates = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'UTC' })
const experienceLabels = { NONE: 'No experience required', PREFERRED: 'Experience preferred', REQUIRED: 'Experience required' }
const yesNo = value => value ? 'Yes' : 'No'

export function VacancyReviewSummary({ listing }) {
  return (
    <Card className="adm-vacancy-review-summary">
      <span className="adm-vacancy-review-symbol"><Icon name="job" size={24} /></span>
      <div className="adm-vacancy-review-name">
        <h2>{listing.title}</h2>
        <p>{listing.employer}</p>
      </div>
      <span className="adm-vacancy-status" data-status={listing.status}>
        {listing.status === 'Flagged' ? 'Flagged for review' : listing.status}
      </span>
    </Card>
  )
}

export default function VacancyListingDetails({ listing, vacancy }) {
  const min = Number(vacancy.salaryMin)
  const max = Number(vacancy.salaryMax)
  const pay = !min && !max ? 'Not disclosed'
    : min === max ? salary.format(min) : `${salary.format(min)} – ${salary.format(max)}`

  return (
    <div className="adm-vacancy-detail-sections">
      <Card title={<span className="adm-review-card-title"><Icon name="job" /> About the role</span>}
        className="adm-vacancy-detail-card adm-vacancy-information">
        <Fields highlighted entries={[
          ['Monthly salary', pay],
          ['Closing date', vacancy.closingDate && dates.format(new Date(vacancy.closingDate))],
        ]} />
        <Fields entries={[
          ['Location', vacancy.location],
          ['Employment type', vacancy.employmentType],
          ['Job category', vacancy.category],
          ['Career level', vacancy.careerLevel],
          ['Applications received', vacancy.applicationCount],
          ['Vacancy reference', listing.id],
        ]} />
        <ListingText title="Job description" text={vacancy.description} />
      </Card>
      <Card title={<span className="adm-review-card-title"><Icon name="education" /> Education requirements</span>}
        className="adm-vacancy-detail-card">
        <Fields entries={[
          ['Minimum qualification', vacancy.minimumQualificationLevel],
          ['Accepted fields of study', vacancy.acceptedFields],
          ['Equivalent qualifications accepted', yesNo(vacancy.acceptsEquivalentQualification)],
        ]} />
        {vacancy.qualificationRequirement && <ListingText title="Qualification details" text={vacancy.qualificationRequirement} />}
      </Card>
      <Card title={<span className="adm-review-card-title"><Icon name="user" /> Experience requirements</span>}
        className="adm-vacancy-detail-card">
        <Fields entries={[
          ['Experience policy', experienceLabels[vacancy.experienceType]],
          ['Minimum experience', vacancy.minimumExperienceMonths != null ? `${vacancy.minimumExperienceMonths} months` : null],
          ['Internship experience accepted', yesNo(vacancy.acceptsInternshipExperience)],
          ['Project evidence accepted', yesNo(vacancy.acceptsProjectEvidence)],
        ]} />
        {vacancy.experienceRequirement && <ListingText title="Experience details" text={vacancy.experienceRequirement} />}
      </Card>
      <Card title={<span className="adm-review-card-title"><Icon name="checklist" /> Skills</span>}
        className="adm-vacancy-detail-card">
        {vacancy.skills.length ? (
          <ul className="adm-vacancy-detail-skills">
            {vacancy.skills.map(skill => (
              <li key={skill.name} data-mandatory={skill.mandatory}>
                <div className="adm-vacancy-skill-description">
                  <strong>{skill.name}</strong>
                  <span className="adm-vacancy-skill-proficiency">
                    {skill.proficiency?.toLowerCase() || 'Proficiency not specified'}
                  </span>
                </div>
                <span className="adm-vacancy-skill-requirement">{skill.mandatory ? 'Mandatory' : 'Optional'}</span>
              </li>
            ))}
          </ul>
        ) : <p>No skills listed.</p>}
      </Card>
    </div>
  )
}

function Fields({ entries, highlighted = false }) {
  return (
    <dl className={highlighted ? 'adm-vacancy-detail-fields adm-vacancy-key-facts' : 'adm-vacancy-detail-fields'}>
      {entries.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value || (value === 0 ? '0' : 'Not specified')}</dd></div>
      ))}
    </dl>
  )
}

function ListingText({ title, text }) {
  return <div className="adm-vacancy-detail-copy"><h3>{title}</h3><p>{text || 'Not specified'}</p></div>
}
