import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import Icon from '../../components/admin/Icon'
import DetailCard from '../../components/admin/DetailCard'
import DecisionPanel from '../../components/admin/DecisionPanel'
import NotFoundNotice from '../../components/admin/NotFoundNotice'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { adminUserPhotoUrl, errorMessage, errorStatus, getUser, updateUserStatus } from '../../services/adminApi'
import { roleLabel, userStatusLabel } from '../../data/userOptions'

const accountDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })

function ReviewIdentity({ user }) {
  const [photoFailed, setPhotoFailed] = useState(false)
  const preview = useRef(null)
  const photo = user.role === 'J' && !photoFailed ? adminUserPhotoUrl(user.userId) : null
  const initials = user.fullName.trim().split(/\s+/).slice(0, 2)
    .map(word => Array.from(word)[0]).join('').toUpperCase()

  return (
    <Card className="adm-review-identity">
      {photo ? (
        <button type="button" className="adm-review-avatar" aria-label="View profile photo"
          aria-haspopup="dialog" onClick={() => preview.current.showModal()}>
          <img src={photo} alt="" onError={() => setPhotoFailed(true)} />
        </button>
      ) : <span className="adm-review-avatar" aria-hidden="true">{initials || <Icon name="user" />}</span>}
      <div className="adm-review-identity-copy">
        <h2>{user.fullName}</h2>
        <p>{roleLabel(user.role)}</p>
      </div>
      {photo && (
        <dialog className="adm-review-photo-dialog" ref={preview} aria-labelledby="adm-review-photo-title">
          <div className="adm-review-photo-heading">
            <h2 id="adm-review-photo-title">Profile photo</h2>
            <form method="dialog"><Button type="submit" variant="tint">Close</Button></form>
          </div>
          <img src={photo} alt={`Profile photo of ${user.fullName}`} />
        </dialog>
      )}
    </Card>
  )
}

function UserReview({ user }) {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState(null)
  const [confirmation, setConfirmation] = useState(null)
  const [completed, setCompleted] = useState(null)

  const underReview = user.role !== 'A' && user.accountStatus === 'UNDER_REVIEW'
  const suspended = user.role !== 'A' && user.accountStatus === 'SUSPENDED'
  const canChangeStatus = underReview || suspended
  const reviewReason = user.reviewReason?.trim()
  const confirmingSuspension = confirmation === 'SUSPENDED'
  const completedSuspension = completed === 'SUSPENDED'
  const dismissConfirmation = () => setConfirmation(null)
  const viewOutcome = () => navigate(`/admin/users/${user.userId}/outcome`)

  async function change(status) {
    if (saving) return
    setSaving(true)
    try {
      await updateUserStatus(user.userId, status)
      setCompleted(status)
    } catch (error) {
      setFailure(
        errorStatus(error) === 400 || errorStatus(error) === 404
          ? errorMessage(error)
          : 'The account status was not changed. Please try again.',
      )
    } finally {
      dismissConfirmation()
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeading title={canChangeStatus ? 'Review account activity' : 'Account details'} />
      <ReviewIdentity user={user} />
      <div className={canChangeStatus ? 'adm-columns adm-account-review' : 'adm-account-review'}>
        <div className="adm-stack adm-account-details">
          <DetailCard
            className="adm-account-review-info"
            title={<span className="adm-review-card-title"><Icon name="user" /> Account information</span>}
            items={[
              { label: 'Email address', value: user.email },
              { label: 'Phone number', value: user.phone || 'Not provided' },
              { label: 'Account created', value: user.createdAt ? accountDate.format(new Date(user.createdAt)) : 'Not available' },
              {
                label: 'Current status',
                value: (
                  <span className="adm-account-status" data-status={user.accountStatus}>
                    {userStatusLabel(user.accountStatus)}
                  </span>
                ),
              },
            ]}
          />
          {(canChangeStatus || reviewReason) && (
            <Card title={<span className="adm-review-card-title"><Icon name="search" /> Reason for review</span>}>
              <p className="adm-account-review-reason">
                {reviewReason || 'No reason has been recorded for this account.'}
              </p>
            </Card>
          )}
        </div>
        {underReview && (
          <DecisionPanel
            title="Account decision"
            description="Suspend the account to block sign-in, or restore it to Active to allow sign-in."
            confirmLabel="Suspend account"
            confirmIcon="suspend"
            confirmVariant="danger-solid"
            onConfirm={() => setConfirmation('SUSPENDED')}
            confirmDisabled={saving}
            altLabel="Restore to Active"
            altIcon="restore"
            altVariant="primary"
            onAlt={() => setConfirmation('ACTIVE')}
            altDisabled={saving}
          />
        )}
        {suspended && (
          <DecisionPanel
            title="Restore account access"
            description="Restoring the account to Active allows the user to sign in again."
            confirmLabel="Restore to Active"
            confirmIcon="restore"
            onConfirm={() => setConfirmation('ACTIVE')}
            confirmDisabled={saving}
          />
        )}
      </div>

      {confirmation && (
        <FeedbackDialog
          tone={confirmingSuspension ? 'error' : undefined}
          status="Confirm status change"
          title={confirmingSuspension ? 'Suspend this account?' : 'Restore this account to Active?'}
          message={confirmingSuspension
            ? `${user.fullName} will be signed out and unable to sign in while the account is suspended.`
            : `${user.fullName}’s account will return to Active and can sign in again.`}
          primary={{
            label: saving ? 'Updating…' : confirmingSuspension ? 'Confirm suspension' : 'Restore to Active',
            onClick: () => change(confirmation),
            danger: confirmingSuspension,
            disabled: saving,
            keepOpen: true,
          }}
          secondary={saving ? undefined : { label: 'Cancel', onClick: dismissConfirmation }}
          onClose={saving ? undefined : dismissConfirmation}
        />
      )}
      {completed && (
        <FeedbackDialog
          status="Success"
          title={completedSuspension ? 'Account suspended' : 'Account restored'}
          message={completedSuspension
            ? `${user.fullName}’s account has been suspended.`
            : `${user.fullName}’s account has been restored to Active.`}
          primary={{ label: 'View outcome', onClick: viewOutcome }}
          onClose={viewOutcome}
        />
      )}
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
