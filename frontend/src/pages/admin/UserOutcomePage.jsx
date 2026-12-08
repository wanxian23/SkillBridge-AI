import { useParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import DetailCard from '../../components/admin/DetailCard'
import Button from '../../components/admin/Button'
import NotFoundNotice from '../../components/admin/NotFoundNotice'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { errorStatus, getUser } from '../../services/adminApi'
import { roleLabel, userStatusLabel } from '../../data/userOptions'

export default function UserOutcomePage() {
  const { id } = useParams()
  const load = useApiLoad(getUser, id)

  if (load.status === 'error' && errorStatus(load.error) === 404) {
    return (
      <NotFoundNotice
        title="Account status updated"
        backTo="/admin/users"
        backLabel="Back to accounts"
      />
    )
  }
  if (load.status !== 'ready') {
    return (
      <>
        <PageHeading title="Account status updated" />
        <LoadNotice status={load.status} what="this account" />
      </>
    )
  }

  const user = load.data
  const restored = user.accountStatus === 'ACTIVE'

  return (
    <>
      <PageHeading
        title="Account status updated"
        subtitle={`${user.fullName} · ${roleLabel(user.role)}`}
      />
      <div className="adm-stack adm-account-details">
        <DetailCard
          title={restored ? 'Account restored' : 'Suspension confirmed'}
          items={[
            { label: 'Account', value: `${user.fullName} · ${roleLabel(user.role)}` },
            { label: 'New status', value: userStatusLabel(user.accountStatus) },
            {
              label: 'Effect',
              value: restored
                ? 'This account can sign in to SkillBridge AI again.'
                : 'This account can no longer sign in to SkillBridge AI.',
            },
          ]}
        />
        <div>
          <Button to="/admin/users" style={{ width: 220 }}>
            Back to accounts
          </Button>
        </div>
      </div>
    </>
  )
}
