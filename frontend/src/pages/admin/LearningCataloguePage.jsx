import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import SectionHeading from '../../components/admin/SectionHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { listResources } from '../../services/adminApi'
import { levelLabel, typeLabel } from '../../data/learningOptions'
import { formatDuration } from '../../utils/duration'

const COLUMNS = [
  { label: 'RESOURCE', width: '350fr' },
  { label: 'SKILL', width: '180fr' },
  { label: 'LEVEL / DURATION', width: '280fr' },
  { label: 'ACTION', width: '204fr' },
]

const skillNames = (resource) => resource.skills.map((skill) => skill.skillName)

export default function LearningCataloguePage() {
  const [reloadToken, setReloadToken] = useState(0)
  const load = useApiLoad(listResources, undefined, reloadToken)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  if (load.status !== 'ready') {
    return (
      <>
        <PageHeading
          title="Maintain learning resources"
          subtitle="Manage external courses, skill tags and the resources available for role-based recommendations."
        />
        <LoadNotice
          status={load.status}
          what="the learning catalogue"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      </>
    )
  }

  const resources = load.data
  const skills = [...new Set(resources.flatMap(skillNames))].sort()
  const filterOptions = [{ value: 'all', label: 'All skills' }, ...skills]

  const text = query.trim().toLowerCase()
  const shown = resources.filter(
    (resource) =>
      (filter === 'all' || skillNames(resource).includes(filter)) &&
      (!text ||
        resource.title.toLowerCase().includes(text) ||
        skillNames(resource).some((name) => name.toLowerCase().includes(text))),
  )

  const rows = shown.map((resource) => ({
    key: resource.resourceId,
    cells: [
      <>
        {resource.title}
        <span className="adm-cell-sub">
          {typeLabel(resource.type)}
          {resource.status === 'INACTIVE' ? ' · Inactive' : ''}
        </span>
      </>,
      skillNames(resource).join(', '),
      [levelLabel(resource.difficultyLevel), formatDuration(resource.estimateDuration)]
        .filter(Boolean)
        .join(' · '),
      <Button to={`/admin/learning/${resource.resourceId}/edit`} variant="tint">
        Edit resource
      </Button>,
    ],
  }))

  return (
    <>
      <PageHeading
        title="Maintain learning resources"
        subtitle="Manage external courses, skill tags and the resources available for role-based recommendations."
      />
      <SectionHeading
        title="Resource catalogue"
        subtitle={`${shown.length} of ${resources.length} resources shown`}
        action={
          <Button to="/admin/learning/new" style={{ width: 220 }}>
            Add resource
          </Button>
        }
      />
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="Search by resource title or skill"
        filter={filter}
        onFilterChange={setFilter}
        filterOptions={filterOptions}
      />
      <ManagementTable columns={COLUMNS} rows={rows} />
      <Card title="Keep recommendations useful" tone="tint" compact>
        <p>
          Check the external link, associated skill, difficulty and estimated duration before making
          a resource active.
        </p>
        <div>
          <Button to="/admin/learning/skills" variant="outline" style={{ width: 200 }}>
            Skill categories
          </Button>
        </div>
      </Card>
    </>
  )
}
