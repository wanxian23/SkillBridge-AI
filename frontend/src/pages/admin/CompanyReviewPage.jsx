import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import DetailCard from '../../components/admin/DetailCard'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import CompanySubmission from '../../components/admin/CompanySubmission'
import { errorMessage, saveCompanyVerificationDecision } from '../../services/adminApi'
import { companyVerificationLabel } from '../../data/companyVerification'

function EvidenceFilename({ filename }) {
  if (!filename) return 'Not provided'
  if (!/\.pdf$/i.test(filename)) return filename
  return (
    <span className="adm-evidence-file">
      <span className="adm-evidence-file-type">PDF</span>
      <span>{filename}</span>
    </span>
  )
}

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
      <PageHeading title="Review company submission"
        subtitle={`${company.id} · ${company.companyName} · ${companyVerificationLabel(company.status)}`}
        context="ADMINISTRATOR · Employer verification" showUser={false} />
      {error && <p role="alert" className="adm-field-error">{error}</p>}
      <div className="adm-account-details">
        <DetailCard title="Company and representative" items={[
          { label: 'Registered company', value: company.companyName },
          { label: 'SSM registration number', value: company.registration },
          { label: 'Address', value: company.address },
          { label: 'Website', value: company.website || 'Not provided' },
          { label: 'Company representative (PIC)', value: company.recruiter },
          { label: 'Job position', value: company.recruiterTitle },
          { label: 'Contact email', value: company.email },
          { label: 'Contact phone', value: company.phone },
        ]} />
      </div>
      <Card title="Submitted evidence" className="adm-account-details" compact>
        <dl className="adm-detail">
          <div>
            <dt>Company registration document</dt>
            <dd><EvidenceFilename filename={company.registrationEvidenceName} /></dd>
          </div>
          <div>
            <dt>Representative authorisation letter</dt>
            <dd><EvidenceFilename filename={company.authorityEvidenceName} /></dd>
          </div>
          <div>
            <dt>Recruiter declaration</dt>
            <dd>{company.declarationConfirmed ? 'Confirmed' : 'Not confirmed'}</dd>
          </div>
        </dl>
        <div className="adm-evidence-footer">
          <p>Check the registration against the official record and verify the representative’s authority before approving.</p>
          <Button to={`${base}/evidence`} variant="tint">Inspect evidence</Button>
        </div>
      </Card>
      <div className="adm-actions">
        {pending ? (
          <>
            <Button onClick={() => setConfirming(true)} disabled={!hasEvidence || saving}>Approve company</Button>
            <Button variant="tint" to={`${base}/request-changes`}>Request changes</Button>
            <Button variant="danger" to={`${base}/reject`}>Reject submission</Button>
          </>
        ) : <Button to={`${base}/decision`}>View decision</Button>}
        <Button variant="tint" to="/admin/companies">Back to queue</Button>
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
