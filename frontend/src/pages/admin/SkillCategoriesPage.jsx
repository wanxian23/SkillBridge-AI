import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import SectionHeading from '../../components/admin/SectionHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { listSkillCategories } from '../../services/adminApi'

const COLUMNS = [
  { label: 'CATEGORY', width: '350fr' },
  { label: 'ASSOCIATED SKILLS', width: '664fr' },
]

const skillNames = (category) => category.skills.map((skill) => skill.skillName)

export default function SkillCategoriesPage() {
  const [reloadToken, setReloadToken] = useState(0)
  const load = useApiLoad(listSkillCategories, undefined, reloadToken)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  if (load.status !== 'ready') {
    return (
      <>
        <PageHeading title="Manage skill categories" subtitle="Keep skill tags consistent across the catalogue." />
        <LoadNotice
          status={load.status}
          what="skill categories"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      </>
    )
  }

  const categories = load.data
  const filterOptions = [
    { value: 'all', label: 'All categories' },
    ...categories.map((category) => category.name),
  ]

  const text = query.trim().toLowerCase()
  const shown = categories.filter(
    (category) =>
      (filter === 'all' || category.name === filter) &&
      (!text ||
        category.name.toLowerCase().includes(text) ||
        skillNames(category).some((name) => name.toLowerCase().includes(text))),
  )

  const rows = shown.map((category) => ({
    key: category.name,
    cells: [category.name, skillNames(category).join(', ')],
  }))

  return (
    <>
      <PageHeading
        title="Manage skill categories"
        subtitle="Keep skill tags consistent across the catalogue."
      />
      <SectionHeading
        title="Skill taxonomy"
        subtitle={`${shown.length} ${shown.length === 1 ? 'category' : 'categories'} shown`}
      />
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="Search category or skill"
        filter={filter}
        onFilterChange={setFilter}
        filterOptions={filterOptions}
      />
      <ManagementTable columns={COLUMNS} rows={rows} />
      <Card title="Use consistent skill labels" tone="tint" compact>
        <p>
          Review similar names before adding skills. Keep categories meaningful so recruiters and
          job seekers can recognise the same skills.
        </p>
      </Card>
      <div>
        <Button to="/admin/learning" style={{ width: 220 }}>
          Back to catalogue
        </Button>
      </div>
    </>
  )
}
