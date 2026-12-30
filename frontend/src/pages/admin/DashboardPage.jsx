import { Link } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import ManagementOverview from '../../components/admin/ManagementOverview'
import useApiLoad from '../../hooks/useApiLoad'
import { listCompanyProfileChanges, listCompanyVerifications, listResourceDemand, listResources, listUsers } from '../../services/adminApi'
import { listModeratedVacancies } from '../../services/adminVacancies'
import { plural } from '../../utils/plural'
import '../../styles/dashboard-overview.css'

const unavailableCount = status => status === 'error' ? 'Unavailable' : 'Loading…'

export default function DashboardPage() {
  const vacancyLoad = useApiLoad(listModeratedVacancies)
  const flagged = (vacancyLoad.data ?? []).filter(vacancy => vacancy.status === 'Flagged')
  const resourceLoad = useApiLoad(listResources)
  const demandLoad = useApiLoad(listResourceDemand)
  const accountLoad = useApiLoad(listUsers)
  const verificationLoad = useApiLoad(listCompanyVerifications)
  const profileChangeLoad = useApiLoad(listCompanyProfileChanges)
  const queues = [
    { label: 'Flagged vacancies', to: '/admin/vacancies/listings?view=Flagged',
      result: vacancyLoad, count: flagged.length },
    { label: 'Accounts awaiting review', to: '/admin/users?view=UNDER_REVIEW',
      result: accountLoad, count: accountLoad.data?.filter(user => user.role !== 'A' && user.accountStatus === 'UNDER_REVIEW').length },
    { label: 'Pending company verifications', to: '/admin/companies/submissions?view=PENDING',
      result: verificationLoad, count: verificationLoad.data?.filter(company => company.status === 'PENDING').length },
    { label: 'Pending company profile changes', to: '/admin/company-profile-changes',
      result: profileChangeLoad, count: profileChangeLoad.data?.filter(request => request.status === 'PENDING').length },
  ]
  const metrics = [
    {
      label: 'Total pending reviews',
      value: queues.every(({ result }) => result.status === 'ready')
        ? queues.reduce((total, queue) => total + queue.count, 0)
        : unavailableCount(queues.some(({ result }) => result.status === 'error') ? 'error' : 'loading'),
    },
    {
      label: 'Skills awaiting resources',
      value: demandLoad.status === 'ready' ? demandLoad.data.length : unavailableCount(demandLoad.status),
    },
    {
      label: 'Active learning resources',
      value: resourceLoad.status === 'ready'
        ? resourceLoad.data.filter(resource => resource.status === 'ACTIVE').length
        : unavailableCount(resourceLoad.status),
    },
  ]

  return (
    <div className="workspace-dashboard workspace-dashboard--admin">
      <PageHeading title="Administration overview"
        subtitle="Review pending decisions and keep the learning catalogue up to date." />

      <ManagementOverview
        title="Workload overview"
        subtitle="Select a review queue to open its list."
        metrics={metrics}
        chartTitle="Pending items by review queue"
        bars={queues.map(({ result, count, ...queue }) => ({
          ...queue,
          value: result.status === 'ready' ? count : null,
          tone: 'warning',
          unavailableLabel: unavailableCount(result.status),
        }))}
      />

      <div className="workspace-dashboard-panels">
        <Card title="Vacancies to review">
          {vacancyLoad.status === 'loading' && <p role="status">Loading flagged vacancies…</p>}
          {vacancyLoad.status === 'error' && <p>Flagged vacancies are unavailable.</p>}
          {vacancyLoad.status === 'ready' && !flagged.length && <p>No flagged vacancies need review.</p>}
          {flagged.length > 0 && (
            <div className="workspace-dashboard-list">
              {flagged.slice(0, 3).map(vacancy => (
                <Link className="workspace-dashboard-row" to={`/admin/vacancies/${vacancy.id}/review`} key={vacancy.id}>
                  <span>
                    <strong>{vacancy.title}</strong>
                    <small>{vacancy.employer} · {plural(vacancy.reportCount, 'report', 'reports')}</small>
                  </span>
                  <span className="workspace-dashboard-row-arrow" aria-hidden="true">→</span>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card title="Learning and skills">
          <div className="workspace-dashboard-list">
            <Link className="workspace-dashboard-row" to="/admin/learning">
              <span><strong>Learning Catalogue</strong>
                <small>{resourceLoad.status === 'ready' ? plural(resourceLoad.data.length, 'resource', 'resources') : 'Manage learning resources'}</small>
              </span>
              <span className="workspace-dashboard-row-arrow" aria-hidden="true">→</span>
            </Link>
            <Link className="workspace-dashboard-row" to="/admin/learning?view=demand">
              <span><strong>Resources Needed</strong>
                <small>{demandLoad.status === 'ready' ? plural(demandLoad.data.length, 'skill awaiting resources', 'skills awaiting resources') : 'Check unmet learning demand'}</small>
              </span>
              <span className="workspace-dashboard-row-arrow" aria-hidden="true">→</span>
            </Link>
            <Link className="workspace-dashboard-row" to="/admin/skills">
              <span><strong>Skill Catalogue</strong><small>Manage skills and categories</small></span>
              <span className="workspace-dashboard-row-arrow" aria-hidden="true">→</span>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}
