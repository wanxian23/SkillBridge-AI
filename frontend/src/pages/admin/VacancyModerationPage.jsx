import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import SectionHeading from '../../components/admin/SectionHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import Card from '../../components/admin/Card'
import TableAction from '../../components/admin/TableAction'
import useApiLoad from '../../hooks/useApiLoad'
import { listModeratedVacancies } from '../../services/adminVacancies'

const COLUMNS = [
  { label: 'Vacancy / Employer', width: 'minmax(180px, 2fr)' },
  { label: 'Status', width: 'minmax(105px, 1fr)' },
  { label: 'Reports', width: 'minmax(85px, 1fr)' },
  { label: 'Actions', width: 'minmax(70px, 0.9fr)' },
]

const FILTER_OPTIONS = [
  { value: 'all', label: 'All listing statuses' },
  'Published',
  'Flagged',
  'Inactive',
]

export default function VacancyModerationPage() {
  const result = useApiLoad(listModeratedVacancies)
  const vacancies = result.data ?? []
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  const text = query.trim().toLowerCase()
  const shown = vacancies.filter(
    (vacancy) =>
      (filter === 'all' || vacancy.status === filter) &&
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
        <strong>{vacancy.title}</strong>
        <span className="adm-cell-sub">{vacancy.employer}</span>
      </div>,
      <span className="adm-vacancy-status" data-status={vacancy.status}>{vacancy.status}</span>,
      vacancy.reportCount ? `${vacancy.reportCount} ${vacancy.reportCount === 1 ? 'report' : 'reports'}` : 'No reports',
      <div className="adm-table-actions">
        {vacancy.status === 'Flagged' ? (
          <TableAction to={`/admin/vacancies/${vacancy.id}/review`} icon="search" label="Review listing" />
        ) : vacancy.status === 'Inactive' ? (
          <TableAction to={`/admin/vacancies/${vacancy.id}/outcome`} icon="view" label="View outcome" />
        ) : <TableAction to={`/admin/vacancies/${vacancy.id}/review`} icon="view" label="View vacancy" />}
      </div>,
    ],
  }))

  return (
    <>
      <PageHeading
        title="Vacancy moderation"
        subtitle="Review listing details and decide whether a listing can remain published."
      />
      <SectionHeading title="Moderation queue" subtitle={subtitle} />
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="Search by job title or employer"
        filter={filter}
        onFilterChange={setFilter}
        filterOptions={FILTER_OPTIONS}
      />
      {result.status === 'loading' && <p role="status">Loading vacancies…</p>}
      {result.status === 'error' && <p role="alert">Could not load vacancy moderation.</p>}
      {result.status === 'ready' && (
        <section className="adm-vacancy-queue" aria-label="Vacancy moderation queue">
          <ManagementTable columns={COLUMNS} rows={rows} divided
            emptyMessage={vacancies.length ? 'No vacancies match your search or filter.' : 'No vacancies to review yet.'} />
        </section>
      )}
      {flagged > 0 && <Card title="A report needs review" tone="tint" compact>
        <p>Check the listing and supporting information before changing its visibility.</p>
      </Card>}
    </>
  )
}
