import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import DetailCard from '../../components/admin/DetailCard'
import Button from '../../components/admin/Button'
import Icon from '../../components/admin/Icon'
import LoadNotice from '../../components/admin/LoadNotice'
import GoogleOption from '../../components/auth/GoogleOption'
import GoogleMark from '../../components/auth/GoogleMark'
import useApiLoad from '../../hooks/useApiLoad'
import { useAdminProfile } from '../../hooks/useAdminProfile'
import { authError, authPost, getCurrentUser } from '../../services/auth'
import { roleLabel, userStatusLabel } from '../../data/userOptions'
import pencil from '../../assets/icons/pencil-square.svg'

const loadAccount = (_key, signal) => getCurrentUser(signal)

function AdminGoogleSignIn() {
  const [attempt, setAttempt] = useState(0)
  const [open, setOpen] = useState(false)
  const [linking, setLinking] = useState(false)
  const [linked, setLinked] = useState(false)
  const [error, setError] = useState('')
  const account = useApiLoad(loadAccount, undefined, attempt)

  async function linkAccount(credential) {
    if (linking) return
    setLinking(true)
    setError('')
    try {
      await authPost('google/link', { credential })
      setLinked(true)
      setOpen(false)
    } catch (failure) {
      setError(authError(failure))
    } finally {
      setLinking(false)
    }
  }

  return (
    <Card className="adm-profile-connector" title={<span className="adm-review-card-title">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 3v5m6-5v5M6 8h12m-2 0v4a4 4 0 0 1-8 0V8m4 8v5" />
      </svg>
      Connector
    </span>}>
      {account.status !== 'ready' ? (
        <LoadNotice status={account.status} what="Google sign-in status" onRetry={() => setAttempt(value => value + 1)} />
      ) : (
        <>
          <div className="adm-profile-connector-row">
            <div className="adm-profile-connector-provider">
              <span className="adm-profile-connector-mark" aria-hidden="true">
                <GoogleMark />
              </span>
              <div><strong>Google</strong><small>Sign-in provider</small></div>
            </div>
            {linked || account.data.googleLinked ? (
              <span className="adm-account-status" data-status="ACTIVE" role="status">Connected</span>
            ) : (
              <button type="button" className="adm-btn adm-btn--outline" aria-expanded={open}
                disabled={linking} onClick={() => setOpen(value => !value)}>
                Link Google account
              </button>
            )}
          </div>
          {open && <GoogleOption showDivider={false} onCredential={linkAccount} />}
          {error && <p role="alert" className="adm-field-error">{error}</p>}
        </>
      )}
    </Card>
  )
}

export default function ProfilePage() {
  const { profile, status, reload } = useAdminProfile()
  const initials = profile?.fullName.trim().split(/\s+/).slice(0, 2)
    .map(word => Array.from(word)[0]).join('').toUpperCase()

  return (
    <>
      <PageHeading title="My profile" action={profile && (
        <Button to="/admin/profile/edit">
          <span className="adm-profile-edit-label">
            <span className="adm-icon" aria-hidden="true" style={{ '--icon-url': `url("${pencil}")` }} />
            Edit profile
          </span>
        </Button>
      )} />
      {!profile ? (
        <LoadNotice status={status} onRetry={reload} what="your profile" />
      ) : (
        <div className="adm-profile-overview">
          <Card className="adm-review-identity adm-profile-overview-identity">
            <span className="adm-review-avatar" aria-hidden="true">{initials || <Icon name="user" />}</span>
            <div className="adm-review-identity-copy">
              <h2>{profile.fullName}</h2>
              <p>{roleLabel(profile.role) || 'Administrator'}</p>
            </div>
            <span className="adm-account-status" data-status={profile.accountStatus}>
              {userStatusLabel(profile.accountStatus)}
            </span>
          </Card>
          <DetailCard className="adm-profile-overview-details"
            title={<span className="adm-review-card-title"><Icon name="user" /> Account details</span>}
            items={[
              { label: 'Email address', value: profile.email },
              { label: 'Administrator ID', value: profile.userId },
            ]}
          />
          {import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() && <AdminGoogleSignIn />}
        </div>
      )}
    </>
  )
}
