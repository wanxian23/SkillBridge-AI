import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import DetailCard from '../../components/admin/DetailCard'
import Button from '../../components/admin/Button'
import Icon from '../../components/admin/Icon'
import LoadNotice from '../../components/admin/LoadNotice'
import { useAdminProfile } from '../../hooks/useAdminProfile'
import { roleLabel, userStatusLabel } from '../../data/userOptions'
import pencil from '../../assets/icons/pencil-square.svg'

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
        </div>
      )}
    </>
  )
}
