import { Link, useLocation, useNavigate } from 'react-router-dom'
import '../../styles/jobseeker/JobSeekerLayout.css'
import homeIcon from '../../assets/icons/house-door.svg'
import briefcaseIcon from '../../assets/icons/briefcase.svg'
import barChartIcon from '../../assets/icons/bar-chart-line.svg'
import mapIcon from '../../assets/icons/map.svg'
import resumeIcon from '../../assets/icons/file-earmark-person.svg'
import applicationsIcon from '../../assets/icons/pencil-square.svg'
import personIcon from '../../assets/icons/person.svg'
import SignOutButton from '../auth/SignOutButton'

const JobSeekerSidebar = ({ fullName, email, profilePhoto }) => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const menuItems = [
    { label: 'Dashboard', icon: homeIcon, path: '/jobseeker/dashboard' },
    { label: 'Browse Job', icon: briefcaseIcon, path: '/jobseeker/jobs' },
    { label: 'Skill Gaps', icon: barChartIcon, path: '/jobseeker/skill-gaps' },
    {
      label: 'Learning Roadmap',
      icon: mapIcon,
      path: '/jobseeker/learning-roadmap',
    },
    {
      label: 'Resume Studio',
      icon: resumeIcon,
      path: '/jobseeker/resume-studio',
    },
    {
      label: 'Applications',
      icon: applicationsIcon,
      path: '/jobseeker/applications',
    },
    { label: 'Mock Interview', icon: personIcon, path: '/jobseeker/mock-interview' },
    { label: 'My Profile', icon: personIcon, path: '/jobseeker/profile' },
  ]

  return (
    <div className="jobseeker-sidebar">
      <Link className="jobseeker-logo" to="/jobseeker/dashboard">
        <img src="/admin-icons/logo-mark.svg" alt="SkillBridge AI Logo" />
        <span>SkillBridge AI</span>
      </Link>

      <h3>JOB SEEKER</h3>
      <ul>
        {menuItems.map(({ label: item, icon, path }) => (
          <li
            key={item}
            className={
              pathname === path || pathname.startsWith(`${path}/`)
                ? 'active'
                : ''
            }
            role="button"
            tabIndex={0}
            aria-pressed={pathname === path || pathname.startsWith(`${path}/`)}
            onClick={() => navigate(path)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                navigate(path)
              }
            }}
          >
            <span
              className="sidebar-menu-icon"
              style={{ '--sidebar-icon': `url("${icon}")` }}
              aria-hidden="true"
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <div className="logout-section">
        <div className="jobseeker-account-card">
          <span className="jobseeker-account-avatar" aria-hidden="true">
            {profilePhoto
              ? <img src={profilePhoto} alt="" />
              : fullName.trim().charAt(0).toUpperCase() || 'J'}
          </span>
          <div className="jobseeker-account-details">
            <span className="jobseeker-account-label">CURRENT LOGIN</span>
            {email && <span className="jobseeker-account-email">{email}</span>}
          </div>
        </div>
        <SignOutButton className="logout-button" messageClassName="auth-message--jobseeker" />
      </div>
    </div>
  )
}

export default JobSeekerSidebar
