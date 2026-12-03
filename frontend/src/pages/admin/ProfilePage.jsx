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
      />
      {!profile ? (
        <LoadNotice status={status} onRetry={reload} what="your profile" />
      ) : (
        <div className="adm-columns">
          <Card title="Account details">
            <dl className="adm-detail adm-profile-details">
              <div>
                <dt>Full name</dt>
                <dd className="adm-profile-name">{profile.fullName}</dd>
              </div>
              <div>
                <dt>Email address</dt>
                <dd>{profile.email}</dd>
              </div>
            </dl>
            <div>
              <Button to="/admin/profile/edit" style={{ width: 200 }}>
                Edit profile
              </Button>
            </div>
          </Card>

          <Card title="Your administrator identity" tone="tint" className="adm-identity">
            <p className="adm-eyebrow-muted">ADMINISTRATOR ID</p>
            <p className="adm-identity-id">{profile.userId}</p>
            <p className="adm-ink adm-identity-line">Role: Administrator</p>
            <p className="adm-ink adm-identity-line">
              Account status: {STATUS_LABELS[profile.accountStatus] ?? profile.accountStatus}
            </p>
            <p>Company verification decisions are recorded against your administrator account.</p>
            <p className="adm-note">Your administrator ID and role cannot be edited here.</p>
          </Card>
        </div>
      )}
    </>
  )
}
