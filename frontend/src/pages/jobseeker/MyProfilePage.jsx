import { useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import JobFact from '../../components/jobseeker/JobFact'
import editIcon from '../../assets/icons/pencil-square.svg'
import useApiLoad from '../../hooks/useApiLoad'
import { authError } from '../../services/auth'
import { getJobSeekerProfile, jobSeekerPhotoUrl } from '../../services/jobSeekerProfile'
import '../../styles/jobseeker/ProfileOverview.css'

function formatDate(value) {
  if (!value || value.length === 4) return value
  const date = new Date(value.length === 7 ? `${value}-01` : value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-MY', {
    timeZone: 'UTC', year: 'numeric', month: 'short',
    ...(value.length === 10 && { day: 'numeric' }),
  })
}

function formatDateRange({ startDate, endDate, current }) {
  return [formatDate(startDate), current ? 'Present' : formatDate(endDate)].filter(Boolean).join(' – ')
}

function profileLink(value, label) {
  if (!/^https?:\/\//i.test(value || '')) return value
  return <a href={value} target="_blank" rel="noopener noreferrer">{label}</a>
}

function formatPostalAddress(value) {
  if (!value?.endsWith('\nCountry: Malaysia')) return value
  const sections = value.split(/(?:^|\n)(Unit or house number|Street and building|City or town|Postcode|State|Country): /)
  if (sections[0]) return value
  const parts = {}
  for (let index = 1; index < sections.length; index += 2) {
    parts[sections[index]] = sections[index + 1].trim()
  }
  return [
    [parts['Unit or house number'], parts['Street and building']].filter(Boolean).join(', '),
    [parts.Postcode, parts['City or town']].filter(Boolean).join(' '),
    [parts.State, parts.Country].filter(Boolean).join(', '),
  ].filter(Boolean).join('\n')
}

function ProfileDetails({ fields, grid = false }) {
  return (
    <dl className={`js-profile-fields${grid ? ' js-profile-fields--grid' : ''}`}>
      {fields.map(([label, value, fullWidth]) => (
        <div key={label} className={fullWidth ? 'js-profile-field--full' : undefined}>
          <dt>{label}</dt>
          <dd>{value || <span className="js-profile-missing">Not provided</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

function ProfileRecord({ title, subtitle, dates, fields, notes }) {
  return (
    <article className="js-profile-detail">
      <header className="js-profile-record-heading">
        <div>
          <h3>{title}</h3>
          {subtitle && <p className="js-profile-detail-subtitle">{subtitle}</p>}
        </div>
        {dates && <JobFact icon="calendar">{dates}</JobFact>}
      </header>
      <ProfileDetails fields={fields.filter(([, value]) => value)} />
      {notes?.[1] && <div className="js-profile-record-note"><ProfileDetails fields={[notes]} /></div>}
    </article>
  )
}

// Display saved information here; the separate edit page owns the form state.
export default function MyProfilePage() {
  const result = useApiLoad(getJobSeekerProfile)
  const photoDialog = useRef(null)
  const { state } = useLocation()

  if (result.status === 'loading') {
    return <p className="js-page" role="status">Loading your profile…</p>
  }
  if (result.status === 'error') {
    return <p className="js-page" role="alert">{authError(result.error)}</p>
  }
  const profile = result.data
  const additional = profile.additionalProfile ?? {}
  const photoUrl = jobSeekerPhotoUrl(additional.profilePhotoPath)
  const preferences = [
    ['Preferred work location', additional.preferredLocation],
    ['Preferred work mode', additional.preferredWorkMode],
    ['Preferred employment type', additional.preferredEmploymentType],
    ['Notice period', additional.noticePeriodDays != null && additional.noticePeriodDays !== ''
      ? `${additional.noticePeriodDays} days` : ''],
  ].filter(([, value]) => value)
  const links = [
    ['LinkedIn', profileLink(additional.linkedInUrl, 'Open LinkedIn profile')],
    ['Portfolio', profileLink(additional.portfolioUrl, 'Open portfolio')],
    ['Profile photo', !photoUrl && profileLink(additional.profilePhotoPath, 'Open photo')],
  ].filter(([, value]) => value)
  const selectedSkills = profile.selectedSkills ?? []
  return (
    <div className="js-page js-profile-overview">
      <div className="js-profile-heading">
        <div className="js-profile-heading-identity">
          {photoUrl && (
            <button type="button" className="js-profile-avatar-button" aria-label="View profile photo"
              aria-haspopup="dialog" title="View profile photo" onClick={() => photoDialog.current.showModal()}>
              <img className="js-profile-avatar" src={photoUrl} alt="" />
            </button>
          )}
          <PageHeading
            title="My profile"
            subtitle="View the career details used to personalise your job matches."
          />
        </div>
        <Link
          className="js-button js-button--primary js-profile-edit-link"
          to="/jobseeker/profile/edit"
        >
          <span className="js-profile-edit-icon" aria-hidden="true" style={{ '--edit-icon': `url("${editIcon}")` }} />
          Edit profile
        </Link>
      </div>
      {photoUrl && (
        <dialog className="js-photo-viewer" ref={photoDialog} aria-labelledby="js-photo-viewer-title">
          <div className="js-photo-viewer-heading">
            <h2 id="js-photo-viewer-title">Profile photo</h2>
            <form method="dialog">
              <button type="submit" className="js-button js-button--tint">Close</button>
            </form>
          </div>
          <img src={photoUrl} alt={`Profile photo of ${profile.name}`} />
        </dialog>
      )}
      {state?.profileSaved && (
        <p className="js-feedback" role="status">
          Profile saved.
        </p>
      )}
      <div className="js-columns js-profile-columns">
        <div className="js-stack">
          <Card title="Personal information">
            <ProfileDetails grid fields={[
              ['Full name', profile.name],
              ['Current location', profile.location],
              ['Date of birth', formatDate(additional.dateOfBirth)],
              ['Nationality', additional.nationality],
              ['Postal address', formatPostalAddress(additional.mailingAddress), true],
            ].filter(([, value]) => value)} />
          </Card>
          <Card title="Career direction">
            <ProfileDetails fields={[['Career interest', profile.interest], ['Career summary', profile.summary]]} />
          </Card>
          {preferences.length > 0 && (
            <Card title="Job preferences">
              <ProfileDetails grid fields={preferences} />
            </Card>
          )}
          <Card title="Education" className="js-profile-records">
            {(additional.educationLevel || additional.graduationYear) && (
              <ProfileDetails grid fields={[
                ['Highest education level', additional.educationLevel],
                ['Graduation year', additional.graduationYear],
              ].filter(([, value]) => value)} />
            )}
            {profile.education.length === 0 && <p>No education entries yet.</p>}
            {profile.education.map(entry => (
              <ProfileRecord key={entry.id} title={entry.qualification || entry.institution}
                subtitle={entry.qualification && entry.institution} dates={formatDateRange(entry)}
                fields={[
                  ['Result', entry.result],
                  ['Field of study', entry.fieldOfStudy],
                  ['Qualification level', entry.qualificationLevel],
                  ['Location', entry.location],
                ]} notes={['Additional details', entry.additionalDetails]} />
            ))}
          </Card>
          <Card title="Work experience" className="js-profile-records">
            {profile.experience.length === 0 && <p>No work experience entries yet.</p>}
            {profile.experience.map(entry => (
              <ProfileRecord key={entry.id} title={entry.jobTitle} subtitle={entry.company}
                dates={formatDateRange(entry)} fields={[
                  ['Employment type', entry.employmentType],
                  ['Location', entry.location],
                ]} notes={['Responsibilities', entry.responsibilities]} />
            ))}
          </Card>
          <section id="skills" className="js-card">
            <h2>Skills &amp; evidence</h2>
            {selectedSkills.length > 0 && (
              <ul className="js-profile-skill-list" aria-label="Skills">
                {selectedSkills.map(skill => (
                  <li key={skill.skillId}>
                    <strong>{skill.skillName}</strong>
                    {skill.proficiencyLevel && <span>{skill.proficiencyLevel.toLowerCase().replaceAll('_', ' ')}</span>}
                  </li>
                ))}
              </ul>
            )}
            {(profile.skills || profile.evidence) && (
              <ProfileDetails fields={[
                ['Previously entered skills', profile.skills],
                ['Skill evidence', profile.evidence],
              ].filter(([, value]) => value)} />
            )}
            {!selectedSkills.length && !profile.skills && !profile.evidence && <p>No skills or evidence added yet.</p>}
          </section>
          {links.length > 0 && (
            <Card title="Profile links">
              <ProfileDetails fields={links} />
            </Card>
          )}
        </div>
        <div className="js-stack">
          <Card title="Profile status" className="js-profile-status">
            <ProfileDetails fields={[
              ['Current employment', profile.employment],
              ['Profile visibility', profile.visibility],
            ]} />
          </Card>
        </div>
      </div>
    </div>
  )
}
