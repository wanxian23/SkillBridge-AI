import DetailCard from './DetailCard'
import Card from './Card'
import Icon from './Icon'
import { companyVerificationDate, companyVerificationLabel } from '../../data/companyVerification'

export function CompanySubmissionSummary({ company }) {
  return (
    <Card className="adm-company-review-summary">
      <span className="adm-company-review-symbol"><Icon name="job" size={24} /></span>
      <div className="adm-company-review-name">
        <h2>{company.companyName}</h2>
        <p>Reference {company.id}
          {company.submittedAt && <> · Submitted <time dateTime={company.submittedAt}>{companyVerificationDate(company.submittedAt)}</time></>}
        </p>
      </div>
      <span className="adm-verification-status" data-status={company.status}>{companyVerificationLabel(company.status)}</span>
    </Card>
  )
}

export default function CompanyRepresentativeDetails({ company }) {
  return (
    <>
      <DetailCard className="adm-company-review-facts"
        title={<span className="adm-review-card-title"><Icon name="job" /> Company details</span>} items={[
        { label: 'Registered company', value: company.companyName },
        { label: 'SSM registration number', value: company.registration },
        { label: 'Address', value: company.address },
        { label: 'Website', value: company.website || 'Not provided' },
      ]} />
      <DetailCard className="adm-company-review-facts"
        title={<span className="adm-review-card-title"><Icon name="user" /> Company representative</span>} items={[
        { label: 'Company representative (PIC)', value: company.recruiter },
        { label: 'Job position', value: company.recruiterTitle },
        { label: 'Contact email', value: company.email },
        { label: 'Contact phone', value: company.phone },
      ]} />
    </>
  )
}
