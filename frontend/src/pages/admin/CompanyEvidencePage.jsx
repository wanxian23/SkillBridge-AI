import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import CompanySubmission from '../../components/admin/CompanySubmission'
import { companyEvidenceUrl } from '../../services/adminApi'

export default function CompanyEvidencePage() {
  return (
    <CompanySubmission title="Verification evidence">
      {({ submission: company }) => (
        <>
          <PageHeading title="Verification evidence"
            subtitle={`${company.id} · ${company.companyName}`}
            context="ADMINISTRATOR · Employer verification" showUser={false} />
          {[
            ['registration', 'Company registration evidence', company.registrationEvidenceName],
            ['authority', 'Proof of representative authority', company.authorityEvidenceName],
          ].map(([kind, title, filename]) => (
            <Card title={title} compact key={kind}>
              <p>{filename || 'No document uploaded.'}</p>
              {filename && (
                <div><a className="adm-btn adm-btn--tint" href={companyEvidenceUrl(company.id, kind)}>
                  Download document
                </a></div>
              )}
            </Card>
          ))}
          <div><Button to={`/admin/companies/${company.id}`}>Back to review</Button></div>
        </>
      )}
    </CompanySubmission>
  )
}
