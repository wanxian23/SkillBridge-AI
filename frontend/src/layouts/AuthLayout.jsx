import AuthHeader from '../components/auth/AuthHeader'
import Footer from '../components/common/Footer'
import '../styles/auth.css'

export default function AuthLayout({ title, description, children }) {
  return (
    <div className="auth-shell">
      <AuthHeader />
      <main className="auth-main" id="auth-content" tabIndex={-1}>
        <section className="auth-panel" aria-labelledby="auth-title">{children}</section>
        <aside className="auth-intro" aria-label="About SkillBridge AI">
          <h2>{title}</h2>
          <p>{description}</p>
        </aside>
      </main>
      <Footer />
    </div>
  )
}
