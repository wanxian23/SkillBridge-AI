import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Field from '../../components/admin/Field'
import Button from '../../components/admin/Button'
import Icon from '../../components/admin/Icon'
import NotFoundNotice from '../../components/admin/NotFoundNotice'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import LoadNotice from '../../components/admin/LoadNotice'
import SkillPicker from '../../components/common/SkillPicker'
import useApiLoad from '../../hooks/useApiLoad'
import {
  createResource,
  errorMessage,
  errorStatus,
  getResource,
  listSkills,
  updateResource,
} from '../../services/adminApi'
import { DIFFICULTY_LEVELS, RESOURCE_STATUSES, RESOURCE_TYPES } from '../../data/learningOptions'
import { formatDuration, parseDuration } from '../../utils/duration'

const EMPTY = {
  title: '',
  description: '',
  url: '',
  skillIds: [],
  type: '',
  level: '',
  duration: '',
  // New resources stay inactive until the link and content have been reviewed.
  status: 'INACTIVE',
}

function toValues(resource) {
  return {
    title: resource.title,
    description: resource.description ?? '',
    url: resource.url,
    skillIds: resource.skills.map((skill) => skill.skillId),
    type: resource.type,
    level: resource.difficultyLevel,
    duration: formatDuration(resource.estimateDuration),
    status: resource.status,
  }
}

function validate(values) {
  const errors = {}
  if (!values.title.trim()) errors.title = 'Enter a resource title.'
  if (!values.description.trim()) errors.description = 'Enter a short description.'
  if (!values.url.trim()) {
    errors.url = 'Enter the link to the course or guide.'
  } else {
    try {
      const url = new URL(values.url.trim())
      if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('protocol')
    } catch {
      errors.url = 'Enter a full link that starts with https://'
    }
  }
  if (!values.skillIds.length) errors.skillIds = 'Select at least one skill.'
  if (!values.type) errors.type = 'Select a resource type.'
  if (!values.level) errors.level = 'Select a difficulty level.'
  if (!values.duration.trim()) {
    errors.duration = 'Enter the estimated duration, for example 2 hours.'
  } else if (parseDuration(values.duration) === null) {
    errors.duration = 'Enter a duration such as 3 hours 20 minutes, 2 hours, or 90 minutes.'
  }
  if (!values.status) errors.status = 'Select a status.'
  return errors
}

function ResourceForm({ resource, skills }) {
  const navigate = useNavigate()
  const isEditing = Boolean(resource)
  const [saved, setSaved] = useState(resource)
  const [values, setValues] = useState(() => (resource ? toValues(resource) : EMPTY))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [newSkills, setNewSkills] = useState({})

  const knownSkills = new Map([...skills, ...(saved?.skills ?? [])].map(skill => [skill.skillId, skill]))
  const skillOptions = [...knownSkills.values()].map((skill) => ({
    value: skill.skillId,
    name: skill.skillName,
    label: skill.skillCategory ? `${skill.skillName} (${skill.skillCategory})` : skill.skillName,
  }))
  skillOptions.push(...Object.entries(newSkills).map(([value, name]) => ({ value, name, label: `${name} (new)` })))

  function bind(name) {
    return {
      value: values[name],
      error: errors[name],
      onChange: (event) => {
        setValues((current) => ({ ...current, [name]: event.target.value }))
        if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
      },
    }
  }

  async function save() {
    if (saving) return
    const body = {
      title: values.title.trim(),
      description: values.description.trim(),
      url: values.url.trim(),
      type: values.type,
      difficultyLevel: values.level,
      estimateDuration: parseDuration(values.duration),
      status: values.status,
      skillIds: values.skillIds.filter(id => !Object.hasOwn(newSkills, id)),
      newSkillNames: values.skillIds.filter(id => Object.hasOwn(newSkills, id)).map(id => newSkills[id]),
    }

    setSaving(true)
    try {
      const result = isEditing
        ? await updateResource(saved.resourceId, body)
        : await createResource(body)
      setSaved(result)
      setNewSkills({})
      setValues(toValues(result))
      setDialog({ kind: isEditing ? 'updated' : 'created', title: result.title })
    } catch (error) {
      setDialog(
        errorStatus(error) === 400
          ? { kind: 'invalid', message: errorMessage(error) }
          : { kind: 'failed' },
      )
    } finally {
      setSaving(false)
    }
  }

  function changeSkills(skillIds) {
    setValues((current) => ({ ...current, skillIds }))
    setNewSkills(current => Object.fromEntries(Object.entries(current).filter(([id]) => skillIds.includes(id))))
    setErrors((current) => ({ ...current, skillIds: undefined }))
  }

  function addNewSkill(name) {
    const id = `new:${name.toLowerCase()}`
    setNewSkills(current => ({ ...current, [id]: name }))
    setValues(current => ({ ...current, skillIds: [...current.skillIds, id] }))
    setErrors(current => ({ ...current, skillIds: undefined }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (saving) return
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      setDialog({ kind: 'invalid' })
      return
    }
    if (isEditing) {
      setDialog({ kind: 'confirm' })
    } else {
      save()
    }
  }

  const closeDialog = () => setDialog(null)
  const toCatalogue = () => navigate('/admin/learning')

  return (
    <>
      <PageHeading
        title={isEditing ? 'Edit learning resource' : 'Add learning resource'}
        subtitle={isEditing ? 'Update the resource details, skills and availability.' : 'Add an external learning resource and link it to the skills it teaches.'}
      />
      <form onSubmit={handleSubmit} noValidate className="adm-form adm-resource-editor">
        <div className="adm-resource-editor-layout">
          <div className="adm-resource-editor-main">
            <Card title={<span className="adm-review-card-title"><Icon name="article" /> Resource details</span>}>
              <Field label="Resource title" required {...bind('title')} />
              <Field label="Resource URL" required type="url" inputMode="url" placeholder="https://" {...bind('url')} />
              <Field label="Description" as="textarea" required {...bind('description')} />
            </Card>
            <Card title={<span className="adm-review-card-title"><Icon name="checklist" /> Skills taught</span>}>
              <SkillPicker
                required
                options={skillOptions}
                onCreate={addNewSkill}
                selectedIds={values.skillIds}
                error={errors.skillIds}
                onChange={changeSkills}
              />
            </Card>
          </div>

          <Card title={<span className="adm-review-card-title"><Icon name="education" /> Learning settings</span>}>
            <Field
              label="Resource type"
              required
              as="select"
              placeholder="Select resource type"
              options={RESOURCE_TYPES}
              {...bind('type')}
            />
            <Field
              label="Difficulty level"
              required
              as="select"
              placeholder="Select difficulty"
              options={DIFFICULTY_LEVELS}
              {...bind('level')}
            />
            <Field
              label="Estimated duration"
              required
              placeholder="For example, 3 hours 20 minutes"
              {...bind('duration')}
            />
            <div className="adm-resource-editor-status">
              <Field label="Resource status" required as="select" options={RESOURCE_STATUSES} {...bind('status')} />
              <p>Only active resources are available for new roadmap recommendations.</p>
            </div>
          </Card>
        </div>

        <div className="adm-actions adm-resource-editor-actions">
          <Button to="/admin/learning" variant="outline">Cancel</Button>
          <Button type="submit" disabled={saving} icon="checklist" iconPosition="start">
            {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Save resource'}
          </Button>
        </div>
      </form>

      {dialog?.kind === 'confirm' && (
        <FeedbackDialog
          status="Confirm changes"
          title="Save changes to this resource?"
          message={`Your changes to “${saved.title}” will be saved in the learning catalogue.`}
          secondary={saving ? undefined : { label: 'Cancel', onClick: closeDialog }}
          primary={{
            label: saving ? 'Saving…' : 'Save changes',
            onClick: save,
            disabled: saving,
            keepOpen: true,
          }}
          onClose={saving ? undefined : closeDialog}
        />
      )}
      {dialog?.kind === 'created' && (
        <FeedbackDialog
          status="SUCCESS"
          title="Learning resource created"
          message="The new resource has been saved in the learning catalogue."
          secondary={{
            label: 'Add another resource',
            onClick: () => {
              setSaved(undefined)
              setValues(EMPTY)
              closeDialog()
            },
          }}
          primary={{ label: 'View catalogue', onClick: toCatalogue }}
          onClose={toCatalogue}
        />
      )}
      {dialog?.kind === 'updated' && (
        <FeedbackDialog
          status="SUCCESS"
          title="Learning resource updated"
          message={`${dialog.title} has been updated successfully.`}
          secondary={{ label: 'Continue editing', onClick: closeDialog }}
          primary={{ label: 'View catalogue', onClick: toCatalogue }}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'invalid' && (
        <FeedbackDialog
          tone="error"
          status="VALIDATION ERROR"
          title="Check the resource details"
          message={dialog.message ?? 'Complete the required fields before saving this resource.'}
          secondary={{ label: 'Back to editor', onClick: closeDialog }}
          primary={{ label: 'Review fields', onClick: closeDialog }}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'failed' && (
        <FeedbackDialog
          tone="error"
          status="SAVE FAILED"
          title="Resource could not be saved"
          message="Your changes were not saved. Keep the form open and retry."
          secondary={{ label: 'Back to editor', onClick: closeDialog }}
          primary={{
            label: 'Try again',
            onClick: () => {
              closeDialog()
              save()
            },
          }}
          onClose={closeDialog}
        />
      )}
    </>
  )
}

// Module-level so the loader reference stays stable. No id = new resource.
const loadResource = (id, signal) => (id ? getResource(id, signal) : Promise.resolve(null))

export default function ResourceEditorPage() {
  const { id } = useParams()
  const [reloadToken, setReloadToken] = useState(0)
  const resourceLoad = useApiLoad(loadResource, id, reloadToken)
  const skillsLoad = useApiLoad(listSkills, undefined, reloadToken)
  const title = id ? 'Edit learning resource' : 'Add learning resource'

  if (resourceLoad.status === 'error' && errorStatus(resourceLoad.error) === 404) {
    return <NotFoundNotice title={title} backTo="/admin/learning" backLabel="Back to catalogue" />
  }

  if (resourceLoad.status !== 'ready' || skillsLoad.status !== 'ready') {
    const failed = resourceLoad.status === 'error' || skillsLoad.status === 'error'
    return (
      <>
        <PageHeading title={title} />
        <LoadNotice
          status={failed ? 'error' : 'loading'}
          what="this resource"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      </>
    )
  }

  // key resets the form when switching between resources.
  return <ResourceForm key={id ?? 'new'} resource={resourceLoad.data ?? undefined} skills={skillsLoad.data} />
}
