import { Navigate } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import CompanySubmission from '../../components/admin/CompanySubmission'
import CompanySubmissionEvidence from '../../components/admin/CompanySubmissionEvidence'
import CompanyRepresentativeDetails, { CompanySubmissionSummary } from '../../components/admin/CompanyRepresentativeDetails'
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
            <PageHeading title="Company verification decision" />
            <CompanySubmissionSummary company={company} />
            <div className="adm-company-review-layout">
              <div className="adm-stack">
                <CompanyRepresentativeDetails company={company} />
                <CompanySubmissionEvidence key={company.id} company={company} />
              </div>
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
            </div>
          </>
        )
      }}
    </CompanySubmission>
  )
}
