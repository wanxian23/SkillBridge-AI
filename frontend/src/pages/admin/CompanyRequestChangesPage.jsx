import CompanySubmission from '../../components/admin/CompanySubmission'
import CompanyDecisionForm from '../../components/admin/CompanyDecisionForm'

export default function CompanyRequestChangesPage() {
  return <CompanySubmission title="Request company updates">{({ submission }) =>
    <CompanyDecisionForm key={submission.id} company={submission} />
  }</CompanySubmission>
}
