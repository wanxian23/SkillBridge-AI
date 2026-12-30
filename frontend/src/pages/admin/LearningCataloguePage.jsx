import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import ManagementOverview from '../../components/admin/ManagementOverview'
import Icon from '../../components/admin/Icon'
import Button from '../../components/admin/Button'
import TableAction from '../../components/admin/TableAction'
import LoadNotice from '../../components/admin/LoadNotice'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import useApiLoad from '../../hooks/useApiLoad'
import { deleteResource, listResourceDemand, listResources } from '../../services/adminApi'
import { levelLabel, typeLabel } from '../../data/learningOptions'
import { formatDuration } from '../../utils/duration'

const COLUMNS = [
  { label: 'Resource', width: 'minmax(0, 1.6fr)' },
  { label: 'Skills', width: 'minmax(0, 1.15fr)' },
  { label: 'Level / Duration', width: 'minmax(116px, 0.75fr)' },
  { label: 'Actions', width: '104px' },
]

const skillNames = (resource) => resource.skills.map((skill) => skill.skillName)
const RESOURCE_ICONS = {
  ARTICLE: 'article',
  VIDEO: 'video',
  COURSE: 'education',
  DOCUMENTATION: 'book',
}
const DEMAND_COLUMNS = [
  { label: 'Skill', width: '2fr' },
  { label: 'Job Seekers Waiting', width: '1fr' },
  { label: 'Waiting Since', width: '1fr' },
]
const demandDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'UTC' })

function ResourceDemandOverview({ rows }) {
  const oldest = rows.reduce((date, { waitingSince }) =>
    waitingSince && (!date || waitingSince < date) ? waitingSince : date, null)
  const topSkills = [...rows].sort((a, b) => b.seekerCount - a.seekerCount || a.skillName.localeCompare(b.skillName)).slice(0, 5)

  return (
    <ManagementOverview
      title="Learning resource demand overview"
      subtitle="Skills in current learning roadmaps that have no active resource."
      metrics={[
        { label: 'Skills awaiting resources', value: rows.length },
        { label: 'Oldest waiting date', value: oldest ? demandDate.format(new Date(oldest)) : '—' },
      ]}
      chartTitle={rows.length > 5 ? 'Job seekers waiting by skill (top 5)' : 'Job seekers waiting by skill'}
      bars={topSkills.map(skill => ({ key: skill.skillId, label: skill.skillName, value: skill.seekerCount }))}
      emptyMessage="No skills are waiting for a learning resource."
    />
  )
}

export default function LearningCataloguePage() {
  const [reloadToken, setReloadToken] = useState(0)
  const [params] = useSearchParams()
  const [view, setView] = useState(() => params.get('view') === 'demand' ? 'demand' : 'catalogue')
  const load = useApiLoad(listResources, undefined, reloadToken)
  const demand = useApiLoad(listResourceDemand, undefined, reloadToken)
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

  const resources = load.data ?? []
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
      <div className="adm-resource-identity">
        <span className="adm-resource-icon"><Icon name={RESOURCE_ICONS[resource.type] ?? 'checklist'} /></span>
        <div className="adm-resource-name">
          <strong>{resource.title}</strong>
          <div className="adm-resource-meta">
            <span>{typeLabel(resource.type)}</span>
            {resource.status === 'INACTIVE' && <span className="adm-resource-inactive">Inactive</span>}
          </div>
        </div>
      </div>,
      <div className="adm-resource-skills">
        <span className="adm-resource-skills-label">Skills</span>
        {resource.skills.length ? (
          <ul>{resource.skills.map((skill) => <li key={skill.skillId ?? skill.skillName}>{skill.skillName}</li>)}</ul>
        ) : <span>No skills linked</span>}
      </div>,
      <div className="adm-resource-level">
        <span>{levelLabel(resource.difficultyLevel) || 'Level not specified'}</span>
        <span className="adm-cell-sub">{formatDuration(resource.estimateDuration) || 'Duration not specified'}</span>
      </div>,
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
        action={
          <div className="adm-actions">
            <Button to="/admin/skills" variant="tint">Manage skills</Button>
            <Button to="/admin/learning/new">Add resource</Button>
          </div>
        }
      />
      {demand.status === 'ready' ? (
        <ResourceDemandOverview rows={demand.data} />
      ) : (
        <LoadNotice status={demand.status} error={demand.error} what="resource demand"
          onRetry={() => setReloadToken((n) => n + 1)} />
      )}
      <div className="adm-catalogue-views" role="group" aria-label="Learning catalogue views">
        <button type="button" aria-pressed={view === 'catalogue'} onClick={() => setView('catalogue')}>
          Resource Catalogue
        </button>
        <button type="button" aria-pressed={view === 'demand'} onClick={() => setView('demand')}>
          Resources Needed
          {demand.status === 'ready' && <span>{demand.data.length}</span>}
        </button>
      </div>
      {view === 'demand' && demand.status === 'ready' && (
        <div className="adm-resource-demand">
          <ManagementTable
            title="Resources Needed"
            subtitle="Skills in job seekers’ learning roadmaps that have no active resource."
            columns={DEMAND_COLUMNS}
            rows={demand.data.map(({ skillId, skillName, seekerCount, waitingSince }) => ({
              key: skillId,
              cells: [skillName, seekerCount, waitingSince
                ? <time dateTime={waitingSince}>{demandDate.format(new Date(waitingSince))}</time>
                : '—'],
            }))}
            emptyMessage="All skills in current learning roadmaps have an active resource."
            divided
          />
        </div>
      )}
      {view === 'catalogue' && (load.status === 'ready' ? (
        <>
          <SearchFilterBar
            query={query}
            onQueryChange={setQuery}
            searchPlaceholder="Search by resource title or skill"
            filter={activeFilter}
            onFilterChange={setFilter}
            filterOptions={filterOptions}
          />
          <ManagementTable className="adm-resource-catalogue" title="Resource catalogue"
            subtitle={`${shown.length} of ${resources.length} resources shown`}
            columns={COLUMNS} rows={rows} divided
            emptyMessage={resources.length ? undefined : 'No learning resources have been added yet.'} />
        </>
      ) : (
        <LoadNotice status={load.status} error={load.error} what="the learning catalogue"
          onRetry={() => setReloadToken((n) => n + 1)} />
      ))}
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
    </>
  )
}
