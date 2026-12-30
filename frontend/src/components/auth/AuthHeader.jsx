import { Link } from 'react-router-dom'
import logo from '../../assets/images/skillbridge-ai-icon.png'
import darkLogo from '../../assets/images/skillbridge-ai-icon-reversed.svg'
import ThemeToggle from '../common/ThemeToggle'

export default function AuthHeader() {
  return (
    <>
      <a className="auth-skip" href="#auth-content">Skip to content</a>
      <header className="auth-header">
        <nav className="auth-nav" aria-label="Account navigation">
          <Link className="auth-brand" to="/">
            <img className="auth-brand-logo" src={logo} alt="" />
            <img className="auth-brand-logo-dark" src={darkLogo} alt="" />
            <span>SkillBridge AI</span>
          </Link>
          <div className="auth-nav-links">
            <Link to="/login">Sign in</Link>
            <Link className="auth-nav-signup" to="/register">Sign up</Link>
            <ThemeToggle />
          </div>
        </nav>
      </header>
    </>
  )
}
