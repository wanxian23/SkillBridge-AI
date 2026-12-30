import { useCallback, useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import ManagementTable from '../../components/admin/ManagementTable'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import TableAction from '../../components/admin/TableAction'
import Field from '../../components/admin/Field'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import LoadNotice from '../../components/admin/LoadNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { createSkill, deleteSkill, errorMessage, listSkills, updateSkill } from '../../services/adminApi'

const COLUMNS = [
  { label: 'Skill', width: 'minmax(0, 1fr)' },
  { label: 'Category', width: 'minmax(126px, 0.85fr)' },
  { label: 'Description', width: 'minmax(0, 1.55fr)' },
  { label: 'Actions', width: '104px' },
]

const EMPTY = { skillName: '', skillCategory: '', skillDescription: '' }
const userAddedCategories = new Set(['recruiter defined', 'job seeker defined'])
const skillSource = (skill) => skill.skillCategory?.trim().toLowerCase()
const isUserAdded = (skill) => userAddedCategories.has(skillSource(skill))
const sourceOptions = [
  { value: '', label: 'All sources' },
  { value: 'recruiter defined', label: 'Recruiter-added' },
  { value: 'job seeker defined', label: 'Job seeker-added' },
]

export default function SkillCategoriesPage() {
  const [reloadToken, setReloadToken] = useState(0)
  const load = useApiLoad(listSkills, undefined, reloadToken)
  const [query, setQuery] = useState('')
  const [view, setView] = useState('all')
  const [filter, setFilter] = useState('')
  const [source, setSource] = useState('')
  const [draft, setDraft] = useState(null)
  const [saveDialog, setSaveDialog] = useState(null)
  const [removal, setRemoval] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const focusEditor = useCallback((form) => {
    if (!form) return
    form.elements.namedItem('skillName')?.focus({ preventScroll: true })
    form.closest('.adm-skill-editor')?.scrollIntoView({ block: 'nearest' })
  }, [])

  function startEditing(skill = EMPTY) {
    setError('')
    setDraft({ ...EMPTY, ...skill, skillDescription: skill.skillDescription ?? '' })
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (pending) return
    const body = {
      skillName: draft.skillName.trim(),
      skillCategory: draft.skillCategory.trim(),
      skillDescription: draft.skillDescription.trim(),
    }
    if (Object.values(body).some((value) => !value)) {
      setError('Enter a skill name, category, and description.')
      return
    }
    setError('')
    if (draft.skillId) {
      setSaveDialog({ kind: 'confirm', body })
    } else {
      void save(body)
    }
  }

  async function save(body) {
    if (pending) return
    setPending(true)
    setError('')
    try {
      const saved = draft.skillId
        ? await updateSkill(draft.skillId, body)
        : await createSkill(body)
      setSaveDialog({ kind: draft.skillId ? 'updated' : 'added', name: saved.skillName })
      setDraft(null)
      setQuery('')
      setFilter('')
    } catch (failure) {
      setSaveDialog(null)
      setError(errorMessage(failure))
    } finally {
      setPending(false)
    }
  }

  function closeResult() {
    setSaveDialog(null)
    setReloadToken((n) => n + 1)
  }

  async function remove() {
    if (pending) return
    setPending(true)
    try {
      await deleteSkill(removal.skill.skillId)
      setSaveDialog({ kind: 'removed', name: removal.skill.skillName })
      setRemoval(null)
    } catch (failure) {
      setRemoval({ ...removal, error: errorMessage(failure) })
    } finally {
      setPending(false)
    }
  }

  function bind(name) {
    return {
      value: draft[name],
      onChange: (event) => setDraft({ ...draft, [name]: event.target.value }),
      disabled: pending,
    }
  }

  if (load.status !== 'ready') {
    return (
      <>
        <PageHeading title="Manage skills" />
        <LoadNotice status={load.status} what="skills" onRetry={() => setReloadToken((n) => n + 1)} />
      </>
    )
  }

  const skills = load.data
  const userAdded = skills.filter(isUserAdded)
  const isUserAddedView = view === 'user-added'
  const visibleSkills = isUserAddedView ? userAdded : skills
  const categories = [...new Set(skills.map((skill) => skill.skillCategory))]
  const activeFilter = categories.includes(filter) ? filter : ''
  const text = query.trim().toLowerCase()
  const shown = visibleSkills.filter((skill) =>
    (isUserAddedView ? !source || skillSource(skill) === source : !activeFilter || skill.skillCategory === activeFilter) &&
    (!text || [skill.skillName, skill.skillCategory].some((value) => value?.toLowerCase().includes(text))),
  )
  const rows = shown.map((skill) => ({
    key: skill.skillId,
    cells: [
      <strong className="adm-skill-catalogue-name">{skill.skillName}</strong>,
      <span className="adm-skill-category-tag" data-user-added={isUserAdded(skill)}>
        {skill.skillCategory || 'Uncategorized'}
      </span>,
      <p className="adm-skill-catalogue-description">{skill.skillDescription || 'No description provided'}</p>,
      <div className="adm-table-actions">
        <TableAction label="Edit skill" disabled={pending} onClick={() => startEditing(skill)} />
        <TableAction
          label="Remove skill"
          destructive
          disabled={Boolean(draft)}
          onClick={() => setRemoval({ skill })}
        />
      </div>,
    ],
  }))

  return (
    <>
      <PageHeading title="Manage skills" subtitle="Maintain the shared skills used across SkillBridge AI."
        action={<Button disabled={Boolean(draft)} onClick={() => startEditing()}>Add skill</Button>}
      />
      <div className="adm-catalogue-views" role="group" aria-label="Skill catalogue views">
        <button type="button" aria-pressed={!isUserAddedView} onClick={() => setView('all')}>
          All Skills
        </button>
        <button type="button" aria-pressed={isUserAddedView} onClick={() => setView('user-added')}>
          User-Added Skills <span>{userAdded.length}</span>
        </button>
      </div>
      {draft && (
        <Card title={draft.skillId ? 'Edit skill' : 'Add skill'} className="adm-skill-editor">
          <form key={draft.skillId ?? 'new'} ref={focusEditor} className="adm-form" onSubmit={handleSubmit}>
            <div className="adm-form-row">
              <Field label="Skill name" name="skillName" required maxLength={200} {...bind('skillName')} />
              <Field label="Category" required maxLength={100} {...bind('skillCategory')} />
            </div>
            <Field label="Description" required as="textarea" maxLength={500} {...bind('skillDescription')} />
            {error && <p role="alert" className="adm-field-error">{error}</p>}
            <div className="adm-actions adm-skill-editor-actions">
              <Button variant="outline" disabled={pending} onClick={() => setDraft(null)}>Cancel</Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Saving…' : draft.skillId ? 'Save changes' : 'Save skill'}
              </Button>
            </div>
          </form>
        </Card>
      )}
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="Search by skill name or category"
        filter={isUserAddedView ? source : activeFilter}
        onFilterChange={isUserAddedView ? setSource : setFilter}
        filterLabel={isUserAddedView ? 'Source' : 'Category'}
        filterOptions={isUserAddedView ? sourceOptions : [{ value: '', label: 'All categories' }, ...categories]}
      />
      <ManagementTable className="adm-skill-catalogue" title={isUserAddedView ? 'User-Added Skills' : 'Skill catalogue'}
        subtitle={`${shown.length} of ${visibleSkills.length} skills shown`}
        columns={COLUMNS} rows={rows} divided
        emptyMessage={visibleSkills.length ? undefined : isUserAddedView ? 'No user-added skills to categorize.' : 'No skills yet.'} />
      {saveDialog?.kind === 'confirm' && (
        <FeedbackDialog
          status="Confirm changes"
          title="Save changes to this skill?"
          message={`The changes to “${saveDialog.body.skillName}” will apply wherever this skill is used.`}
          primary={{
            label: pending ? 'Saving…' : 'Save changes',
            onClick: () => save(saveDialog.body),
            disabled: pending,
            keepOpen: true,
          }}
          secondary={pending ? undefined : { label: 'Cancel', onClick: () => setSaveDialog(null) }}
          onClose={pending ? undefined : () => setSaveDialog(null)}
        />
      )}
      {saveDialog && saveDialog.kind !== 'confirm' && (
        <FeedbackDialog
          status="Success"
          title={`Skill ${saveDialog.kind}`}
          message={`“${saveDialog.name}” was ${saveDialog.kind} successfully.`}
          primary={{ label: 'Done', onClick: closeResult }}
          onClose={closeResult}
        />
      )}
      {removal && (
        <FeedbackDialog
          key={removal.error ? 'failed' : 'confirm'}
          tone="error"
          status={removal.error ? 'Removal failed' : 'Permanent action'}
          title={removal.error ? 'Skill could not be removed' : 'Remove this skill?'}
          message={removal.error || `“${removal.skill.skillName}” will be permanently removed from the skill catalogue.`}
          primary={removal.error
            ? { label: 'Done', onClick: () => setRemoval(null) }
            : { label: pending ? 'Removing…' : 'Remove skill', onClick: remove, danger: true, keepOpen: true, disabled: pending }}
          secondary={!pending && !removal.error ? { label: 'Cancel', onClick: () => setRemoval(null) } : undefined}
          onClose={pending ? undefined : () => setRemoval(null)}
        />
      )}
    </>
  )
}
