import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import Button from '../../components/admin/Button'
import LoadNotice from '../../components/admin/LoadNotice'
import ManagementTable from '../../components/admin/ManagementTable'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import SectionHeading from '../../components/admin/SectionHeading'
import useApiLoad from '../../hooks/useApiLoad'
import { listCompanyVerifications } from '../../services/adminApi'
import { companyVerificationDate, companyVerificationLabel } from '../../data/companyVerification'

const columns = [
  { label: 'Company', width: 'minmax(0, 2fr)' },
  { label: 'Company representative', width: 'minmax(0, 1.4fr)' },
  { label: 'Last activity', width: 'minmax(0, 1.2fr)' },
  { label: 'Status', width: 'var(--adm-verification-status-width)' },
  { label: 'Action', width: '156px' },
]

const filters = [
  { value: 'all', label: 'All submissions' },
  { value: 'pending', label: 'Pending review' },
  { value: 'reviewed', label: 'Reviewed submissions' },
]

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
      company.recruiter,
      <div className="adm-verification-company">
        {companyVerificationDate(reviewedAt || company.submittedAt)}
        <span>{reviewedAt ? 'Reviewed' : 'Submitted'}</span>
      </div>,
      <span className="adm-verification-status" data-status={company.status}>
        {companyVerificationLabel(company.status)}
      </span>,
      <div className="adm-table-actions">
        <Button
          to={`/admin/companies/${company.id}${pending ? '' : '/decision'}`}
          variant={pending ? 'primary' : 'tint'}
          icon={pending ? 'search' : 'arrow'}
          iconPosition={pending ? 'start' : 'end'}
        >
          {pending ? 'Review' : 'View decision'}
        </Button>
      </div>,
    ],
  }
}

export default function CompanyVerificationPage() {
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const result = useApiLoad(listCompanyVerifications, undefined, reload)
  const search = query.trim().toLowerCase()
  const rows = (result.data ?? []).filter(company => {
    const pending = company.status === 'PENDING'
    const matchesFilter = filter === 'all' || (filter === 'pending' ? pending : !pending)
    const matchesSearch = [company.companyName, company.recruiter, company.id, company.registration]
      .some(value => value?.toLowerCase().includes(search))
    return matchesFilter && matchesSearch
  }).map(verificationRow)

  return (
    <>
      <PageHeading title="Company verification"
        subtitle="Review employer identity and authority before enabling recruitment."
        context="ADMINISTRATOR · Employer verification" showUser={false}
        action={<Button to="/admin/company-profile-changes" variant="outline">Profile change requests</Button>} />
      {result.status !== 'ready' ? (
        <LoadNotice status={result.status} what="the verification queue" onRetry={() => setReload(value => value + 1)} />
      ) : (
        <section className="adm-verification-queue">
          <SectionHeading title="Verification submissions"
            subtitle={`${rows.length} of ${result.data.length} submissions shown`} />
          <SearchFilterBar query={query} onQueryChange={setQuery}
            searchPlaceholder="Company, representative, or reference"
            filter={filter} onFilterChange={setFilter} filterOptions={filters} />
          <ManagementTable columns={columns} rows={rows} divided
            emptyMessage={result.data.length ? 'No submissions match your search or filter.' : 'No submissions yet.'} />
        </section>
      )}
    </>
  )
}
