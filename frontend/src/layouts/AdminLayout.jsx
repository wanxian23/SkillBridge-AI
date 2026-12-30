import { Link, NavLink, Outlet } from 'react-router-dom'
import Icon from '../components/admin/Icon'
import '../styles/admin.css'
import Footer from '../components/common/Footer'
import SidebarAccountActions from '../components/common/SidebarAccountActions'
import AdminProfileProvider from '../context/AdminProfileProvider'
import { useAdminProfile } from '../hooks/useAdminProfile'
import NotificationBell from '../components/common/NotificationBell'
import ThemeToggle from '../components/common/ThemeToggle'
import WorkspaceSidebar from '../components/common/WorkspaceSidebar'
import WorkspaceContent from '../components/common/WorkspaceContent'

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Admin Overview', icon: 'home' },
  { to: '/admin/users', label: 'User Accounts', icon: 'user' },
  { to: '/admin/companies', label: 'Company Verification', icon: 'user' },
  { to: '/admin/company-profile-changes', label: 'Profile Change Requests', icon: 'user' },
  { to: '/admin/vacancies', label: 'Vacancy Moderation', icon: 'job' },
  { to: '/admin/learning', label: 'Learning Catalogue', icon: 'map' },
  { to: '/admin/skills', label: 'Skills', icon: 'map' },
  { to: '/admin/reports', label: 'Reports', icon: 'article' },
  { to: '/admin/support', label: 'Support Management', icon: 'checklist' },
]

function getInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2)
    .map(part => part[0]?.toUpperCase()).join('') || 'AD'
}

function AdminShell() {
  const { profile } = useAdminProfile()
  const adminName = profile?.fullName || 'Administrator'

  return (
    <div className="admin-shell workspace-frame">
      <WorkspaceSidebar className="adm-sidebar" brand={
        <Link className="adm-logo" to="/admin/dashboard">
          <img src="/admin-icons/logo-mark.svg" alt="" width="36" height="36" />
          <span>SkillBridge AI</span>
        </Link>
      }>

        <p className="adm-workspace-label">ADMINISTRATOR</p>

        <nav className="adm-nav" aria-label="Administrator">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={item.label}
              aria-label={item.label}
              className={({ isActive }) => (isActive ? 'adm-nav-link is-active' : 'adm-nav-link')}
            >
              <Icon name={item.icon} />
              <span className="workspace-sidebar__label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="adm-sidebar-footer">
          <SidebarAccountActions messageClassName="auth-message--admin" allowGoogleLink={false} />
        </div>
      </WorkspaceSidebar>

      <main className="adm-main workspace-column">
        <header className="adm-shell-header">
          <div className="adm-shell-header__workspace">
            <span className="adm-shell-header__status" aria-hidden="true" />
            <span>Administrator workspace</span>
          </div>
          <div className="adm-shell-header__account">
            <NotificationBell inboxPath="/admin/notifications" />
            <ThemeToggle />
            <Link className="workspace-profile-link" to="/admin/profile" aria-label={`Open profile for ${adminName}`}>
              <span className="adm-shell-header__identity">
                <span>{adminName}</span>
                <small>Administrator</small>
              </span>
              <span className="adm-shell-header__avatar" aria-hidden="true">{getInitials(adminName)}</span>
            </Link>
          </div>
        </header>
        <WorkspaceContent>
          <Outlet />
          <div className="adm-page-footer"><Footer /></div>
        </WorkspaceContent>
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
