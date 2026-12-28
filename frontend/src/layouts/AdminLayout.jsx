import { Link, NavLink, Outlet } from 'react-router-dom'
import Icon from '../components/admin/Icon'
import '../styles/admin.css'
import Footer from '../components/common/Footer'
import SignOutButton from '../components/auth/SignOutButton'
import AdminProfileProvider from '../context/AdminProfileProvider'
import { useAdminProfile } from '../hooks/useAdminProfile'
import NotificationBell from '../components/common/NotificationBell'
import ThemeToggle from '../components/common/ThemeToggle'

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Admin overview', icon: 'home' },
  { to: '/admin/users', label: 'User accounts', icon: 'user' },
  { to: '/admin/companies', label: 'Company verification', icon: 'user' },
  { to: '/admin/company-profile-changes', label: 'Profile change requests', icon: 'user' },
  { to: '/admin/vacancies', label: 'Vacancy moderation', icon: 'job' },
  { to: '/admin/learning', label: 'Learning catalogue', icon: 'map' },
  { to: '/admin/skills', label: 'Skills', icon: 'map' },
  { to: '/admin/profile', label: 'My profile', icon: 'user' },
]

function getInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2)
    .map(part => part[0]?.toUpperCase()).join('') || 'AD'
}

function AdminShell() {
  const { profile } = useAdminProfile()
  const adminName = profile?.fullName || 'Administrator'

  return (
    <div className="admin-shell">
      <aside className="adm-sidebar">
        <Link className="adm-logo" to="/admin/dashboard">
          <img src="/admin-icons/logo-mark.svg" alt="" width="36" height="36" />
          <span>SkillBridge AI</span>
        </Link>

        <p className="adm-workspace-label">ADMINISTRATOR</p>

        <nav className="adm-nav" aria-label="Administrator">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? 'adm-nav-link is-active' : 'adm-nav-link')}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="adm-sidebar-footer">
          <div className="adm-sidebar-account">
            <span className="adm-sidebar-account__avatar" aria-hidden="true">{getInitials(adminName)}</span>
            <div className="adm-sidebar-account__details">
              <p className="adm-demo-label">CURRENT LOGIN</p>
              {profile?.email && <p className="adm-demo-email">{profile.email}</p>}
            </div>
          </div>
          <SignOutButton className="adm-signout" messageClassName="auth-message--admin" allowGoogleLink={false} />
        </div>
      </aside>

      <main className="adm-main">
        <header className="adm-shell-header">
          <div className="adm-shell-header__workspace">
            <span className="adm-shell-header__status" aria-hidden="true" />
            <span>Administrator workspace</span>
          </div>
          <div className="adm-shell-header__account">
            <NotificationBell />
            <ThemeToggle />
            <div className="adm-shell-header__identity">
              <span>{adminName}</span>
              <small>Administrator</small>
            </div>
            <div className="adm-shell-header__avatar" aria-hidden="true">
              {getInitials(adminName)}
            </div>
          </div>
        </header>
        <Outlet />
        <Footer />
      </main>
    </div>
  )
}

export default function AdminLayout() {
  return (
    <AdminProfileProvider>
      <AdminShell />
    </AdminProfileProvider>
  )
}
