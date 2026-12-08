import CompanySubmission from '../../components/admin/CompanySubmission'
import CompanyDecisionForm from '../../components/admin/CompanyDecisionForm'

export default function CompanyRejectPage() {
  return <CompanySubmission title="Reject company submission">{({ submission }) =>
    <CompanyDecisionForm key={submission.id} company={submission} reject />
  }</CompanySubmission>
}
