import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import ManagementOverview from '../../components/admin/ManagementOverview'
import TableAction from '../../components/admin/TableAction'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { adminUserPhotoUrl, listUsers } from '../../services/adminApi'
import { ROLE_LABELS, STATUS_LABELS, roleLabel, userStatusLabel } from '../../data/userOptions'

const COLUMNS = [
  { label: 'User', width: 'minmax(0, 2fr)' },
  { label: 'Role', width: 'minmax(108px, 1fr)' },
  { label: 'Account Status', width: 'minmax(130px, 1fr)' },
  { label: 'Actions', width: 'minmax(64px, 0.55fr)' },
]

const STATUS_ORDER = ['UNDER_REVIEW', 'SUSPENDED', 'ACTIVE', 'BANNED']
const statusTones = { UNDER_REVIEW: 'warning', SUSPENDED: 'critical', ACTIVE: 'positive', BANNED: 'neutral' }
const statusOrder = new Map(STATUS_ORDER.map((status, index) => [status, index]))
const nameOrder = new Intl.Collator('en-MY', { sensitivity: 'base' })
const views = [
  { value: 'UNDER_REVIEW', label: 'Awaiting Review' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'all', label: 'All Accounts' },
]

const FILTER_OPTIONS = [
  { value: 'all', label: 'All roles and statuses' },
  {
    group: 'Role',
    options: Object.entries(ROLE_LABELS).map(([code, label]) => ({ value: `role:${code}`, label })),
  },
  {
    group: 'Status',
    options: Object.entries(STATUS_LABELS).map(([code, label]) => ({
      value: `status:${code}`,
      label,
    })),
  },
]

function matchesFilter(user, filter) {
  if (filter === 'all') return true
  const [kind, value] = filter.split(':')
  return kind === 'role' ? user.role === value : user.accountStatus === value
}

function AccountAvatar({ user }) {
  const [photoFailed, setPhotoFailed] = useState(false)
  const initials = user.fullName.trim().split(/\s+/).slice(0, 2)
    .map(word => Array.from(word)[0]).join('').toUpperCase()

  return (
    <span className="adm-account-initials" aria-hidden="true">
      {user.role === 'J' && !photoFailed ? (
        <img src={adminUserPhotoUrl(user.userId)} alt="" loading="lazy" onError={() => setPhotoFailed(true)} />
      ) : initials}
    </span>
  )
}

export default function UserAccountsPage() {
  const [reloadToken, setReloadToken] = useState(0)
  const load = useApiLoad(listUsers, undefined, reloadToken)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [params] = useSearchParams()
  const [view, setView] = useState(() => views.find(option => option.value === params.get('view'))?.value ?? 'UNDER_REVIEW')

  if (load.status !== 'ready') {
    return (
      <>
        <PageHeading
          title="Manage user accounts"
          subtitle="Search by name or filter by role and status."
        />
        <LoadNotice
          status={load.status}
          what="user accounts"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      </>
    )
  }

  const text = query.trim().toLowerCase()
  const actionableAccounts = load.data.filter(user => user.role !== 'A')
  const visibleAccounts = view === 'all' ? load.data
    : actionableAccounts.filter(user => user.accountStatus === view)
  const shown = visibleAccounts.filter(
    (user) =>
      (view !== 'all' || matchesFilter(user, filter)) &&
      (!text ||
        user.fullName.toLowerCase().includes(text) ||
        user.email.toLowerCase().includes(text)),
  ).sort((a, b) =>
    (statusOrder.get(a.accountStatus) ?? STATUS_ORDER.length)
      - (statusOrder.get(b.accountStatus) ?? STATUS_ORDER.length)
    || nameOrder.compare(a.fullName, b.fullName)
    || nameOrder.compare(a.email, b.email),
  )

  const awaiting = shown.filter((user) => user.accountStatus === 'UNDER_REVIEW').length
  const suspended = shown.filter((user) => user.accountStatus === 'SUSPENDED').length
  const subtitle = [
    `${shown.length} ${shown.length === 1 ? 'account' : 'accounts'} shown`,
    awaiting > 0 && `${awaiting} awaiting review`,
    suspended > 0 && `${suspended} suspended`,
  ]
    .filter(Boolean)
    .join(' · ')

  const rows = shown.map((user) => ({
    key: user.userId,
    cells: [
      <div className="adm-account-identity">
        <AccountAvatar user={user} />
        <div className="adm-account-name">
          <strong>{user.fullName}</strong>
          <span className="adm-cell-sub">{user.email}</span>
        </div>
      </div>,
      roleLabel(user.role),
      <span className="adm-account-status" data-status={user.accountStatus}>
        {userStatusLabel(user.accountStatus)}
      </span>,
      <div className="adm-table-actions">
        {user.role !== 'A' && user.accountStatus === 'UNDER_REVIEW' ? (
          <TableAction to={`/admin/users/${user.userId}/review`} icon="search" label="Review account" variant="account-review" />
        ) : user.role !== 'A' && user.accountStatus === 'SUSPENDED' ? (
          <TableAction to={`/admin/users/${user.userId}/review`} icon="restore" label="Restore account" variant="account-restore" />
        ) : (
          <TableAction to={`/admin/users/${user.userId}/review`} icon="view" label="View account" />
        )}
      </div>,
    ],
  }))

  return (
    <>
      <PageHeading
        title="Manage user accounts"
        subtitle="Search by name or filter by role and status."
      />
      <ManagementOverview
        title="User account overview"
        subtitle="Counts cover all registered accounts across job seekers, recruiters and administrators."
        metrics={[
          { label: 'Total accounts', value: load.data.length },
          ...Object.entries(ROLE_LABELS).map(([role, label]) => ({
            label: `${label}s`, value: load.data.filter(user => user.role === role).length,
          })),
        ]}
        chartTitle="Accounts by current status"
        bars={STATUS_ORDER.map(status => ({
          label: userStatusLabel(status),
          tone: statusTones[status],
          value: load.data.filter(user => user.accountStatus === status).length,
        }))}
        emptyMessage="No user accounts to show."
      />
      <div className="adm-catalogue-views" role="group" aria-label="User account views">
        {views.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>
            {label}
            {value !== 'all' && <span>{actionableAccounts.filter(user => user.accountStatus === value).length}</span>}
          </button>
        ))}
      </div>
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="Search by name or email"
        filter={filter}
        onFilterChange={setFilter}
        filterOptions={view === 'all' ? FILTER_OPTIONS : undefined}
      />
      <ManagementTable className="adm-account-directory" title="Account directory" subtitle={subtitle}
        columns={COLUMNS} rows={rows} divided
        emptyMessage={visibleAccounts.length ? undefined : 'No accounts in this view.'} />
    </>
  )
}
