import { useState } from 'react'
import Card from './Card'

const dateSort = {
  newest: 'Newest first',
  oldest: 'Oldest first',
}

const scoreSort = {
  highest: 'Highest match first',
  lowest: 'Lowest match first',
}

export default function SavedVacancyList({
  records, statuses, dateField, includeMatchSort, searchCompany = true, children,
  searchPlaceholder = 'Search by vacancy or company', titleSortLabel = 'Vacancy title A–Z',
}) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('newest')
  const query = search.trim().toLowerCase()
  const sortOptions = { ...dateSort, title: titleSortLabel, ...(includeMatchSort ? scoreSort : {}) }
  const visible = records.filter(record =>
    (!status || record.status === status) &&
    [record.title, searchCompany ? record.company : null].filter(Boolean).join(' ').toLowerCase().includes(query),
  ).sort((a, b) => {
    const newestFirst = Date.parse(b[dateField]) - Date.parse(a[dateField])
    if (sort === 'title') return a.title.localeCompare(b.title, 'en-MY') || newestFirst
    if (sort === 'oldest') return -newestFirst
    if (sort === 'highest' || sort === 'lowest') {
      if (a.score == null || b.score == null) {
        return Number(a.score == null) - Number(b.score == null) || newestFirst
      }
      return (sort === 'highest' ? b.score - a.score : a.score - b.score) || newestFirst
    }
    return newestFirst
  })

  return (
    <>
      <Card className="js-saved-list-controls">
        <label>
          Search
          <input type="search" placeholder={searchPlaceholder} value={search}
            onChange={event => setSearch(event.target.value)} />
        </label>
        <label>
          Status
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          Sort by
          <select value={sort} onChange={event => setSort(event.target.value)}>
            {Object.entries(sortOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </Card>
      {visible.length > 0 ? children(visible) : (
        <Card>
          <p role="status">No results match your search and status filter.</p>
          <div className="js-actions">
            <button type="button" className="js-button js-button--tint" onClick={() => {
              setSearch('')
              setStatus('')
            }}>Clear search and filter</button>
          </div>
        </Card>
      )}
    </>
  )
}
