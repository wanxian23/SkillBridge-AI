import { Navigate } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import CompanySubmission from '../../components/admin/CompanySubmission'
import DetailCard from '../../components/admin/DetailCard'
import { companyVerificationDate, companyVerificationLabel } from '../../data/companyVerification'

export default function CompanyDecisionPage() {
  return (
    <CompanySubmission title="Company decision">
      {({ submission: company, history }) => {
        if (company.status === 'PENDING') return <Navigate to={`/admin/companies/${company.id}`} replace />
        const approved = company.status === 'APPROVED'
        const rejected = company.status === 'REJECTED'
        return (
          <>
            <PageHeading title="Company verification decision"
              subtitle={company.companyName}
              context="ADMINISTRATOR · Employer verification" showUser={false}
              action={<Button to="/admin/companies" variant="outline">Back to verification queue</Button>} />
            <div className="adm-columns">
              <div className="adm-stack">
                <Card title="Decision summary" className="adm-company-outcome">
                  <div className="adm-company-outcome-status" data-status={company.status}>
                    <strong>{companyVerificationLabel(company.status)}</strong>
                    <p>{approved
                      ? 'The recruiter can access vacancies and applicants.'
                      : rejected
                        ? 'Recruitment access remains locked. The recruiter can correct the submission and apply again.'
                        : 'The recruiter needs to update and resubmit the requested details.'}</p>
                  </div>
                  {company.reason && (
                    <dl className="adm-detail adm-company-outcome-reason">
                      <dt>Reason shared with the recruiter</dt>
                      <dd>{company.reason}</dd>
                    </dl>
                  )}
                </Card>
                <Card title="Review history">
                  {history.length === 0 ? <p>No reviewer details are available for this decision.</p> : (
                    <ol className="adm-company-decision-history">
                      {history.map(entry => (
                        <li key={entry.id}>
                          <div>
                            <strong>{companyVerificationLabel(entry.status)}</strong>
                            <time dateTime={entry.reviewedAt}>{companyVerificationDate(entry.reviewedAt)}</time>
                          </div>
                          <p>Reviewed by {entry.reviewer}</p>
                          {entry.reason && <p className="adm-company-history-reason">{entry.reason}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </Card>
              </div>
              <div className="adm-account-details">
                <DetailCard title="Submission details" items={[
                  { label: 'Verification reference', value: company.id },
                  { label: 'Company representative (PIC)', value: company.recruiter },
                  { label: 'Submitted on', value: companyVerificationDate(company.submittedAt) },
                ]} />
              </div>
            </div>
          </>
        )
      }}
    </CompanySubmission>
  )
}
