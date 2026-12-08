import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import LoadNotice from '../../components/admin/LoadNotice'
import { useAdminProfile } from '../../hooks/useAdminProfile'

const STATUS_LABELS = {
  ACTIVE: 'Active',
  UNDER_REVIEW: 'Under review',
  SUSPENDED: 'Suspended',
  BANNED: 'Banned',
}

export default function ProfilePage() {
  const { profile, status, reload } = useAdminProfile()

  return (
    <>
      <PageHeading
        title="My profile"
        subtitle="Manage the account details used to identify your administrative actions."
        action={profile && <Button to="/admin/profile/edit" style={{ width: 200 }}>Edit profile</Button>}
      />
      {!profile ? (
        <LoadNotice status={status} onRetry={reload} what="your profile" />
      ) : (
        <div className="adm-columns adm-account-details">
          <Card title="Account details">
            <dl className="adm-detail">
              <div>
                <dt>Full name</dt>
                <dd>{profile.fullName}</dd>
              </div>
              <div>
                <dt>Email address</dt>
                <dd>{profile.email}</dd>
              </div>
            </dl>
          </Card>

          <Card title="Administrator identity" className="adm-identity">
            <dl className="adm-detail">
              <div>
                <dt>Administrator ID</dt>
                <dd>{profile.userId}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>Administrator</dd>
              </div>
              <div>
                <dt>Account status</dt>
                <dd>
                  <span className={profile.accountStatus === 'ACTIVE' ? 'adm-identity-active' : undefined}>
                    {STATUS_LABELS[profile.accountStatus] ?? profile.accountStatus}
                  </span>
                </dd>
              </div>
            </dl>
            <p className="adm-identity-help">
              Company verification decisions are recorded against this account.
            </p>
          </Card>
        </div>
      )}
    </>
  )
}
