import { useState } from 'react'
import PageHeading from '../../components/admin/PageHeading'
import SectionHeading from '../../components/admin/SectionHeading'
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
  { label: 'SKILL', width: '220fr' },
  { label: 'CATEGORY', width: '170fr' },
  { label: 'DESCRIPTION', width: '370fr' },
  { label: 'ACTIONS', width: '104px' },
]

const EMPTY = { skillName: '', skillCategory: '', skillDescription: '' }

export default function SkillCategoriesPage() {
  const [reloadToken, setReloadToken] = useState(0)
  const load = useApiLoad(listSkills, undefined, reloadToken)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [draft, setDraft] = useState(null)
  const [saveDialog, setSaveDialog] = useState(null)
  const [removal, setRemoval] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  function startEditing(skill = EMPTY) {
    setError('')
    setDraft(skill)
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
  const categories = [...new Set(skills.map((skill) => skill.skillCategory))]
  const activeFilter = categories.includes(filter) ? filter : ''
  const text = query.trim().toLowerCase()
  const shown = skills.filter((skill) =>
    (!activeFilter || skill.skillCategory === activeFilter) &&
    [skill.skillName, skill.skillCategory].some((value) => value.toLowerCase().includes(text)),
  )
  const rows = shown.map((skill) => ({
    key: skill.skillId,
    cells: [
      skill.skillName,
      skill.skillCategory,
      skill.skillDescription,
      <div className="adm-table-actions">
        <TableAction label="Edit skill" disabled={Boolean(draft)} onClick={() => startEditing(skill)} />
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
      <PageHeading title="Manage skills" subtitle="Maintain the shared skills used across SkillBridge AI." />
      <SectionHeading
        title="Skill catalogue"
        subtitle={`${shown.length} of ${skills.length} skills shown`}
        action={<Button disabled={Boolean(draft)} onClick={() => startEditing()}>Add skill</Button>}
      />
      {draft && (
        <Card title={draft.skillId ? 'Edit skill' : 'Add skill'}>
          <form className="adm-form" onSubmit={handleSubmit}>
            <div className="adm-form-row">
              <Field label="Skill name" required maxLength={200} autoFocus {...bind('skillName')} />
              <Field label="Category" required maxLength={100} {...bind('skillCategory')} />
            </div>
            <Field label="Description" required as="textarea" maxLength={500} {...bind('skillDescription')} />
            {error && <p role="alert" className="adm-field-error">{error}</p>}
            <div className="adm-actions">
              <Button type="submit" disabled={pending}>
                {pending ? 'Saving…' : draft.skillId ? 'Save changes' : 'Save skill'}
              </Button>
              <Button variant="tint" disabled={pending} onClick={() => setDraft(null)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}
      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="Search by skill name or category"
        filter={activeFilter}
        onFilterChange={setFilter}
        filterOptions={[{ value: '', label: 'All categories' }, ...categories]}
      />
      <ManagementTable columns={COLUMNS} rows={rows} divided emptyMessage={skills.length ? undefined : 'No skills yet.'} />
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
