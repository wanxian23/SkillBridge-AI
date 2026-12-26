import Card from './Card'

const salary = new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' })
const dates = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'UTC' })
const experienceLabels = { NONE: 'No experience required', PREFERRED: 'Experience preferred', REQUIRED: 'Experience required' }
const yesNo = value => value ? 'Yes' : 'No'

export default function VacancyListingDetails({ listing, vacancy }) {
  const min = Number(vacancy.salaryMin)
  const max = Number(vacancy.salaryMax)
  const pay = !min && !max ? 'Not disclosed'
    : min === max ? salary.format(min) : `${salary.format(min)} – ${salary.format(max)}`

  return (
    <div className="adm-vacancy-detail-sections">
      <Card title="Vacancy information" className="adm-vacancy-detail-card">
        <Fields summary entries={[
          ['Status', <span className="adm-vacancy-detail-status" data-status={listing.status}>
            {listing.status === 'Flagged' ? 'Flagged for review' : listing.status}
          </span>],
          ['Monthly salary', pay],
          ['Closing date', vacancy.closingDate && dates.format(new Date(vacancy.closingDate))],
        ]} />
        <Fields entries={[
          ['Employer', listing.employer],
          ['Location', vacancy.location],
          ['Job category', vacancy.category],
          ['Employment type', vacancy.employmentType],
          ['Career level', vacancy.careerLevel],
          ['Applications received', vacancy.applicationCount],
          ['Vacancy reference', listing.id],
        ]} />
        <ListingText title="Job description" text={vacancy.description} />
      </Card>
      <Card title="Education requirements" className="adm-vacancy-detail-card">
        <Fields entries={[
          ['Minimum qualification', vacancy.minimumQualificationLevel],
          ['Accepted fields of study', vacancy.acceptedFields],
          ['Equivalent qualifications accepted', yesNo(vacancy.acceptsEquivalentQualification)],
        ]} />
        {vacancy.qualificationRequirement && <ListingText title="Qualification details" text={vacancy.qualificationRequirement} />}
      </Card>
      <Card title="Experience requirements" className="adm-vacancy-detail-card">
        <Fields entries={[
          ['Experience policy', experienceLabels[vacancy.experienceType]],
          ['Minimum experience', vacancy.minimumExperienceMonths != null ? `${vacancy.minimumExperienceMonths} months` : null],
          ['Internship experience accepted', yesNo(vacancy.acceptsInternshipExperience)],
          ['Project evidence accepted', yesNo(vacancy.acceptsProjectEvidence)],
        ]} />
        {vacancy.experienceRequirement && <ListingText title="Experience details" text={vacancy.experienceRequirement} />}
      </Card>
      <Card title="Skills" className="adm-vacancy-detail-card">
        {vacancy.skills.length ? (
          <ul className="adm-vacancy-detail-skills">
            {vacancy.skills.map(skill => (
              <li key={skill.name}>
                <div>
                  <strong>{skill.name}</strong>
                  <span className="adm-vacancy-skill-proficiency">{skill.proficiency?.toLowerCase() || 'Proficiency not specified'}</span>
                </div>
                <span className="adm-vacancy-skill-level" data-mandatory={skill.mandatory}>
                  {skill.mandatory ? 'Mandatory' : 'Optional'}
                </span>
              </li>
            ))}
          </ul>
        ) : <p>No skills listed.</p>}
      </Card>
    </div>
  )
}

function Fields({ entries, summary = false }) {
  return (
    <dl className={summary ? 'adm-vacancy-detail-fields adm-vacancy-detail-facts' : 'adm-vacancy-detail-fields'}>
      {entries.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value || (value === 0 ? '0' : 'Not specified')}</dd></div>
      ))}
    </dl>
  )
}

function ListingText({ title, text }) {
  return <div className="adm-vacancy-detail-copy"><h3>{title}</h3><p>{text || 'Not specified'}</p></div>
}
