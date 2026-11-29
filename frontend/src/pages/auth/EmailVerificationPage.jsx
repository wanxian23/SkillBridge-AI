import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout'
import AuthField from '../../components/auth/AuthField'

function VerificationPreview({ role, example }) {
  const [changingEmail, setChangingEmail] = useState(example === 'change-email')
  const [notice, setNotice] = useState('')
  const recruiter = role === 'recruiter'
  const label = recruiter ? 'HR / Recruiter' : 'Job Seeker'
  const exampleError = {
    invalid: 'That code doesn’t match. Check the latest email and try again.',
    expired: 'This code has expired. Request a new code to continue.',
  }[example]

  if (example === 'verified') {
    return (
      <AuthLayout title="One more step to get started."
        description="Verify your email to finish creating your account and keep your SkillBridge AI access secure.">
        <h1 id="auth-title">Email verified</h1>
        <p className="auth-subtitle">Your email address has been verified.</p>
        <p>{recruiter
          ? 'Next, submit your company details for review before publishing vacancies.'
          : 'You’re ready to explore jobs and complete your profile.'}</p>
        <button className="auth-button auth-google" type="button" disabled>
          {recruiter ? 'Continue to company verification' : 'Continue to dashboard'}
        </button>
        <p className="auth-preview">Preview of the verified state. No email was verified.</p>
        <Link className="auth-back" to={`/verify-email?role=${role}`}>Back to verification preview</Link>
      </AuthLayout>
    )
  }

  function changeEmail() {
    setChangingEmail(!changingEmail)
    setNotice('')
  }

  function submit(event) {
    event.preventDefault()
    setNotice(changingEmail ? 'No verification code was sent.' : 'This preview cannot verify a code.')
  }

  return (
    <AuthLayout title="One more step to get started."
      description="Verify your email to finish creating your account and keep your SkillBridge AI access secure.">
      <h1 id="auth-title">{changingEmail ? 'Change email address' : 'Verify your email'}</h1>
      {changingEmail ? (
        <p className="auth-subtitle">Use an email address you can access.</p>
      ) : (
        <>
          <p className="auth-step">Step 4 of 4 · {label} · Email</p>
          <p className="auth-subtitle">Enter the 6-digit code sent to {recruiter ? 'm***@example.com' : 'a***@example.com'}.</p>
        </>
      )}
      <form key={String(changingEmail)} onSubmit={submit}>
        {changingEmail ? (
          <AuthField label="Email address" name="email" type="email" autoComplete="email" required
            placeholder="you@example.com" hint="A new code replaces your previous code." />
        ) : (
          <AuthField label="Verification code" name="code" inputMode="numeric" autoComplete="one-time-code"
            required pattern="[0-9]{6}" maxLength={6} placeholder={example === 'expired' ? 'Enter a new code' : 'Enter 6-digit code'}
            defaultValue={example === 'entered' ? '482619' : undefined} error={exampleError}
            hint="You can paste the full code. It expires in 10 minutes." />
        )}
        <button className="auth-button" type="submit">{changingEmail ? 'Send verification code' : 'Verify email'}</button>
      </form>
      <div className="auth-actions">
        {!changingEmail && <button className="auth-text-button" type="button" onClick={() => setNotice('No verification code was sent.')}>Resend code</button>}
        <button className="auth-text-button" type="button" onClick={changeEmail}>
          {changingEmail ? 'Back to verification' : 'Change email address'}
        </button>
      </div>
      <Link className="auth-back" to={`/register?role=${role}&method=email`}>Back to registration</Link>
      <p className="auth-preview">Preview only. Email verification is unavailable.</p>
      <p className="auth-notice" role="status">{notice}</p>
    </AuthLayout>
  )
}

export default function EmailVerificationPage() {
  const [params] = useSearchParams()
  const role = params.get('role')
  const example = params.get('preview')

  if (role !== 'jobseeker' && role !== 'recruiter') return <Navigate to="/register" replace />
  const knownExample = ['entered', 'change-email', 'verified', 'invalid', 'expired'].includes(example) ? example : null
  return <VerificationPreview key={`${role}:${knownExample}`} role={role} example={knownExample} />
}
