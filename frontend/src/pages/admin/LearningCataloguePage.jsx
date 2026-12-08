import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import SectionHeading from '../../components/admin/SectionHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import TableAction from '../../components/admin/TableAction'
import LoadNotice from '../../components/admin/LoadNotice'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import useApiLoad from '../../hooks/useApiLoad'
import { deleteResource, listResources } from '../../services/adminApi'
import { levelLabel, typeLabel } from '../../data/learningOptions'
import { formatDuration } from '../../utils/duration'

const COLUMNS = [
  { label: 'RESOURCE', width: '350fr' },
  { label: 'SKILLS', width: '180fr' },
  { label: 'LEVEL / DURATION', width: '280fr' },
  { label: 'ACTIONS', width: '104px' },
]

const skillNames = (resource) => resource.skills.map((skill) => skill.skillName)

export default function LearningCataloguePage() {
  const [reloadToken, setReloadToken] = useState(0)
  const load = useApiLoad(listResources, undefined, reloadToken)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [deletion, setDeletion] = useState(null)

  async function confirmDelete() {
    if (deletion.pending) return
    setDeletion({ ...deletion, pending: true, failed: false })
    try {
      await deleteResource(deletion.resource.resourceId)
      setDeletion({ resource: deletion.resource, succeeded: true })
    } catch {
      setDeletion({ ...deletion, pending: false, failed: true })
    }
  }

  function cancelDelete() {
    setDeletion(null)
    if (deletion.succeeded) setReloadToken((n) => n + 1)
  }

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
  const activeFilter = skills.includes(filter) ? filter : 'all'
  const filterOptions = [{ value: 'all', label: 'All skills' }, ...skills]

  const text = query.trim().toLowerCase()
  const shown = resources.filter(
    (resource) =>
      (activeFilter === 'all' || skillNames(resource).includes(activeFilter)) &&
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
      <div className="adm-table-actions">
        <TableAction label="Edit resource" to={`/admin/learning/${resource.resourceId}/edit`} />
        <TableAction label="Delete resource" destructive onClick={() => setDeletion({ resource })} />
      </div>,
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
        filter={activeFilter}
        onFilterChange={setFilter}
        filterOptions={filterOptions}
      />
      <ManagementTable columns={COLUMNS} rows={rows} divided />
      {deletion?.succeeded && (
        <FeedbackDialog
          status="Success"
          title="Learning resource deleted"
          message={`“${deletion.resource.title}” was removed from the learning catalogue.`}
          primary={{ label: 'Done', onClick: cancelDelete }}
          onClose={cancelDelete}
        />
      )}
      {deletion && !deletion.succeeded && (
        <FeedbackDialog
          tone="error"
          status={deletion.failed ? 'DELETE FAILED' : 'PERMANENT ACTION'}
          title={deletion.failed ? 'Resource could not be deleted' : 'Delete learning resource?'}
          message={deletion.failed
            ? `Could not delete “${deletion.resource.title}”. Try again.`
            : `“${deletion.resource.title}” will be removed from the catalogue and any learning roadmaps that use it.`}
          secondary={deletion.pending ? undefined : { label: 'Cancel', onClick: cancelDelete }}
          primary={{
            label: deletion.pending ? 'Deleting…' : 'Delete resource',
            onClick: confirmDelete,
            disabled: deletion.pending,
            danger: true,
            keepOpen: true,
          }}
          onClose={deletion.pending ? undefined : cancelDelete}
        />
      )}
      <Card title="Keep recommendations useful" tone="tint" compact>
        <p>
          Check the external link, associated skill, difficulty and estimated duration before making
          a resource active.
        </p>
        <div>
          <Button to="/admin/skills" variant="outline" style={{ width: 200 }}>
            Manage skills
          </Button>
        </div>
      </Card>
    </>
  )
}
