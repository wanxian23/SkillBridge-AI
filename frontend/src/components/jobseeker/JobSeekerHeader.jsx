import { Link } from 'react-router-dom'
import NotificationBell from '../common/NotificationBell'
import ThemeToggle from '../common/ThemeToggle'

const initialsFor = (name = '') => name
  .trim()
  .split(/\s+/)
  .slice(0, 2)
  .map(part => part[0]?.toUpperCase())
  .join('') || 'JS'

const JobSeekerHeader = ({ fullName, profilePhoto }) => {
  const name = fullName || 'Job Seeker'
  return (
    <header className="jobseeker-header">
      <div className="jobseeker-header__workspace">
        <span className="jobseeker-header__status" aria-hidden="true" />
        <span>Job seeker workspace</span>
      </div>
      <div className="jobseeker-header__account">
        <NotificationBell inboxPath="/jobseeker/notifications" />
        <ThemeToggle />
        <Link className="workspace-profile-link" to="/jobseeker/profile" aria-label={`Open profile for ${name}`}>
          <span className="jobseeker-header__identity">
            <span className="jobseeker-header__name">{name}</span>
            <span className="jobseeker-header__role">Personal account</span>
          </span>
          <span className="jobseeker-header__avatar" aria-hidden="true">
            {profilePhoto ? <img src={profilePhoto} alt="" /> : initialsFor(fullName)}
          </span>
        </Link>
      </div>
    </header>
  )
}

export default JobSeekerHeader
