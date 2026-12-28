import NotificationBell from '../common/NotificationBell'
import ThemeToggle from '../common/ThemeToggle'

const initialsFor = (name = '') => name
  .trim()
  .split(/\s+/)
  .slice(0, 2)
  .map(part => part[0]?.toUpperCase())
  .join('') || 'JS'

const JobSeekerHeader = ({ fullName, profilePhoto }) => {
  return (
    <header className="jobseeker-header">
      <div className="jobseeker-header__workspace">
        <span className="jobseeker-header__status" aria-hidden="true" />
        <span>Job seeker workspace</span>
      </div>
      <div className="jobseeker-header__account">
        <NotificationBell />
        <ThemeToggle />
        <div className="jobseeker-header__identity">
          <span className="jobseeker-header__name">{fullName || 'Job Seeker'}</span>
          <span className="jobseeker-header__role">Personal account</span>
        </div>
        <div className="jobseeker-header__avatar" aria-label={fullName ? `${fullName} profile photo` : 'Profile photo'}>
          {profilePhoto
            ? <img src={profilePhoto} alt="" />
            : <span>{initialsFor(fullName)}</span>}
        </div>
      </div>
    </header>
  )
}

export default JobSeekerHeader
