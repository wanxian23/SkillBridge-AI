import { useState } from 'react'
import { Navigate, NavLink, Outlet, useMatch, useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import ManagementOverview from '../../components/admin/ManagementOverview'
import VacancyReportTrend from '../../components/admin/VacancyReportTrend'
import Card from '../../components/admin/Card'
import TableAction from '../../components/admin/TableAction'
import Icon from '../../components/admin/Icon'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { listModeratedVacancies } from '../../services/adminVacancies'

const COLUMNS = [
  { label: 'Vacancy / Employer', width: 'minmax(180px, 2fr)' },
  { label: 'Status', width: 'minmax(112px, 0.9fr)' },
  { label: 'Reports', width: 'minmax(98px, 0.85fr)' },
  { label: 'Actions', width: 'minmax(64px, 0.6fr)' },
]

const FILTER_OPTIONS = [
  { value: 'all', label: 'All listing statuses' },
  'Published',
  'Flagged',
  'Inactive',
]
const views = [
  { value: 'Flagged', label: 'Flagged for Review' },
  { value: 'Inactive', label: 'Inactive' },
  { value: 'all', label: 'All Vacancies' },
]

const statusTones = { Published: 'positive', Flagged: 'warning', Inactive: 'critical' }

export default function VacancyModerationPage() {
  const overviewRoute = useMatch('/admin/vacancies')
  const [params] = useSearchParams()

  if (overviewRoute && params.has('view')) {
    return <Navigate to={{ pathname: '/admin/vacancies/listings', search: params.toString() }} replace />
  }

  return (
    <>
      <PageHeading
        title="Vacancy moderation"
        subtitle={overviewRoute ? 'Track vacancy statuses and report activity.' : 'Review listings and manage reported vacancies.'}
      />
      <nav className="adm-catalogue-views adm-management-page-nav" aria-label="Vacancy moderation pages">
        <NavLink to="/admin/vacancies" end>Overview</NavLink>
        <NavLink to="/admin/vacancies/listings">Listings</NavLink>
      </nav>
      <Outlet />
    </>
  )
}

export function VacancyModerationOverview() {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listModeratedVacancies, undefined, attempt)
  const vacancies = result.data ?? []
  const statusCounts = Object.entries(statusTones).map(([label, tone]) => ({
    label,
    tone,
    value: vacancies.filter(vacancy => vacancy.status === label).length,
  }))

  return (
    <>
      {result.status === 'ready' ? (
        <ManagementOverview
          title="Vacancy moderation overview"
          subtitle="Counts cover all listings in the moderation queue, including reports from earlier reviews."
          metrics={[
            { label: 'Total listings', value: vacancies.length },
            { label: 'Listings with reports', value: vacancies.filter(vacancy => vacancy.reportCount > 0).length },
            { label: 'Reports received', value: vacancies.reduce((total, vacancy) => total + vacancy.reportCount, 0) },
          ]}
          chartTitle="Listings by current status"
          bars={statusCounts}
          emptyMessage="No listings in the moderation queue."
        />
      ) : (
        <LoadNotice status={result.status} what="the vacancy overview" onRetry={() => setAttempt(value => value + 1)} />
      )}
      <VacancyReportTrend />
    </>
  )
}

export function VacancyModerationListings() {
  const result = useApiLoad(listModeratedVacancies)
  const vacancies = result.data ?? []
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [params, setParams] = useSearchParams()
  const view = views.find(option => option.value === params.get('view'))?.value ?? 'Flagged'

  const text = query.trim().toLowerCase()
  const visibleVacancies = view === 'all' ? vacancies : vacancies.filter(vacancy => vacancy.status === view)
  const shown = visibleVacancies.filter(
    (vacancy) =>
      (view !== 'all' || filter === 'all' || vacancy.status === filter) &&
      (!text ||
        vacancy.title.toLowerCase().includes(text) ||
        vacancy.employer.toLowerCase().includes(text)),
  )

  const flagged = shown.filter((vacancy) => vacancy.status === 'Flagged').length
  const inactive = shown.filter((vacancy) => vacancy.status === 'Inactive').length
  const subtitle = [
    `${shown.length} ${shown.length === 1 ? 'listing' : 'listings'} shown`,
    flagged > 0 && `${flagged} flagged for review`,
    inactive > 0 && `${inactive} inactive`,
  ]
    .filter(Boolean)
    .join(' · ')

  const rows = shown.map((vacancy) => ({
    key: vacancy.id,
    cells: [
      <div className="adm-vacancy-listing">
        <span className="adm-vacancy-listing-icon"><Icon name="job" /></span>
        <div className="adm-vacancy-listing-name">
          <strong>{vacancy.title}</strong>
          <span className="adm-cell-sub">{vacancy.employer}</span>
        </div>
      </div>,
      <span className="adm-vacancy-status" data-status={vacancy.status}>{vacancy.status}</span>,
      vacancy.reportCount ? (
        <span className="adm-vacancy-report-count"><strong>{vacancy.reportCount.toLocaleString('en-MY')}</strong>{' '}
          {vacancy.reportCount === 1 ? 'report' : 'reports'}</span>
      ) : 'No reports',
      <div className="adm-table-actions">
        {vacancy.status === 'Flagged' ? (
          <TableAction to={`/admin/vacancies/${vacancy.id}/review`} icon="search" label="Review listing" variant="primary" />
        ) : vacancy.status === 'Inactive' ? (
          <TableAction to={`/admin/vacancies/${vacancy.id}/outcome`} icon="view" label="View outcome" variant="outline" />
        ) : <TableAction to={`/admin/vacancies/${vacancy.id}/review`} icon="view" label="View vacancy" />}
      </div>,
    ],
  }))

  return (
    <>
      <div className="adm-catalogue-views adm-management-list-views" role="group" aria-label="Vacancy listing views">
        {views.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={view === value}
            onClick={() => setParams(value === 'Flagged' ? {} : { view: value }, { replace: true })}>
            {label}
            {value !== 'all' && result.status === 'ready' && (
              <span>{vacancies.filter(vacancy => vacancy.status === value).length}</span>
            )}
          </button>
        ))}
      </div>
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="Search by job title or employer"
        filter={filter}
        onFilterChange={setFilter}
        filterOptions={view === 'all' ? FILTER_OPTIONS : undefined}
      />
      {result.status === 'loading' && <p role="status">Loading vacancies…</p>}
      {result.status === 'error' && <p role="alert">Could not load vacancy moderation.</p>}
      {result.status === 'ready' && (
        <section className="adm-vacancy-queue" aria-label="Vacancy moderation queue">
          <ManagementTable title="Moderation queue" subtitle={subtitle} columns={COLUMNS} rows={rows} divided
            emptyMessage={visibleVacancies.length ? 'No vacancies match your search or filter.' : 'No vacancies in this view.'} />
        </section>
      )}
      {flagged > 0 && <Card title="A report needs review" tone="tint" compact>
        <p>Check the listing and supporting information before changing its visibility.</p>
      </Card>}
    </>
  )
}
