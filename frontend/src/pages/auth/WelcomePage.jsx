import { Link, Navigate } from 'react-router-dom'
import AuthHeader from '../../components/auth/AuthHeader'
import Footer from '../../components/common/Footer'
import useSessionCheck from '../../hooks/useSessionCheck'
import { dashboardFor } from '../../services/auth'
import '../../styles/auth.css'

const features = [
  ['job', 'Find a job match', 'See how your experience fits a vacancy.'],
  ['map', 'Build a learning plan', 'Work through resources for the skills you need.'],
  ['user', 'Hire entry-level talent', 'Publish a vacancy and review applicants.'],
]

export default function WelcomePage() {
  const session = useSessionCheck()
  if (!session) return <p role="status">Checking your session…</p>
  const dashboard = dashboardFor(session.user?.role)
  if (dashboard) return <Navigate to={dashboard} replace />

  return (
    <div className="auth-shell auth-welcome">
      <AuthHeader welcome />
      <main className="auth-welcome-main" id="auth-content" tabIndex={-1}>
        <section className="auth-welcome-hero" aria-labelledby="welcome-title">
          <div className="auth-welcome-intro">
            <p className="auth-welcome-label">Career platform for Malaysian IT graduates</p>
            <h1 id="welcome-title">Find an IT job that fits you</h1>
            <p className="auth-welcome-description">Compare your profile with entry-level roles, see where you match, and get a learning plan for the skills you still need.</p>
            <div className="auth-welcome-actions">
              <Link className="auth-button" to="/register">Create an account</Link>
              <Link className="auth-button auth-welcome-secondary" to="/login">Sign in</Link>
            </div>
          </div>
          <article className="auth-welcome-match">
            <p className="auth-welcome-label">Example job match</p>
            <h2>Junior Software Developer</h2>
            <p className="auth-welcome-description">Straits Digital · Melaka · Full-time</p>
            <strong>82% compatibility</strong>
            <meter min="0" max="100" value="82" aria-label="Example job compatibility">82%</meter>
            <p>Matched: Java, SQL and Git</p>
            <p>To develop: Docker and unit testing</p>
          </article>
        </section>
        <section className="auth-welcome-features" aria-label="What you can do">
          {features.map(([icon, title, description]) => (
            <article key={icon}>
              <span className="auth-welcome-icon"><img src={`${import.meta.env.BASE_URL}admin-icons/${icon}.svg`} alt="" /></span>
              <h2>{title}</h2>
              <p className="auth-welcome-description">{description}</p>
            </article>
          ))}
        </section>
      </main>
      <Footer />
    </div>
  )
}
