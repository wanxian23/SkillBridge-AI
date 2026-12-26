import { Link } from 'react-router-dom'
import logo from '../../assets/images/skillbridge-ai-icon.png'

export default function AuthHeader() {
  return (
    <>
      <a className="auth-skip" href="#auth-content">Skip to content</a>
      <header className="auth-header">
        <nav className="auth-nav" aria-label="Account navigation">
          <Link className="auth-brand" to="/">
            <img src={logo} alt="" />
            <span>SkillBridge AI</span>
          </Link>
          <div className="auth-nav-links">
            <Link to="/login">Sign in</Link>
            <Link className="auth-nav-signup" to="/register">Sign up</Link>
          </div>
        </nav>
      </header>
    </>
  )
}
