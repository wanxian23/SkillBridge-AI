import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout'
import AuthField from '../../components/auth/AuthField'
import AuthMessage from '../../components/auth/AuthMessage'
import { authError, authPost, dashboardFor, getEmailVerification } from '../../services/auth'

export default function EmailVerificationPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [account, setAccount] = useState(null)
  const [changingEmail, setChangingEmail] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getEmailVerification(controller.signal)
      .then(setAccount)
      .catch((failure) => {
        if (!controller.signal.aborted) setError(authError(failure))
      })
    return () => controller.abort()
  }, [])

  async function send(action, body = {}) {
    if (pending) return
    setPending(true)
    setError('')
    try {
      const result = await authPost(`email-verification/${action}`, body)
      setAccount(result)
      setChangingEmail(false)
      setMessage(action === 'confirm' ? 'verified' : action)
    } catch (failure) {
      setError(authError(failure))
      if (failure.response?.status === 401) setAccount(null)
    } finally {
      setPending(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (changingEmail) {
      void send('change-email', { email: data.get('email').trim() })
    } else {
      void send('confirm', { code: data.get('code') })
    }
  }

  function toggleEmail() {
    setError('')
    setChangingEmail((value) => !value)
  }

  const recruiter = account?.role === 'R'
  const destination = recruiter ? '/hr/verification/1' : dashboardFor(account?.role) || '/login'
  const continueToAccount = () => navigate(destination, { replace: true })
  const initialRequest = location.state?.verificationCodeRequested || location.state?.showVerificationPrompt
  const fromSignIn = location.state?.fromSignIn
  const newCodeRequested = location.state?.verificationCodeRequested || message === 'resend' || message === 'change-email'
  const showCodePrompt = account?.verificationRequired && (initialRequest || newCodeRequested)

  function dismissMessage() {
    setMessage(null)
    if (initialRequest) navigate('/verify-email', { replace: true, state: { fromSignIn } })
  }

  return (
    <AuthLayout title="Verify your email"
      description="Confirm your email address to finish creating your account and open your workspace.">
      <h1 id="auth-title">{message === 'verified' ? 'Email verified' : changingEmail ? 'Change email address' : 'Verify your email'}</h1>
      {account?.verificationRequired && (
        <>
          <p className="auth-step">Pending email verification</p>
          <p className="auth-subtitle">{changingEmail
            ? 'Enter an email address you can access. A new code replaces the previous one.'
            : `Enter the six-digit verification code for ${account.email}.`}</p>
          <form key={changingEmail ? 'email' : account.email} onSubmit={submit}>
            {changingEmail ? (
              <AuthField label="New email address" name="email" type="email" autoComplete="email" required
                maxLength={100} disabled={pending} placeholder="you@example.com" />
            ) : (
              <AuthField label="Verification code" name="code" inputMode="numeric" autoComplete="one-time-code"
                required pattern="[0-9]{6}" maxLength={6} disabled={pending}
                hint="The code expires in 10 minutes. Check your inbox and spam folder." />
            )}
            <button className="auth-button" type="submit" disabled={pending}>
              {pending ? 'Please wait…' : changingEmail ? 'Send verification code' : 'Verify email'}
            </button>
          </form>
          <div className="auth-reset-actions">
            {!changingEmail && (
              <button className="auth-reset-action auth-reset-action--tinted" type="button" disabled={pending}
                onClick={() => send('resend')}>
                Resend code
              </button>
            )}
            <button className="auth-reset-action" type="button" disabled={pending} onClick={toggleEmail}>
              {changingEmail ? 'Back to verification' : 'Change email address'}
            </button>
          </div>
        </>
      )}
      {!account && !error && <p role="status">Loading verification…</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <Link className="auth-back" to="/login">Back to sign in</Link>
      {showCodePrompt && (
        <AuthMessage label="Check your email"
          title={message === 'resend' ? 'New verification code requested'
            : newCodeRequested ? 'Verification code requested' : 'Verify your email to sign in'}
          message={newCodeRequested ? `Check ${account.email} for the latest code.`
            : `Enter the latest code sent to ${account.email}, or request a new code if you need one.`}
          detail={newCodeRequested ? 'The code expires in 10 minutes.' : undefined}
          action={{ label: 'Enter code', run: dismissMessage }} onDismiss={dismissMessage} />
      )}
      {message === 'verified' && (
        <AuthMessage label="Success" title={fromSignIn ? 'Signed in successfully' : 'Email verified'}
          message={fromSignIn ? 'Your email is verified and you’re now signed in.' : 'Your email address has been verified.'}
          detail={recruiter ? 'Next, submit your company details for review.' : 'Your workspace is ready.'}
          action={{ label: recruiter ? 'Continue to company verification' : 'Open workspace', run: continueToAccount }}
          onDismiss={continueToAccount} />
      )}
    </AuthLayout>
  )
}
