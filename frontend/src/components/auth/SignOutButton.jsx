import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authError, authPost, getCurrentUser } from '../../services/auth'
import GoogleOption from './GoogleOption'
import GoogleMark from './GoogleMark'
import AuthMessage from './AuthMessage'

export default function SignOutButton({ className, messageClassName, allowGoogleLink = true }) {
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [signedOut, setSignedOut] = useState(false)
  const [showGoogle, setShowGoogle] = useState(false)
  const [googleStatus, setGoogleStatus] = useState('')
  const [linking, setLinking] = useState(false)
  const [googleLinked, setGoogleLinked] = useState(null)

  useEffect(() => {
    if (!allowGoogleLink) return
    const controller = new AbortController()

    getCurrentUser(controller.signal)
      .then(user => setGoogleLinked(Boolean(user.googleLinked)))
      .catch(() => setGoogleLinked(false))

    return () => controller.abort()
  }, [allowGoogleLink])

  async function linkGoogle(credential) {
    if (linking || pending) return
    setLinking(true)
    setGoogleStatus('')
    try {
      const result = await authPost('google/link', { credential })
      setGoogleStatus(result.message)
      setGoogleLinked(true)
      setShowGoogle(false)
    } catch (error) {
      setGoogleStatus(authError(error))
    } finally {
      setLinking(false)
    }
  }

  async function signOut() {
    setPending(true)
    setError('')
    try {
      await authPost('logout')
      setSignedOut(true)
    } catch (error) {
      setError(authError(error))
      setPending(false)
    }
  }

  return (
    <>
      {allowGoogleLink && import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() && googleLinked === false && (
        <div>
          <button type="button" className={`${className || ''} sidebar-account-actions__google`} onClick={() => setShowGoogle(value => !value)}
            aria-expanded={showGoogle} disabled={pending || linking}>
            <span className="sidebar-account-actions__google-mark"><GoogleMark size={14} /></span>
            <span>Link Google account</span>
          </button>
          {showGoogle && <GoogleOption showDivider={false} onCredential={linkGoogle} />}
          {googleStatus && <p role="status">{googleStatus}</p>}
        </div>
      )}
      <button type="button" className={className} onClick={signOut} disabled={pending || linking}>
        <span>{pending ? 'Signing out…' : 'Sign out'}</span>
      </button>
      {error && <p role="alert">{error}</p>}
      {signedOut && (
        <AuthMessage className={messageClassName} label="Success" title="Signed out successfully"
          message="You’ve signed out of SkillBridge AI."
          detail="Sign in again whenever you’re ready to return to your workspace."
          action={{ label: 'Back to welcome', run: () => navigate('/', { replace: true }) }}
          secondary={{ label: 'Sign in', run: () => navigate('/login', { replace: true }) }} />
      )}
    </>
  )
}
