import { useState } from 'react'
import { Navigate, NavLink, Outlet, useMatch, useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import LoadNotice from '../../components/admin/LoadNotice'
import ManagementTable from '../../components/admin/ManagementTable'
import ManagementOverview from '../../components/admin/ManagementOverview'
import CompanyVerificationActivity from '../../components/admin/CompanyVerificationActivity'
import TableAction from '../../components/admin/TableAction'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import useApiLoad from '../../hooks/useApiLoad'
import { listCompanyVerifications } from '../../services/adminApi'
import { companyVerificationDate, companyVerificationLabel } from '../../data/companyVerification'

const columns = [
  { label: 'Company', width: 'minmax(0, 2fr)' },
  { label: 'Company Representative', width: 'minmax(128px, 1.35fr)' },
  { label: 'Last Activity', width: 'minmax(104px, 1fr)' },
  { label: 'Status', width: 'var(--adm-verification-status-width)' },
  { label: 'Actions', width: '64px' },
]

const filters = [
  { value: 'all', label: 'All submissions' },
  { value: 'pending', label: 'Pending review' },
  { value: 'reviewed', label: 'Reviewed submissions' },
]

const views = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'CHANGES_REQUESTED', label: 'Changes Requested' },
  { value: 'all', label: 'All Submissions' },
]

const statusTones = { PENDING: 'neutral', CHANGES_REQUESTED: 'warning', APPROVED: 'positive', REJECTED: 'critical' }

function verificationRow(company) {
  const pending = company.status === 'PENDING'
  const reviewedAt = !pending && company.reviewedAt
  return {
    key: company.id,
    cells: [
      <div className="adm-verification-company">
        <strong>{company.companyName}</strong>
        <span>{company.id}</span>
      </div>,
      <div className="adm-verification-representative">
        <span>Company Representative</span>
        {company.recruiter || '—'}
      </div>,
      <div className="adm-verification-activity">
        <strong>{companyVerificationDate(reviewedAt || company.submittedAt)}</strong>
        <span>{reviewedAt ? 'Reviewed' : 'Submitted'}</span>
      </div>,
      <span className="adm-verification-status" data-status={company.status}>
        {companyVerificationLabel(company.status)}
      </span>,
      <div className="adm-table-actions">
        <TableAction
          to={`/admin/companies/${company.id}${pending ? '' : '/decision'}`}
          variant={pending ? 'primary' : 'tint'}
          icon={pending ? 'search' : 'view'}
          label={pending ? 'Review submission' : 'View decision'}
        />
      </div>,
    ],
  }
}

export default function CompanyVerificationPage() {
  const overviewRoute = useMatch('/admin/companies')
  const [params] = useSearchParams()

  if (overviewRoute && params.has('view')) {
    return <Navigate to={{ pathname: '/admin/companies/submissions', search: params.toString() }} replace />
  }

  return (
    <>
      <PageHeading title="Company verification"
        subtitle={overviewRoute ? 'Track submission statuses and monthly review activity.' : 'Review employer identity and authority before enabling recruitment.'} />
      <nav className="adm-catalogue-views adm-management-page-nav" aria-label="Company verification pages">
        <NavLink to="/admin/companies" end>Overview</NavLink>
        <NavLink to="/admin/companies/submissions">Submissions</NavLink>
      </nav>
      <Outlet />
    </>
  )
}

export function CompanyVerificationOverview() {
  const [reload, setReload] = useState(0)
  const result = useApiLoad(listCompanyVerifications, undefined, reload)
  const submissions = result.data ?? []
  const statusCounts = Object.fromEntries(Object.keys(statusTones).map(status => [
    status, submissions.filter(company => company.status === status).length,
  ]))

  return (
    <>
      {result.status === 'ready' ? (
        <ManagementOverview
          title="Company verification overview"
          subtitle="Counts reflect the current status of all verification submissions."
          metrics={[
            { label: 'Total submissions', value: submissions.length },
            { label: 'Awaiting review', value: statusCounts.PENDING },
            { label: 'Changes requested', value: statusCounts.CHANGES_REQUESTED },
          ]}
          chartTitle="Submissions by current status"
          bars={Object.entries(statusTones).map(([status, tone]) => ({
            label: companyVerificationLabel(status), tone, value: statusCounts[status],
          }))}
          emptyMessage="No company verification submissions yet."
        />
      ) : (
        <LoadNotice status={result.status} what="the verification overview" onRetry={() => setReload(value => value + 1)} />
      )}
      <CompanyVerificationActivity />
    </>
  )
}

export function CompanyVerificationSubmissions() {
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [params, setParams] = useSearchParams()
  const view = views.find(option => option.value === params.get('view'))?.value ?? 'PENDING'
  const result = useApiLoad(listCompanyVerifications, undefined, reload)
  const search = query.trim().toLowerCase()
  const submissions = result.data ?? []
  const visibleSubmissions = view === 'all' ? submissions : submissions.filter(company => company.status === view)
  const rows = visibleSubmissions.filter(company => {
    const pending = company.status === 'PENDING'
    const matchesFilter = view !== 'all' || filter === 'all' || (filter === 'pending' ? pending : !pending)
    const matchesSearch = [company.companyName, company.recruiter, company.id, company.registration]
      .some(value => value?.toLowerCase().includes(search))
    return matchesFilter && matchesSearch
  }).map(verificationRow)

  if (result.status !== 'ready') {
    return <LoadNotice status={result.status} what="the verification queue" onRetry={() => setReload(value => value + 1)} />
  }

  return (
    <section className="adm-verification-queue">
      <div className="adm-catalogue-views adm-management-list-views" role="group" aria-label="Company submission views">
        {views.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={view === value}
            onClick={() => setParams(value === 'PENDING' ? {} : { view: value }, { replace: true })}>
            {label}
            {value !== 'all' && <span>{submissions.filter(company => company.status === value).length}</span>}
          </button>
        ))}
      </div>
      <SearchFilterBar query={query} onQueryChange={setQuery}
        searchPlaceholder="Company, representative, or reference"
        filter={filter} onFilterChange={setFilter} filterOptions={view === 'all' ? filters : undefined} />
      <ManagementTable className="adm-verification-table" title="Verification submissions"
        subtitle={`${rows.length} of ${visibleSubmissions.length} submissions shown`}
        columns={columns} rows={rows} divided
        emptyMessage={visibleSubmissions.length ? 'No submissions match your search or filter.' : 'No submissions in this view.'} />
    </section>
  )
}
