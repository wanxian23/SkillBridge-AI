import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout'
import AuthField from '../../components/auth/AuthField'

export default function ResetPasswordPage() {
  const [requested, setRequested] = useState(false)

  function submit(event) {
    event.preventDefault()
    setRequested(true)
  }

  return (
    <AuthLayout title={requested ? 'Your next step is in your inbox.' : 'Get back to your next step.'}
      description={requested
        ? 'Follow the recovery instructions if an account exists for that address. Return to sign in once your password has been reset.'
        : 'Request a password-reset link for your email account. If you registered with Google, return to sign in and continue with Google.'}>
      {requested ? (
        <div role="status">
          <h1 id="auth-title">Check your email</h1>
          <p className="auth-subtitle">With password recovery enabled, reset instructions are sent if an account exists for that address.</p>
          <p className="auth-notice">Preview only. No reset email was sent.</p>
        </div>
      ) : (
        <>
          <h1 id="auth-title">Forgot your password?</h1>
          <p className="auth-subtitle">Enter the email address on your account.</p>
          <form onSubmit={submit}>
            <AuthField label="Email address" name="email" type="email" autoComplete="email" required placeholder="aina@example.com" />
            <button className="auth-button" type="submit">Send reset link</button>
          </form>
          <p className="auth-preview">Preview only. Password recovery is unavailable.</p>
        </>
      )}
      <Link className="auth-back" to="/login">Back to sign in</Link>
    </AuthLayout>
  )
}
