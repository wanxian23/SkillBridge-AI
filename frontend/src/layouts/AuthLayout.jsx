import AuthHeader from '../components/auth/AuthHeader'
import Footer from '../components/common/Footer'
import '../styles/auth.css'

export default function AuthLayout({ title, description, children }) {
  return (
    <div className="auth-shell">
      <AuthHeader />
      <main className="auth-main" id="auth-content" tabIndex={-1}>
        <aside className="auth-intro" aria-label="About SkillBridge AI">
          <div>
            <div className="auth-badges"><span>Job Seekers</span><span>HR / Recruiters</span></div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <p className="auth-intro-footer">Job Seeker &amp; HR / Recruiter access<br />Designed for entry-level IT careers in Malaysia</p>
        </aside>
        <section className="auth-panel" aria-labelledby="auth-title">{children}</section>
      </main>
      <Footer />
    </div>
  )
}
