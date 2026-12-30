import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authError, authPost, dashboardFor } from '../../services/auth'
import AuthLayout from '../../layouts/AuthLayout'
import AuthField from '../../components/auth/AuthField'
import AuthMessage from '../../components/auth/AuthMessage'
import GoogleOption from '../../components/auth/GoogleOption'
import { validateAuth } from '../../utils/authValidation'
import briefcase from '../../assets/icons/briefcase.svg'
import person from '../../assets/icons/person.svg'

const roles = {
  jobseeker: {
    code: 'J', label: 'Job Seeker', icon: briefcase, short: 'Find roles and build your skills.',
    title: 'Build your career with clarity.',
    description: 'Create your profile, prepare your resume, and compare your skills with entry-level IT opportunities in Malaysia.',
  },
  recruiter: {
    code: 'R', label: 'HR / Recruiter', icon: person, short: 'Post vacancies and review applicants.',
    title: 'Connect with emerging talent.',
    description: 'Manage entry-level IT vacancies and review applicant skills and qualifications.',
  },
}

function RegistrationMessage({ outcome, role, dismiss }) {
  const navigate = useNavigate()
  if (outcome.error) {
    return (
      <AuthMessage label="Registration failed" title="Account could not be created"
        message="Check the required registration information and try again."
        detail={outcome.error}
        action={{ label: 'Try again', run: dismiss }}
        secondary={{ label: 'Back to registration', run: () => navigate('/register') }}
        onDismiss={dismiss} />
    )
  }

  const destination = outcome.destination
  const continueToAccount = () => navigate(destination, { replace: true })
  return (
    <AuthMessage label="Success" title="Account created"
      message={`Your ${roles[role].label} account has been created.`}
      detail={destination === '/login' ? 'Sign in to open your workspace.' : 'Your workspace is ready.'}
      action={{ label: destination === '/login' ? 'Sign in' : 'Open workspace', run: continueToAccount }}
      secondary={{ label: 'Back to welcome', run: () => navigate('/', { replace: true }) }}
      onDismiss={continueToAccount} />
  )
}

function RegistrationForm({ role }) {
  const navigate = useNavigate()
  const [values, setValues] = useState({ fullName: '', email: '', phone: '', password: '' })
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [outcome, setOutcome] = useState(null)
  function change(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
    setErrors({ ...errors, [name]: undefined })
    setNotice('')
  }
  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const nextErrors = validateAuth(values, true)
    if (!/^[0-9]{10,11}$/.test(values.phone)) nextErrors.phone = 'Enter 10 or 11 digits.'
    if (new TextEncoder().encode(values.password).length > 72) nextErrors.password = 'Use at most 72 UTF-8 bytes.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      setNotice('Please correct the highlighted fields.')
      event.currentTarget.elements.namedItem(Object.keys(nextErrors)[0]).focus()
      return
    }
    setPending(true)
    try {
      await authPost('register', { ...values, role: roles[role].code })
      navigate('/verify-email', { replace: true, state: { verificationCodeRequested: true } })
    } catch (error) {
      setOutcome({ error: authError(error) })
    } finally {
      setPending(false)
    }
  }
  return (
    <>
      <p className="auth-step">Step 3 of 3 · {roles[role].label}</p>
      <h1 id="auth-title">Create your account</h1>
      <p className="auth-subtitle">Enter your details to sign up with email.</p>
      <form noValidate onSubmit={submit}>
        <AuthField label="Full name" name="fullName" autoComplete="name" required placeholder="Enter your full name"
          value={values.fullName} onChange={change} error={errors.fullName} />
        <AuthField label="Email address" name="email" type="email" autoComplete="email" required placeholder="you@example.com"
          value={values.email} onChange={change} error={errors.email} />
        <AuthField label="Phone number" name="phone" type="tel" autoComplete="tel" required placeholder="0123456789"
          value={values.phone} onChange={change} error={errors.phone} />
        <AuthField label="Password" name="password" type="password" autoComplete="new-password" required placeholder="Enter a password"
          hint="Use at least 8 characters." value={values.password} onChange={change} error={errors.password} />
        <button className="auth-button" type="submit" disabled={pending}>{pending ? 'Creating account…' : 'Create account'}</button>
      </form>
      <Link className="auth-back" to={`/register?role=${role}`}>Back to sign-up options</Link>
      <p className="auth-notice" role="status">{notice}</p>
      {outcome && <RegistrationMessage outcome={outcome} role={role} dismiss={() => setOutcome(null)} />}
    </>
  )
}

function GoogleRegistrationForm({ role }) {
  const selected = roles[role]
  const [credential, setCredential] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [outcome, setOutcome] = useState(null)
  const [errors, setErrors] = useState({})

  function clearError(event) {
    const { name } = event.target
    setErrors(previous => ({ ...previous, [name]: undefined }))
    setNotice('')
  }

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const profile = Object.fromEntries(new FormData(event.currentTarget))
    const nextErrors = {}
    if (!profile.fullName.trim()) nextErrors.fullName = 'Enter your full name.'
    if (!/^[0-9]{10,11}$/.test(profile.phone)) nextErrors.phone = 'Enter 10 or 11 digits.'
    if (!credential) nextErrors.credential = 'Choose a Google account to continue.'
    setErrors(nextErrors)
    const firstInvalidField = Object.keys(nextErrors)[0]
    if (firstInvalidField) {
      setNotice('Please correct the highlighted fields.')
      event.currentTarget.elements.namedItem(firstInvalidField)?.focus()
      return
    }
    setNotice('')
    setPending(true)
    try {
      const user = await authPost('google/register', { ...profile, credential, role: selected.code })
      setOutcome({ destination: dashboardFor(user.role) || '/login' })
    } catch (error) {
      setOutcome({ error: authError(error) })
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="auth-form-column">
      <p className="auth-step">Step 3 of 3 · {selected.label}</p>
      <h1 id="auth-title">Complete your account</h1>
      <p className="auth-subtitle">Enter your details and select your Google account.</p>
      <form noValidate onSubmit={submit}>
        <AuthField label="Full name" name="fullName" autoComplete="name" required maxLength={100}
          error={errors.fullName} onChange={clearError} />
        <AuthField label="Phone number" name="phone" type="tel" autoComplete="tel" required
          pattern="[0-9]{10,11}" placeholder="0123456789" hint="Enter 10 or 11 digits."
          error={errors.phone} onChange={clearError} />
        <GoogleOption signup showDivider={false} onCredential={value => {
          setCredential(value)
          setErrors(previous => ({ ...previous, credential: undefined }))
          setNotice('Google account selected.')
        }} />
        {errors.credential && <p className="auth-error" role="alert">{errors.credential}</p>}
        <button className="auth-button auth-google-submit" type="submit" disabled={pending}>
          {pending ? 'Creating account…' : 'Complete sign-up'}
        </button>
      </form>
      <Link className="auth-back" to={`/register?role=${role}`}>Back to sign-up options</Link>
      <p className="auth-notice" role="status">{notice}</p>
      {outcome && <RegistrationMessage outcome={outcome} role={role} dismiss={() => setOutcome(null)} />}
    </div>
  )
}

export default function RegisterPage() {
  const [params] = useSearchParams()
  const role = params.get('role')
  const selected = Object.hasOwn(roles, role) ? roles[role] : null
  const email = selected && params.get('method') === 'email'
  const google = selected && params.get('method') === 'google'
  return (
    <AuthLayout title={google ? 'One last step to get started.' : selected?.title || 'Choose your next step.'}
      description={google ? `Complete your ${selected.label} profile after connecting your Google account.` : selected?.description || 'Find entry-level IT roles and build your skills as a Job Seeker, or post vacancies and review applicants as HR / Recruiter.'}>
      {!selected ? <>
        <p className="auth-step">Step 1 of 3</p>
        <h1 id="auth-title">Create an account</h1>
        <p className="auth-subtitle">Choose the account that matches what you want to do.</p>
        <div className="auth-role-list">
          {Object.entries(roles).map(([key, item]) => (
            <Link className="auth-role" key={key} to={`/register?role=${key}`}>
              <span className="auth-role-icon" aria-hidden="true"
                style={{ '--auth-role-icon': `url("${item.icon}")` }} />
              <span><strong>{item.label}</strong><small>{item.short}</small></span>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
        <p className="auth-account-switch">Already registered? <Link to="/login">Sign in</Link></p>
      </> : email ? <RegistrationForm key={role} role={role} /> : google ? <GoogleRegistrationForm key={role} role={role} /> : <>
        <p className="auth-step">Step 2 of 3 · {selected.label}</p>
        <h1 id="auth-title">Choose how to sign up</h1>
        <p className="auth-subtitle">Use your email address or a Google account.</p>
        <div className="auth-methods">
          <Link className="auth-button" to={`/register?role=${role}&method=email`}>Continue with email</Link>
          <Link className="auth-button auth-button--secondary" to={`/register?role=${role}&method=google`}>Continue with Google</Link>
        </div>
        <Link className="auth-back" to="/register">Change account type</Link>
      </>}
    </AuthLayout>
  )
}
