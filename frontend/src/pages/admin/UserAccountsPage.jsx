import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import SectionHeading from '../../components/admin/SectionHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { listUsers } from '../../services/adminApi'
import { ROLE_LABELS, STATUS_LABELS, roleLabel, userStatusLabel } from '../../data/userOptions'

const COLUMNS = [
  { label: 'USER', width: '350fr' },
  { label: 'ROLE', width: '200fr' },
  { label: 'ACCOUNT STATUS', width: '260fr' },
  { label: 'ACTION', width: '204fr' },
]

const STATUS_ORDER = ['UNDER_REVIEW', 'SUSPENDED', 'ACTIVE', 'BANNED']
const statusOrder = new Map(STATUS_ORDER.map((status, index) => [status, index]))
const nameOrder = new Intl.Collator('en-MY', { sensitivity: 'base' })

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

export default function UserAccountsPage() {
  const [reloadToken, setReloadToken] = useState(0)
  const load = useApiLoad(listUsers, undefined, reloadToken)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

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
  const shown = load.data.filter(
    (user) =>
      matchesFilter(user, filter) &&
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
      <>
        <span className="adm-user-name">{user.fullName}</span>
        <span className="adm-cell-sub">{user.email}</span>
      </>,
      roleLabel(user.role),
      userStatusLabel(user.accountStatus),
      user.role === 'A' ? null : user.accountStatus === 'UNDER_REVIEW' ? (
        <Button to={`/admin/users/${user.userId}/review`} variant="tint" icon="search" iconPosition="start">
          Review account
        </Button>
      ) : user.accountStatus === 'SUSPENDED' ? (
        <Button to={`/admin/users/${user.userId}/review`} variant="tint" icon="restore" iconPosition="start">
          Restore account
        </Button>
      ) : null,
    ],
  }))

  return (
    <>
      <PageHeading
        title="Manage user accounts"
        subtitle="Search by name or filter by role and status."
      />
      <SectionHeading title="Account directory" subtitle={subtitle} />
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="Search by name or email"
        filter={filter}
        onFilterChange={setFilter}
        filterOptions={FILTER_OPTIONS}
      />
      <ManagementTable columns={COLUMNS} rows={rows} divided />
      <Card title="Review before changing access" tone="tint" compact>
        <p>
          Account status controls access to SkillBridge AI. Company verification is reviewed
          separately.
        </p>
      </Card>
    </>
  )
}
