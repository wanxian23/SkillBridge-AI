import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../../layouts/AuthLayout'
import AuthField from '../../components/auth/AuthField'
import AuthMessage from '../../components/auth/AuthMessage'
import { authError, authPost } from '../../services/auth'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)

  async function requestPin(event) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    setNotice(null)
    try {
      const result = await authPost('password-reset/request', { email: email.trim() })
      setNotice({
        title: step === 'pin' ? 'New PIN requested' : 'Reset PIN requested',
        message: result.message,
      })
      setStep('pin')
    } catch (failure) {
      setError(authError(failure))
    } finally {
      setPending(false)
    }
  }

  const dismissNotice = () => setNotice(null)
  const returnToSignIn = () => navigate('/login', { replace: true })

  async function resetPassword(event) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    const newPassword = form.get('newPassword')
    setError('')
    if (newPassword !== form.get('confirmPassword')) {
      setError('The passwords do not match.')
      return
    }
    if (new TextEncoder().encode(newPassword).length > 72) {
      setError('Use a password that is at most 72 bytes.')
      return
    }
    setPending(true)
    try {
      await authPost('password-reset/confirm', { email: email.trim(), pin: form.get('pin'), newPassword })
      setStep('done')
    } catch (failure) {
      setError(authError(failure))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthLayout title="Reset your password" description="Use the PIN sent to your account email to choose a new password.">
      {step === 'email' && (
        <>
          <h1 id="auth-title">Forgot your password?</h1>
          <p className="auth-subtitle">Enter the email address on your account.</p>
          <form onSubmit={requestPin}>
            <AuthField label="Email address" name="email" type="email" autoComplete="email" required
              maxLength={100} value={email} disabled={pending} onChange={(event) => setEmail(event.target.value)} />
            <button className="auth-button" type="submit" disabled={pending}>{pending ? 'Requesting…' : 'Send reset PIN'}</button>
          </form>
        </>
      )}
      {step === 'pin' && (
        <>
          <h1 id="auth-title">Enter your reset PIN</h1>
          <p className="auth-hint">Check your inbox and spam folder. The PIN expires in 10 minutes.</p>
          <form onSubmit={resetPassword}>
            <AuthField label="6-digit PIN" name="pin" inputMode="numeric" autoComplete="one-time-code"
              required pattern="[0-9]{6}" maxLength={6} disabled={pending} />
            <AuthField label="New password" name="newPassword" type="password" autoComplete="new-password"
              required minLength={8} maxLength={72} hint="Use at least 8 characters." disabled={pending} />
            <AuthField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password"
              required minLength={8} maxLength={72} disabled={pending} />
            <button className="auth-button" type="submit" disabled={pending}>{pending ? 'Resetting…' : 'Reset password'}</button>
          </form>
          <div className="auth-reset-actions">
            <form onSubmit={requestPin}>
              <button className="auth-reset-action auth-reset-action--tinted" type="submit" disabled={pending}>
                Request a new PIN
              </button>
            </form>
            <button className="auth-reset-action" type="button" disabled={pending} onClick={() => {
              setError('')
              setStep('email')
            }}>
              Use a different email
            </button>
          </div>
        </>
      )}
      {step === 'done' && (
        <>
          <h1 id="auth-title">Password reset</h1>
          <p role="status" className="auth-subtitle">Your password has been updated. You can now sign in with your new password.</p>
        </>
      )}
      {error && <p role="alert" className="auth-error">{error}</p>}
      <Link className="auth-back" to="/login">Back to sign in</Link>
      {notice && (
        <AuthMessage
          label="Check your email"
          title={notice.title}
          message={notice.message}
          detail="Check your inbox and spam folder. The PIN expires in 10 minutes."
          action={{ label: 'Enter PIN', run: dismissNotice }}
          onDismiss={dismissNotice}
        />
      )}
      {step === 'done' && (
        <AuthMessage
          label="Success"
          title="Password changed"
          message="Your password has been updated. You can now sign in with your new password."
          action={{ label: 'Back to sign in', run: returnToSignIn }}
          onDismiss={returnToSignIn}
        />
      )}
    </AuthLayout>
  )
}
