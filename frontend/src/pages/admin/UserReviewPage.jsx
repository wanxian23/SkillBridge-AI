import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import DetailCard from '../../components/admin/DetailCard'
import DecisionPanel from '../../components/admin/DecisionPanel'
import NotFoundNotice from '../../components/admin/NotFoundNotice'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { errorMessage, errorStatus, getUser, updateUserStatus } from '../../services/adminApi'
import { roleLabel, userStatusLabel } from '../../data/userOptions'

function UserReview({ user }) {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState(null)

  const underReview = user.accountStatus === 'UNDER_REVIEW'
  const suspended = user.accountStatus === 'SUSPENDED'

  async function change(status) {
    if (saving) return
    setSaving(true)
    try {
      await updateUserStatus(user.userId, status)
      navigate(`/admin/users/${user.userId}/outcome`)
    } catch (error) {
      setFailure(
        errorStatus(error) === 400 || errorStatus(error) === 404
          ? errorMessage(error)
          : 'The account status was not changed. Please try again.',
      )
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeading
        title="Review account activity"
        subtitle={`${user.fullName} · ${roleLabel(user.role)}`}
      />
      <div className="adm-columns">
        <div className="adm-stack">
          <DetailCard
            title="Account information"
            items={[
              { label: 'Full name', value: user.fullName },
              { label: 'Email address', value: user.email },
              { label: 'Role', value: roleLabel(user.role) },
              { label: 'Current status', value: userStatusLabel(user.accountStatus) },
            ]}
          />
          <DetailCard
            title="Review context"
            items={[
              {
                label: 'Reason for review',
                value: user.reviewReason ?? 'No reason has been recorded for this account.',
              },
              {
                label: 'Evidence',
                value:
                  'Detailed activity evidence is unavailable here. Check the supporting record before changing the account.',
              },
            ]}
          />
        </div>
        {underReview && (
          <DecisionPanel
            title="Suspend this account?"
            description="Suspension prevents this user from signing in. If the account has no problem, restore it to Active instead."
            confirmLabel="Confirm suspension"
            onConfirm={() => change('SUSPENDED')}
            confirmDisabled={saving}
            altLabel="Restore to Active"
            onAlt={() => change('ACTIVE')}
            altDisabled={saving}
            cancelLabel="Cancel review"
            cancelTo="/admin/users"
          />
        )}
        {suspended && (
          <DecisionPanel
            title="Restore this account?"
            description="Restoring sets the account back to Active, so the user can sign in again."
            altLabel="Restore to Active"
            onAlt={() => change('ACTIVE')}
            altDisabled={saving}
            cancelLabel="Back to accounts"
            cancelTo="/admin/users"
          />
        )}
        {!underReview && !suspended && (
          <DecisionPanel
            title="No action needed"
            description="This account cannot be changed from this page."
            cancelLabel="Back to accounts"
            cancelTo="/admin/users"
          />
        )}
      </div>

      {failure && (
        <FeedbackDialog
          tone="error"
          status="UPDATE FAILED"
          title="Account status was not changed"
          message={failure}
          primary={{ label: 'Back to review', onClick: () => setFailure(null) }}
          onClose={() => setFailure(null)}
        />
      )}
    </>
  )
}

export default function UserReviewPage() {
  const { id } = useParams()
  const [reloadToken, setReloadToken] = useState(0)
  const load = useApiLoad(getUser, id, reloadToken)

  if (load.status === 'error' && errorStatus(load.error) === 404) {
    return (
      <NotFoundNotice
        title="Review account activity"
        backTo="/admin/users"
        backLabel="Back to accounts"
      />
    )
  }
  if (load.status !== 'ready') {
    return (
      <>
        <PageHeading title="Review account activity" />
        <LoadNotice
          status={load.status}
          what="this account"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      </>
    )
  }

  return <UserReview key={id} user={load.data} />
}
