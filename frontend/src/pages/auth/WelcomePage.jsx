import { Link, Navigate } from 'react-router-dom'
import AuthHeader from '../../components/auth/AuthHeader'
import Footer from '../../components/common/Footer'
import useSessionCheck from '../../hooks/useSessionCheck'
import { dashboardFor } from '../../services/auth'
import heroPhoto from '../../assets/images/welcome-career.jpg'
import '../../styles/auth.css'
import '../../styles/welcome.css'

const features = [
  ['job', 'Find matching roles', 'See how your skills, education, and experience line up with a vacancy.'],
  ['map', 'Build the skills you need', 'Turn skill gaps into a learning roadmap with recommended resources.'],
  ['user', 'Prepare your application', 'Create a resume, apply for a role, and track your application in one place.'],
]

export default function WelcomePage() {
  const session = useSessionCheck()
  if (!session) return <p role="status">Checking your session…</p>
  const dashboard = dashboardFor(session.user?.role)
  if (dashboard) return <Navigate to={dashboard} replace />

  return (
    <div className="auth-shell auth-welcome">
      <AuthHeader />
      <main className="auth-welcome-main" id="auth-content" tabIndex={-1}>
        <section className="auth-welcome-hero" aria-labelledby="welcome-title">
          <div className="auth-welcome-intro">
            <p className="auth-welcome-label">For Malaysian IT graduates</p>
            <h1 id="welcome-title">Find your first role <span>in tech.</span></h1>
            <p className="auth-welcome-description">See which entry-level jobs fit your profile, build the skills you’re missing, and apply when you’re ready.</p>
            <div className="auth-welcome-actions">
              <Link className="auth-welcome-primary" to="/register?role=jobseeker">Get started <span aria-hidden="true">→</span></Link>
              <a className="auth-welcome-secondary" href="#welcome-features">Explore features</a>
            </div>
          </div>
          <div className="auth-welcome-visual">
            <img className="auth-welcome-photo" src={heroPhoto} alt="" fetchPriority="high" />
            <article className="auth-welcome-match">
              <div className="auth-welcome-match-copy">
                <p>Example job match</p>
                <h2>Junior Software Developer</h2>
              </div>
              <strong>82% match</strong>
              <meter min="0" max="100" value="82" aria-label="Example job compatibility">82%</meter>
            </article>
          </div>
        </section>
        <section className="auth-welcome-features" id="welcome-features" aria-labelledby="welcome-features-title">
          <h2 id="welcome-features-title">From job search to application</h2>
          <div className="auth-welcome-feature-grid">
            {features.map(([icon, title, description]) => (
              <article key={icon}>
                <span className="auth-welcome-icon" aria-hidden="true"
                  style={{ '--welcome-icon': `url("${import.meta.env.BASE_URL}admin-icons/${icon}.svg")` }} />
                <div>
                  <h3>{title}</h3>
                  <p className="auth-welcome-description">{description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="auth-welcome-recruiters" aria-labelledby="welcome-recruiter-title">
          <div>
            <h2 id="welcome-recruiter-title">Hiring entry-level IT talent?</h2>
            <p>Post vacancies, review applications, and see how candidates match your requirements.</p>
          </div>
          <Link className="auth-welcome-primary" to="/register?role=recruiter">Register as a recruiter <span aria-hidden="true">→</span></Link>
        </section>
      </main>
      <Footer />
    </div>
  )
}
