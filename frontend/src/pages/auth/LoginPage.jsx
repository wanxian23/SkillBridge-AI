import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authError, authPost, dashboardFor } from '../../services/auth'
import AuthLayout from '../../layouts/AuthLayout'
import AuthField from '../../components/auth/AuthField'
import AuthMessage from '../../components/auth/AuthMessage'
import GoogleOption from '../../components/auth/GoogleOption'
import { validateAuth } from '../../utils/authValidation'

const workspaces = { J: 'Job Seeker', R: 'HR / Recruiter', A: 'Administrator' }

export default function LoginPage() {
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [outcome, setOutcome] = useState(null)
  const navigate = useNavigate()
  const dismiss = () => setOutcome(null)

  async function signIn(action, payload) {
    if (pending) return
    setPending(true)
    setNotice('')
    try {
      const user = await authPost(action, payload)
      if (user.verificationRequired) {
        navigate('/verify-email', {
          replace: true,
          state: {
            fromSignIn: true,
            showVerificationPrompt: true,
            verificationCodeRequested: user.verificationCodeRequested,
          },
        })
        return
      }
      const dashboard = dashboardFor(user.role)
      if (!dashboard) throw new Error('Unsupported role')
      setOutcome({ user, dashboard })
    } catch (error) {
      const message = authError(error)
      const inactive = error.response?.status === 403 && /inactive|suspended|banned/i.test(message)
      setOutcome({ message, inactive })
    } finally {
      setPending(false)
    }
  }

  function change(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
    setErrors({ ...errors, [name]: undefined })
    setNotice('')
  }

  function submit(event) {
    event.preventDefault()
    const nextErrors = validateAuth(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      setNotice('Please correct the highlighted fields.')
      event.currentTarget.elements.namedItem(Object.keys(nextErrors)[0]).focus()
      return
    }
    signIn('login', values)
  }

  return (
    <AuthLayout title="Welcome back to SkillBridge AI"
      description="Explore entry-level IT roles, understand your match and grow your skills. Recruiters can manage vacancies and review applicants.">
      <div className="auth-form-column">
        <h1 id="auth-title">Sign in</h1>
        <p className="auth-subtitle">Enter your email and password, or use Google below.</p>
        <form noValidate onSubmit={submit}>
          <AuthField label="Email address" name="email" type="email" autoComplete="username" required
            placeholder="you@example.com" value={values.email} onChange={change} error={errors.email} />
          <AuthField label="Password" name="password" type="password" autoComplete="current-password" required
            placeholder="Enter your password" value={values.password} onChange={change} error={errors.password} />
          <button className="auth-button" type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <GoogleOption onCredential={credential => signIn('google/login', { credential })} />
        <div className="auth-actions">
          <Link to="/forgot-password">Forgot password?</Link>
          <Link to="/register">Create account</Link>
        </div>
        <p className="auth-notice" role="status">{notice}</p>
      </div>
      {outcome?.user && (
        <AuthMessage label="Success" title="Signed in successfully"
          message={`Welcome back, ${outcome.user.fullName}.`}
          detail={`Your ${workspaces[outcome.user.role]} workspace is ready.`}
          action={{ label: 'Open workspace', run: () => navigate(outcome.dashboard, { replace: true }) }}
          secondary={{ label: 'Back to sign in', run: dismiss }} onDismiss={dismiss} />
      )}
      {outcome?.message && (
        <AuthMessage label={outcome.inactive ? 'Access restricted' : 'Sign-in failed'}
          title={outcome.inactive ? 'Account inactive' : 'Unable to sign in'}
          message={outcome.message}
          detail={outcome.inactive ? 'Contact the platform administrator to restore access.' : 'Check your sign-in details and try again.'}
          action={outcome.inactive
            ? { label: 'Return to welcome', run: () => navigate('/') }
            : { label: 'Try again', run: dismiss }}
          secondary={outcome.inactive
            ? { label: 'Back to sign in', run: dismiss }
            : { label: 'Back to welcome', run: () => navigate('/') }}
          onDismiss={dismiss} />
      )}
    </AuthLayout>
  )
}
