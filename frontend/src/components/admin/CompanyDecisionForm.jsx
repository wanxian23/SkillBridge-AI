import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import PageHeading from './PageHeading'
import Card from './Card'
import ReasonForm from './ReasonForm'
import FeedbackDialog from './FeedbackDialog'
import { errorMessage, saveCompanyVerificationDecision } from '../../services/adminApi'

export default function CompanyDecisionForm({ company, reject = false }) {
  const navigate = useNavigate()
  const [reason, setReason] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const base = `/admin/companies/${company.id}`
  if (company.status !== 'PENDING') return <Navigate to={`${base}/decision`} replace />

  async function submit() {
    setSaving(true)
    setError('')
    try {
      await saveCompanyVerificationDecision(company.id, {
        status: reject ? 'REJECTED' : 'CHANGES_REQUESTED',
        reason,
        submittedAt: company.submittedAt,
      })
      navigate(`${base}/decision`)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setSaving(false)
      setReason(null)
    }
  }

  return (
    <>
      <PageHeading title={reject ? 'Reject company submission' : 'Request company updates'}
        subtitle={reject ? 'Provide a reason for this decision.' : 'Explain what the recruiter needs to correct.'}
        context="ADMINISTRATOR · Employer verification" showUser={false} />
      {error && <p role="alert" className="adm-field-error">{error}</p>}
      <ReasonForm
        placeholder={reject
          ? 'For example: the registration number could not be matched to the company name.'
          : 'For example: the authorisation letter does not name the HR representative.'}
        confirmLabel="Review decision"
        confirmVariant={reject ? 'danger' : 'primary'}
        cancelTo={base}
        onSubmit={setReason}
      />
      <Card title="Publishing remains locked" tone="tint" compact>
        <p>The recruiter can correct the submission and send it for review again.</p>
      </Card>
      {reason && (
        <FeedbackDialog status="Confirmation"
          title={reject ? 'Reject this submission?' : 'Send this change request?'}
          message="The recruiter will see this reason in Company Verification."
          details={reason}
          primary={{
            label: saving ? 'Saving…' : reject ? 'Confirm rejection' : 'Send change request',
            onClick: submit, disabled: saving, keepOpen: true, danger: reject,
          }}
          secondary={saving ? undefined : { label: 'Cancel', onClick: () => setReason(null) }}
          onClose={saving ? undefined : () => setReason(null)} />
      )}
    </>
  )
}
