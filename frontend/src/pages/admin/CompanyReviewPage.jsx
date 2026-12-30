import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Button from '../../components/admin/Button'
import CompanyRepresentativeDetails, { CompanySubmissionSummary } from '../../components/admin/CompanyRepresentativeDetails'
import Card from '../../components/admin/Card'
import Icon from '../../components/admin/Icon'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import CompanySubmission from '../../components/admin/CompanySubmission'
import CompanySubmissionEvidence from '../../components/admin/CompanySubmissionEvidence'
import { errorMessage, saveCompanyVerificationDecision } from '../../services/adminApi'

function CompanyReview({ company }) {
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const base = `/admin/companies/${company.id}`
  const pending = company.status === 'PENDING'
  const hasEvidence = Boolean(company.registrationEvidenceName && company.authorityEvidenceName && company.declarationConfirmed)

  async function approve() {
    setSaving(true)
    try {
      await saveCompanyVerificationDecision(company.id, { status: 'APPROVED', submittedAt: company.submittedAt })
      navigate(`${base}/decision`)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setSaving(false)
      setConfirming(false)
    }
  }

  return (
    <>
      <PageHeading title="Review company submission" />
      <CompanySubmissionSummary company={company} />
      {error && <p role="alert" className="adm-field-error">{error}</p>}
      <div className="adm-company-review-layout">
        <div className="adm-stack">
          <CompanyRepresentativeDetails company={company} />
          <CompanySubmissionEvidence company={company} />
        </div>
        <Card className="adm-company-review-actions"
          title={<span className="adm-review-card-title"><Icon name="search" /> Verification decision</span>}>
          {pending ? (
            <>
              <p>Check the company registration and the representative’s authority before approving.</p>
              {!hasEvidence && <p>Approval requires both documents and the recruiter’s declaration.</p>}
              <Button icon="checklist" iconPosition="start" onClick={() => setConfirming(true)} disabled={!hasEvidence || saving}>Approve company</Button>
              <Button icon="article" iconPosition="start" variant="tint" to={`${base}/request-changes`}>Request changes</Button>
              <Button icon="suspend" iconPosition="start" variant="danger" to={`${base}/reject`}>Reject submission</Button>
            </>
          ) : <Button to={`${base}/decision`}>View decision</Button>}
        </Card>
      </div>
      {confirming && (
        <FeedbackDialog status="Confirmation" title="Approve company?"
          message={`${company.companyName} will gain access to recruiter features.`}
          primary={{ label: saving ? 'Saving…' : 'Approve company', onClick: approve, disabled: saving, keepOpen: true }}
          secondary={saving ? undefined : { label: 'Cancel', onClick: () => setConfirming(false) }}
          onClose={saving ? undefined : () => setConfirming(false)} />
      )}
    </>
  )
}

export default function CompanyReviewPage() {
  return <CompanySubmission title="Review company submission">{({ submission }) =>
    <CompanyReview key={submission.id} company={submission} />
  }</CompanySubmission>
}
