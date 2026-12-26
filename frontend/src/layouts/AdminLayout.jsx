import { Link, NavLink, Outlet } from 'react-router-dom'
import Icon from '../components/admin/Icon'
import '../styles/admin.css'
import Footer from '../components/common/Footer'
import SignOutButton from '../components/auth/SignOutButton'
import AdminProfileProvider from '../context/AdminProfileProvider'
import { useAdminProfile } from '../hooks/useAdminProfile'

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

function AdminShell() {
  const { profile } = useAdminProfile()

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
          <p className="adm-demo-label">CURRENT LOGIN</p>
          <p className="adm-demo-user">{profile?.fullName ?? 'Administrator'}</p>
          <SignOutButton className="adm-signout" messageClassName="auth-message--admin" allowGoogleLink={false} />
        </div>
      </aside>

      <main className="adm-main">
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
