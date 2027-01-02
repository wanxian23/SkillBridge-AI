import { useEffect, useId, useState } from 'react'
import { Button, SideIcon } from '../HrShared'
import RecruitmentPageNav from '../RecruitmentPageNav'
import AuthMessage from '../../../components/auth/AuthMessage'
import VacancyDeactivationNotice from '../../../components/VacancyDeactivationNotice'
import trashIcon from '../../../assets/icons/trash.svg'
import editIcon from '../../../assets/icons/pencil-square.svg'
import applicantsIcon from '../../../assets/icons/person.svg'
import viewIcon from '../../../assets/icons/eye.svg'
import useApiLoad from '../../../hooks/useApiLoad'
import { fieldsOfStudy } from '../../../data/fieldsOfStudy'
import '../../../styles/skillPicker.css'
import '../../../styles/hr-applications.css'
import '../../../styles/hr-vacancy-detail.css'
import '../../../styles/hr-vacancy-edit.css'
import {
  getRecruiterVacancies,
  getRecruiterVacancy,
  listVacancySkills,
  saveRecruiterVacancy,
  deleteRecruiterVacancy,
  recruiterVacancyStatus,
  recruiterVacancyStatuses as vacancyStatusLabels,
  vacancyApiError,
} from '../../../services/recruiterVacancies'

const initialVacancy = {
  title: '',
  category: '',
  description: '',
  location: '',
  employmentType: '',
  salaryMin: '',
  salaryMax: '',
  qualificationRequirement: '',
  experienceType: 'NONE',
  experienceRequirement: '',
  careerLevel: '',
  minimumExperienceMonths: '',
  acceptsInternshipExperience: true,
  minimumQualificationLevel: '',
  acceptedFields: '',
  acceptsEquivalentQualification: true,
  acceptsProjectEvidence: true,
  closingDate: '',
  aiAssistLowMatch: false,
  resultResponseDays: 14,
  noUpdateOutcome: 'STILL_IN_REVIEW',
  status: 'DRAFT',
  skills: [],
}

const experienceLabels = { NONE: 'No experience required', PREFERRED: 'Experience preferred', REQUIRED: 'Experience required' }
const salaryFormat = new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR', maximumFractionDigits: 2 })

function errorMessage(error) {
  return error.response?.data?.message || 'Could not load vacancies. Please try again.'
}

function displayDate(date) {
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function vacancyFromApi(vacancy) {
  return {
    title: vacancy.title,
    category: vacancy.category,
    description: vacancy.description,
    location: vacancy.location,
    employmentType: vacancy.employmentType,
    salaryMin: String(vacancy.salaryMin ?? ''),
    salaryMax: String(vacancy.salaryMax ?? ''),
    qualificationRequirement: vacancy.qualificationRequirement || '',
    experienceType: vacancy.experienceType,
    experienceRequirement: vacancy.experienceRequirement || '',
    careerLevel: vacancy.careerLevel,
    minimumExperienceMonths: vacancy.minimumExperienceMonths ?? '',
    acceptsInternshipExperience: vacancy.acceptsInternshipExperience,
    minimumQualificationLevel: vacancy.minimumQualificationLevel,
    acceptedFields: vacancy.acceptedFields,
    acceptsEquivalentQualification: vacancy.acceptsEquivalentQualification,
    acceptsProjectEvidence: vacancy.acceptsProjectEvidence,
    closingDate: vacancy.closingDate,
    aiAssistLowMatch: Boolean(vacancy.aiAssistLowMatch),
    resultResponseDays: vacancy.resultResponseDays ?? 14,
    noUpdateOutcome: vacancy.noUpdateOutcome || 'STILL_IN_REVIEW',
    status: vacancy.status,
    skills: vacancy.skills || [],
  }
}

function VacancyAction({ label, icon, onClick, disabled, disabledHint, destructive }) {
  return (
    <span className="hr-vacancy-action">
      <button type="button" className={destructive ? 'hr-delete-vacancy' : undefined}
        aria-label={label} disabled={disabled} onClick={onClick}>
        <span className="hr-remove-skill-icon" aria-hidden="true" style={{ '--icon-url': `url("${icon}")` }} />
      </button>
      <span className="hr-remove-skill-hint" aria-hidden="true">
        {disabled && disabledHint ? disabledHint : label}
      </span>
    </span>
  )
}

export function VacancyListPage({ go, search, setSearch, vacancyFilter, setVacancyFilter }) {
  const [vacancies, setVacancies] = useState([])
  const [vacancyView, setVacancyView] = useState('PUBLISHED')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [vacancyToDelete, setVacancyToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteResult, setDeleteResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getRecruiterVacancies(controller.signal)
      .then(
        setVacancies,
        loadError => {
          if (!controller.signal.aborted) {
            setError(errorMessage(loadError))
          }
        },
      )
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  const listedVacancies = vacancies.map(vacancy => ({ ...vacancy, displayStatus: recruiterVacancyStatus(vacancy) }))
  const filteredVacancies = listedVacancies.filter(vacancy => {
    const query = search.toLowerCase()
    const searchText = `${vacancy.title} ${vacancy.location}`.toLowerCase()
    const matchesSearch = searchText.includes(query)
    const matchesStatus = vacancyView === 'ALL'
      ? vacancyFilter === 'All statuses' || vacancy.displayStatus === vacancyFilter.toUpperCase().replaceAll(' ', '_')
      : vacancy.displayStatus === vacancyView
    return matchesSearch && matchesStatus
  })
  const publishedCount = listedVacancies.filter(vacancy => vacancy.displayStatus === 'PUBLISHED').length
  const closedCount = listedVacancies.filter(vacancy => vacancy.displayStatus === 'CLOSED').length
  const draftCount = vacancies.filter(vacancy => vacancy.status === 'DRAFT').length

  async function handleDelete() {
    const vacancy = vacancyToDelete
    if (!vacancy || vacancy.applicationCount > 0 || deleting) return

    setDeleting(true)
    try {
      await deleteRecruiterVacancy(vacancy.id)
      setVacancies(current => current.filter(item => item.id !== vacancy.id))
      setDeleteResult({ message: `“${vacancy.title}” was deleted.` })
    } catch (deleteError) {
      setDeleteResult({ message: vacancyApiError(deleteError), failed: true })
    } finally {
      setVacancyToDelete(null)
      setDeleting(false)
    }
  }

  return (
    <div className="hr-vacancies-ui">
      <header className="hr-app-heading">
        <div>
          <h1>Manage vacancies</h1>
          <p>Manage your roles, requirements and applications.</p>
        </div>
        <Button onClick={() => go('vacancy/new')}>Create vacancy</Button>
      </header>
      <RecruitmentPageNav type="vacancies" />

      <div className="adm-catalogue-views adm-management-list-views hr-app-views" role="group" aria-label="Vacancy views">
        <button type="button" aria-pressed={vacancyView === 'PUBLISHED'} onClick={() => setVacancyView('PUBLISHED')}>
          Published <span>{publishedCount}</span>
        </button>
        <button type="button" aria-pressed={vacancyView === 'CLOSED'} onClick={() => setVacancyView('CLOSED')}>
          Closed <span>{closedCount}</span>
        </button>
        <button type="button" aria-pressed={vacancyView === 'ALL'} onClick={() => setVacancyView('ALL')}>All Vacancies</button>
      </div>
      <div className="hr-list-filter-panel hr-app-list-filters" role="group" aria-label="Vacancy filters">
        <label className="hr-app-filter">
          <span>Search vacancies</span>
          <input
            type="search"
            placeholder="Search by job title or location"
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </label>
        {vacancyView === 'ALL' && <label className="hr-app-filter">
          <span>Vacancy status</span>
          <select
            value={vacancyFilter}
            onChange={event => setVacancyFilter(event.target.value)}
          >
            <option>All statuses</option>
            <option>Published</option>
            <option>Closed</option>
            <option>Draft</option>
            <option>Under review</option>
            <option>Inactive</option>
          </select>
        </label>}
      </div>

      {error && <p className="hr-form-error" role="alert">{error}</p>}
      <section className="hr-card hr-vacancies-list" aria-labelledby="hr-vacancies-list-title">
        <header className="hr-vacancy-list-heading">
          <h2 id="hr-vacancies-list-title">Your vacancies</h2>
          <p>{publishedCount} published · {closedCount} closed · {draftCount} {draftCount === 1 ? 'draft' : 'drafts'}</p>
        </header>
        <div className="hr-vacancies-head">
          <strong>Vacancy</strong>
          <strong>Status</strong>
          <strong>Applications</strong>
          <strong>Actions</strong>
        </div>
        {loading ? (
          <p className="hr-vacancy-empty">Loading vacancies…</p>
        ) : filteredVacancies.length === 0 ? (
          <p className="hr-vacancy-empty">
            {error ? 'Vacancies could not be loaded.' : 'No vacancies match your search.'}
          </p>
        ) : filteredVacancies.map(vacancy => (
          <div className="hr-vacancy-row" key={vacancy.id}>
            <div className="hr-vacancy-role">
              <strong>{vacancy.title}</strong>
              <span>{[vacancy.location, vacancy.employmentType].filter(Boolean).join(' · ')}</span>
              <small>
                {vacancy.status === 'UNDER_REVIEW' ? 'An administrator is reviewing a report'
                  : vacancy.status === 'INACTIVE' ? 'Deactivated by an administrator' : vacancy.status === 'DRAFT'
                  ? 'Complete requirements before publishing'
                  : `${vacancy.displayStatus === 'CLOSED' ? 'Closed' : 'Closing'} ${displayDate(vacancy.closingDate)}`}
              </small>
            </div>
            <strong className="hr-vacancy-status" data-vacancy-status={vacancy.displayStatus}>
              {vacancyStatusLabels[vacancy.displayStatus]}
            </strong>
            <span className="hr-vacancy-apps">
              {vacancy.status === 'DRAFT' ? 'Not published'
                : <><strong>{vacancy.applicationCount}</strong> {vacancy.applicationCount === 1 ? 'applicant' : 'applicants'}</>}
            </span>
            <div className="hr-vacancy-actions">
              <VacancyAction icon={viewIcon} label="View vacancy"
                onClick={() => go(`vacancy/view/${encodeURIComponent(vacancy.id)}`)} />
              <VacancyAction icon={editIcon} label={vacancy.status === 'DRAFT' ? 'Continue draft' : 'Edit vacancy'}
                disabled={['INACTIVE', 'UNDER_REVIEW'].includes(vacancy.status)} disabledHint="Vacancy moderation prevents editing"
                onClick={() => go(`vacancy/edit/${vacancy.id}`)} />
              {vacancy.status !== 'DRAFT' && (
                  <VacancyAction icon={applicantsIcon} label="View applicants"
                    onClick={() => go(`applicants/all?vacancyId=${encodeURIComponent(vacancy.id)}`)} />
              )}
              <VacancyAction icon={trashIcon} label="Delete vacancy" destructive
                disabled={vacancy.applicationCount > 0 || ['INACTIVE', 'UNDER_REVIEW'].includes(vacancy.status)}
                disabledHint="Vacancies under moderation or with applications cannot be deleted"
                onClick={() => setVacancyToDelete(vacancy)} />
            </div>
          </div>
        ))}
      </section>

      {vacancyToDelete && (
        <AuthMessage
          label="Confirmation"
          title="Delete vacancy?"
          message={`Delete “${vacancyToDelete.title}”? This action cannot be undone.`}
          action={{
            label: deleting ? 'Deleting…' : 'Delete vacancy',
            run: handleDelete,
            danger: true,
            disabled: deleting,
            keepOpen: true,
          }}
          secondary={deleting ? undefined : { label: 'Cancel', run: () => setVacancyToDelete(null) }}
          onDismiss={deleting ? undefined : () => setVacancyToDelete(null)}
        />
      )}
      {deleteResult && (
        <AuthMessage
          label={deleteResult.failed ? 'Error' : 'Success'}
          title={deleteResult.failed ? 'Could not delete vacancy' : 'Vacancy deleted'}
          message={deleteResult.message}
          tone={deleteResult.failed ? 'error' : undefined}
          action={{ label: 'OK', run: () => setDeleteResult(null) }}
          onDismiss={() => setDeleteResult(null)}
        />
      )}
    </div>
  )
}

function RequiredMark() {
  return <span className="hr-vacancy-required" aria-hidden="true"> *</span>
}

const anyStudyField = 'Any field'
const unrestrictedStudyFields = ['any', 'any field', 'any discipline', 'not specified', 'none', 'n/a']

function AcceptedStudyFields({ value, onChange }) {
  const selected = value?.trim().toLowerCase() === 'n/a' ? [anyStudyField]
    : (value || '').split(/[,;/\n]+|\s+or\s+/i).map(field => field.trim()).filter(Boolean)
  const fields = new Set(selected.map(field => field.toLowerCase()))

  return (
    <div className="hr-field hr-accepted-study-fields">
      <label className="hr-field">
        <span>Accepted fields of study<RequiredMark /></span>
        <select value="" onChange={event => {
          const field = event.target.value
          if (field === anyStudyField) onChange(anyStudyField)
          else if (field) onChange([...selected.filter(item => !unrestrictedStudyFields.includes(item.toLowerCase())), field].join(', '))
        }}>
          <option value="" disabled>Select a field of study</option>
          <option disabled={fields.has('any field')}>{anyStudyField}</option>
          {fieldsOfStudy.map(field => <option key={field} disabled={fields.has(field.toLowerCase())}>{field}</option>)}
        </select>
      </label>
      {selected.length > 0 && <ul aria-label="Selected fields of study">
        {selected.map((field, index) => <li key={`${field}-${index}`}>
          {field}
          <button type="button" aria-label={`Remove ${field}`}
            onClick={() => onChange(selected.filter((_, selectedIndex) => selectedIndex !== index).join(', '))}>×</button>
        </li>)}
      </ul>}
    </div>
  )
}

function VacancyField({ label, value, onChange, type = 'text', required = false, ...props }) {
  return (
    <label className="hr-field">
      <span>{label}{required && <RequiredMark />}</span>
      <input
        type={type}
        value={value}
        onChange={event => onChange(event.target.value)}
        required={required}
        {...props}
      />
    </label>
  )
}

function VacancySkillInput({ label, value, onChange, names }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const query = value.trim().toLowerCase()
  const matches = names.filter(name => name.toLowerCase().includes(query))
  const expanded = open && matches.length > 0

  function close() {
    setOpen(false)
    setActive(-1)
  }

  function select(name) {
    onChange(name)
    close()
  }

  return (
    <div className="adm-resource-skill-search hr-vacancy-skill-search">
      <input role="combobox" aria-label={label} aria-autocomplete="list"
        aria-expanded={expanded} aria-controls={`${id}-options`}
        aria-activedescendant={expanded && matches[active] ? `${id}-${active}` : undefined}
        autoComplete="off" value={value} placeholder="Search or enter a skill"
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={close}
        onChange={event => {
          onChange(event.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') close()
          if (matches.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
            event.preventDefault()
            setOpen(true)
            setActive(event.key === 'ArrowDown'
              ? Math.min(active + 1, matches.length - 1)
              : active < 0 ? matches.length - 1 : Math.max(active - 1, 0))
          }
          if (event.key === 'Enter' && expanded && matches[active]) {
            event.preventDefault()
            select(matches[active])
          }
        }}
      />
      <div className="adm-resource-skill-menu" hidden={!expanded}>
        <ul id={`${id}-options`} role="listbox" aria-label="Existing skills">
          {expanded && matches.map((name, index) => (
            <li id={`${id}-${index}`} key={name} role="option" aria-selected={index === active}
              ref={index === active ? element => element?.scrollIntoView({ block: 'nearest' }) : undefined}
              onMouseDown={event => event.preventDefault()} onClick={() => select(name)}>
              {name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function VacancyDetailsPage({ id, go }) {
  const result = useApiLoad(getRecruiterVacancy, id)
  if (result.status === 'loading') return <p role="status">Loading vacancy…</p>
  if (result.status === 'error') {
    return (
      <>
        <p role="alert">{errorMessage(result.error)}</p>
        <Button variant="tint" onClick={() => go('vacancies')}>Back to vacancies</Button>
      </>
    )
  }
  return <VacancyDetails vacancy={result.data} go={go} />
}

function VacancyDetails({ vacancy, go }) {
  const underReview = vacancy.status === 'UNDER_REVIEW'
  const inactive = vacancy.status === 'INACTIVE'
  const displayStatus = recruiterVacancyStatus(vacancy)
  const monthlySalary = Number(vacancy.salaryMin) || Number(vacancy.salaryMax)
    ? `${salaryFormat.format(vacancy.salaryMin)} – ${salaryFormat.format(vacancy.salaryMax)}`
    : 'Not disclosed'
  const role = [
    ['Location', vacancy.location],
    ['Employment type', vacancy.employmentType],
    ['Job category', vacancy.category],
    ['Career level', vacancy.careerLevel],
    ['Monthly salary', monthlySalary],
    ['Closing date', displayDate(vacancy.closingDate)],
  ]
  const education = [
    ['Minimum qualification', vacancy.minimumQualificationLevel],
    ['Accepted fields of study', vacancy.acceptedFields, true],
    ['Equivalent qualifications', vacancy.acceptsEquivalentQualification ? 'Accepted' : 'Not accepted'],
  ]
  const experience = [
    ['Experience policy', experienceLabels[vacancy.experienceType]],
    ['Minimum experience', vacancy.minimumExperienceMonths ? `${vacancy.minimumExperienceMonths} months` : null],
    ['Internship experience', vacancy.acceptsInternshipExperience ? 'Accepted' : 'Not accepted'],
    ['Project evidence', vacancy.acceptsProjectEvidence ? 'Accepted' : 'Not accepted'],
  ]

  return (
    <div className="hr-vacancy-detail">
      <header className="hr-card hr-vacancy-detail__hero">
        <div className="hr-vacancy-detail-heading">
          <h1>{vacancy.title}</h1>
          <strong className="hr-vacancy-status" data-vacancy-status={displayStatus}>{vacancyStatusLabels[displayStatus]}</strong>
        </div>
        {!underReview && !inactive && <Button onClick={() => go(`vacancy/edit/${vacancy.id}`)}>
          <span className="hr-vacancy-detail__edit-icon" aria-hidden="true" style={{ '--icon-url': `url("${editIcon}")` }} />
          Edit vacancy
        </Button>}
      </header>
      {displayStatus === 'CLOSED' && <p className="hr-vacancy-detail__closed-note">
        This vacancy is closed to new applications. Set a new closing date to reopen it.
      </p>}
      {inactive && (
        <VacancyDeactivationNotice>
          An administrator deactivated this vacancy. The listing and existing applications remain available for reference.
        </VacancyDeactivationNotice>
      )}
      {underReview && (
        <section className="hr-vacancy-review-notice" aria-labelledby="hr-vacancy-status-notice">
          <div>
            <h2 id="hr-vacancy-status-notice">Reported vacancy</h2>
            <p>A job seeker reported this vacancy. It remains visible to job seekers until its closing date or until an administrator deactivates it. Editing and deletion are paused during the review.</p>
          </div>
        </section>
      )}
      <section className="hr-card hr-vacancy-detail-card">
        <VacancyCardHeading icon="document">About the role</VacancyCardHeading>
        <VacancyFields fields={role} />
        <div className="hr-vacancy-detail-copy">
          <h3>Job description</h3>
          <p>{vacancy.description || 'No description provided.'}</p>
        </div>
      </section>
      <div className="hr-vacancy-detail__requirements">
        <section className="hr-card hr-vacancy-detail-card hr-vacancy-detail-card--requirements">
          <VacancyCardHeading icon="education">Education requirements</VacancyCardHeading>
          <VacancyFields fields={education} />
          {vacancy.qualificationRequirement && <div className="hr-vacancy-detail-copy">
            <h3>Qualification details</h3>
            <p>{vacancy.qualificationRequirement}</p>
          </div>}
        </section>
        <section className="hr-card hr-vacancy-detail-card hr-vacancy-detail-card--requirements">
          <VacancyCardHeading icon="briefcase">Experience requirements</VacancyCardHeading>
          <VacancyFields fields={experience} />
          {vacancy.experienceRequirement && <div className="hr-vacancy-detail-copy">
            <h3>Experience details</h3>
            <p>{vacancy.experienceRequirement}</p>
          </div>}
        </section>
      </div>
      <section className="hr-card hr-vacancy-detail-card">
        <VacancyCardHeading icon="checklist">Skills</VacancyCardHeading>
        {vacancy.skills?.length ? (
          <div className="hr-vacancy-detail__skill-groups">
            <VacancySkillRows title="Mandatory skills" skills={vacancy.skills.filter(skill => skill.mandatory)} />
            <VacancySkillRows title="Optional skills" skills={vacancy.skills.filter(skill => !skill.mandatory)} />
          </div>
        ) : <p>No skills listed.</p>}
      </section>
    </div>
  )
}

function VacancySkillRows({ title, skills }) {
  if (!skills.length) return null

  return (
    <section className="hr-vacancy-detail__skill-group">
      <h3>{title}</h3>
      <ul className="hr-vacancy-detail__skill-list">
        {skills.map(skill => (
          <li key={skill.name}>
            <strong>{skill.name}</strong>
            <span className="hr-vacancy-detail__skill-level">{skill.proficiency?.toLowerCase().replaceAll('_', ' ') || '—'}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function VacancyCardHeading({ icon, children }) {
  return (
    <h2 className="hr-vacancy-detail__section-heading">
      <span><SideIcon type={icon} /></span>
      {children}
    </h2>
  )
}

function VacancyFields({ fields }) {
  return (
    <dl className="hr-vacancy-detail-fields">
      {fields.map(([label, value, wide]) => (
        <div key={label} className={wide ? 'hr-vacancy-detail__wide-field' : undefined}>
          <dt>{label}</dt><dd>{value || 'Not specified'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function VacancyEditorPage({ page, flash, go }) {
  const skillCatalogue = useApiLoad(listVacancySkills)
  const skillNames = [...new Set(skillCatalogue.data?.map(skill => skill.skillName))]
  const vacancyId = page.startsWith('vacancy/edit/') ? page.slice('vacancy/edit/'.length) : null
  const [vacancy, setVacancy] = useState(initialVacancy)
  const [loading, setLoading] = useState(Boolean(vacancyId))
  const [saving, setSaving] = useState(false)
  const [publishDialog, setPublishDialog] = useState(null)
  const [error, setError] = useState('')
  const isEditing = Boolean(vacancyId)
  const isUpdatingPublished = isEditing && vacancy.status === 'PUBLISHED'
  const publishActionLabel = isUpdatingPublished ? 'Update vacancy' : 'Publish vacancy'

  useEffect(() => {
    if (!vacancyId) return undefined
    const controller = new AbortController()
    getRecruiterVacancy(vacancyId, controller.signal)
      .then(
        existing => {
          setVacancy(vacancyFromApi(existing))
        },
        loadError => {
          if (!controller.signal.aborted) {
            setError(errorMessage(loadError))
          }
        },
      )
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [vacancyId])

  function updateField(name, value) {
    setVacancy(current => ({ ...current, [name]: value }))
  }

  function updateSkill(index, field, value) {
    setVacancy(current => ({
      ...current,
      skills: current.skills.map((skill, skillIndex) => (
        skillIndex === index ? { ...skill, [field]: value } : skill
      )),
    }))
  }

  function experienceValidationError() {
    const months = Number(vacancy.minimumExperienceMonths)
    if (['PREFERRED', 'REQUIRED'].includes(vacancy.experienceType) && (!Number.isInteger(months) || months < 1)) {
      return 'Enter at least 1 whole month for Preferred or Required experience.'
    }
    return ''
  }

  function confirmPublish() {
    const experienceError = experienceValidationError()
    if (experienceError) {
      setError(experienceError)
      return
    }
    if (vacancy.salaryMin === '' || vacancy.salaryMax === '') {
      setError('Enter both the minimum and maximum monthly salary before saving a published vacancy.')
      return
    }
    if (!vacancy.acceptedFields?.trim()) {
      setError('Select at least one accepted field of study, or choose Any field.')
      return
    }
    setError('')
    setPublishDialog('confirm')
  }

  async function save(status) {
    if (saving) return
    const experienceError = experienceValidationError()
    if (experienceError) {
      setPublishDialog(null)
      setError(experienceError)
      return
    }
    setSaving(true)
    setError('')
    const request = {
      ...vacancy,
      salaryMin: Number(vacancy.salaryMin),
      salaryMax: Number(vacancy.salaryMax),
      minimumExperienceMonths: vacancy.minimumExperienceMonths === ''
        ? null : Number(vacancy.minimumExperienceMonths),
      resultResponseDays: vacancy.resultResponseDays === '' ? null : Number(vacancy.resultResponseDays),
      status,
    }

    try {
      const savedVacancy = await saveRecruiterVacancy(request, vacancyId)
      if (!savedVacancy?.id || savedVacancy.status !== status) {
        setPublishDialog(null)
        setError('The server did not confirm the vacancy was saved. Check your vacancy list before trying again.')
        return
      }
      if (status === 'PUBLISHED') {
        setPublishDialog('success')
      } else {
        flash('Draft saved successfully.')
        go('vacancies')
      }
    } catch (saveError) {
      setPublishDialog(null)
      setError(vacancyApiError(saveError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <p>Loading vacancy…</p>
  }

  if (isEditing && ['UNDER_REVIEW', 'INACTIVE'].includes(vacancy.status)) {
    return <VacancyDetails vacancy={{ ...vacancy, id: vacancyId }} go={go} />
  }

  return (
    <>
      <header className="hr-page-title hr-vacancy-editor-title hr-vacancy-edit-heading">
        <h1>
          {isEditing
            ? vacancy.status === 'DRAFT'
              ? 'Continue vacancy draft'
              : 'Edit vacancy'
            : 'Create vacancy'}
        </h1>
        <p>{isEditing ? 'Update the role details, requirements, and closing date.'
          : 'Prepare vacancy details and requirements before publishing.'}</p>
      </header>

      {error && <p className="hr-form-error" role="alert">{error}</p>}

      <div className="hr-editor-layout hr-editor-figma hr-vacancy-edit-layout">
        <div className="hr-editor-main">
          <section className="hr-card hr-form-card">
            <VacancyCardHeading icon="building">Role details</VacancyCardHeading>
            <div className="hr-form-grid">
              <VacancyField
                label="Job title"
                placeholder="e.g. Junior Web Developer"
                value={vacancy.title}
                onChange={value => updateField('title', value)}
                required
              />
              <VacancyField
                label="Job category"
                placeholder="e.g. Software development"
                value={vacancy.category}
                onChange={value => updateField('category', value)}
                required
              />
              <VacancyField
                label="Location"
                placeholder="e.g. Melaka"
                value={vacancy.location}
                onChange={value => updateField('location', value)}
                required
              />
              <label className="hr-field">
                <span>Employment type<RequiredMark /></span>
                <select
                  required
                  value={vacancy.employmentType}
                  onChange={event => updateField('employmentType', event.target.value)}
                >
                  <option value="" disabled>Select employment type</option>
                  <option>Full-time</option>
                  <option>Part-time</option>
                  <option>Contract</option>
                  <option>Internship</option>
                </select>
              </label>
              <VacancyField
                label="Minimum monthly salary (RM)"
                required
                placeholder="e.g. 3000"
                type="number"
                min="0"
                value={vacancy.salaryMin}
                onChange={value => updateField('salaryMin', value)}
              />
              <VacancyField
                label="Maximum monthly salary (RM)"
                required
                placeholder="e.g. 4000"
                type="number"
                min="0"
                value={vacancy.salaryMax}
                onChange={value => updateField('salaryMax', value)}
              />
              <VacancyField
                label="Career level"
                placeholder="e.g. Junior"
                value={vacancy.careerLevel}
                onChange={value => updateField('careerLevel', value)}
                required
              />
              <VacancyField
                label="Closing date"
                type="date"
                value={vacancy.closingDate}
                onChange={value => updateField('closingDate', value)}
                required
              />
            </div>
          </section>

          <section className="hr-card hr-form-card">
            <VacancyCardHeading icon="document">Role responsibilities</VacancyCardHeading>
            <label className="hr-field">
              <span>Job description / responsibilities<RequiredMark /></span>
              <textarea
                value={vacancy.description}
                placeholder="Describe the role and its main responsibilities."
                onChange={event => updateField('description', event.target.value)}
                required
              />
            </label>
          </section>

          <section className="hr-card hr-form-card">
            <VacancyCardHeading icon="education">Education requirements</VacancyCardHeading>
            <label className="hr-field">
              <span>Minimum qualification level<RequiredMark /></span>
              <select required value={vacancy.minimumQualificationLevel}
                onChange={event => updateField('minimumQualificationLevel', event.target.value)}>
                <option value="" disabled>Select a qualification level</option>
                {!['', 'CERTIFICATE', 'DIPLOMA', 'DEGREE', 'MASTERS', 'DOCTORATE', 'NONE'].includes(vacancy.minimumQualificationLevel) && (
                  <option value={vacancy.minimumQualificationLevel}>{vacancy.minimumQualificationLevel}</option>
                )}
                <option value="NONE">No minimum</option>
                <option value="CERTIFICATE">Certificate</option>
                <option value="DIPLOMA">Diploma</option>
                <option value="DEGREE">Bachelor’s degree</option>
                <option value="MASTERS">Master’s degree</option>
                <option value="DOCTORATE">Doctorate</option>
              </select>
            </label>
            <VacancyField
              label="Qualification requirement"
              placeholder="e.g. Diploma or degree in a related field"
              value={vacancy.qualificationRequirement}
              onChange={value => updateField('qualificationRequirement', value)}
              required
            />
            <AcceptedStudyFields
              value={vacancy.acceptedFields}
              onChange={value => updateField('acceptedFields', value)}
            />
          </section>

          <section className="hr-card hr-form-card">
            <VacancyCardHeading icon="briefcase">Experience requirements</VacancyCardHeading>
            <div className="hr-field">
              <span>Experience policy<RequiredMark /></span>
              <div className="hr-choice-row">
                {[['NONE', 'Not required'], ['PREFERRED', 'Preferred'], ['REQUIRED', 'Required']].map(([code, option]) => (
                  <button
                    type="button"
                    key={option}
                    className={vacancy.experienceType === code ? 'chosen' : ''}
                    aria-pressed={vacancy.experienceType === code}
                    onClick={() => updateField('experienceType', code)}
                  >
                    <i aria-hidden="true">{vacancy.experienceType === code ? '●' : '○'}</i>
                    <strong>{option}</strong>
                  </button>
                ))}
              </div>
            </div>
            {vacancy.experienceType !== 'NONE' && (
              <div className="hr-form-grid">
                <VacancyField
                  label="Minimum relevant experience (months)"
                  type="number"
                  min="1"
                  value={vacancy.minimumExperienceMonths}
                  onChange={value => updateField('minimumExperienceMonths', value)}
                  required
                />
                <label className="hr-field">
                  <span>Count relevant internships?</span>
                  <select
                    value={vacancy.acceptsInternshipExperience ? 'Yes' : 'No'}
                    onChange={event => updateField('acceptsInternshipExperience', event.target.value === 'Yes')}
                  >
                    <option>Yes</option><option>No</option>
                  </select>
                </label>
              </div>
            )}
            <label className="hr-field">
              <span>Relevant experience description</span>
              <textarea
                value={vacancy.experienceRequirement}
                placeholder="e.g. Fresh graduates are welcome."
                onChange={event => updateField('experienceRequirement', event.target.value)}
              />
            </label>
          </section>

          <section className="hr-card hr-form-card">
            <VacancyCardHeading icon="document">Application review and updates</VacancyCardHeading>
            <p>Set expectations for applicants. The hiring team remains responsible for every decision.</p>
            <label className="hr-ai-review-option">
              <input type="checkbox" checked={vacancy.aiAssistLowMatch}
                onChange={event => updateField('aiAssistLowMatch', event.target.checked)} />
              <span><strong>Use AI review assistance for applications with a match score below 50%</strong>
                <small>AI can help the hiring team review lower matches. It does not approve or reject applicants.</small></span>
            </label>
            <div className="hr-form-grid hr-vacancy-response-fields">
              <VacancyField label="Expected update within (days)" type="number" min="1" max="90" required
                value={vacancy.resultResponseDays}
                onChange={value => updateField('resultResponseDays', value === '' ? '' : Number(value))} />
              <label className="hr-field"><span>If there is no update by then</span>
                <select value={vacancy.noUpdateOutcome} onChange={event => updateField('noUpdateOutcome', event.target.value)}>
                  <option value="STILL_IN_REVIEW">Application may still be under review</option>
                  <option value="NOT_SELECTED">Consider the application not selected</option>
                </select>
              </label>
            </div>
            <p className="hr-vacancy-response-note">This is an expected timeframe, not an automatic status change. Applicants will see the guidance on their application page.</p>
          </section>

          <section className="hr-card hr-form-card">
            <VacancyCardHeading icon="checklist">
              <span className="hr-vacancy-edit-skill-title">Required skills<RequiredMark /></span>
            </VacancyCardHeading>
            <p>Add at least one skill before publishing. Type to find existing skills or enter a new skill name.</p>
            {skillCatalogue.status === 'error' && (
              <p role="status">Skill suggestions are unavailable. You can still type a skill name.</p>
            )}
            {vacancy.skills.map((skill, index) => (
              <div className="hr-skill-edit" key={index}>
                <VacancySkillInput
                  label={`Required skill ${index + 1}`}
                  names={skillNames}
                  value={skill.name}
                  onChange={value => updateSkill(index, 'name', value)}
                />
                <select
                  aria-label={`${skill.name || 'Skill'} proficiency`}
                  value={skill.proficiency}
                  onChange={event => updateSkill(index, 'proficiency', event.target.value)}
                >
                  <option value="BEGINNER">Beginner</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={skill.mandatory}
                    onChange={event => updateSkill(index, 'mandatory', event.target.checked)}
                  />
                  Mandatory
                </label>
                <button
                  type="button"
                  className="hr-remove-skill"
                  aria-label={`Remove ${skill.name || `skill ${index + 1}`}`}
                  onClick={() => updateField(
                    'skills',
                    vacancy.skills.filter((_, skillIndex) => skillIndex !== index),
                  )}
                >
                  <span className="hr-remove-skill-icon" aria-hidden="true" style={{ '--icon-url': `url("${trashIcon}")` }} />
                  <span className="hr-remove-skill-hint" aria-hidden="true">Remove</span>
                </button>
              </div>
            ))}
            <button
              type="button"
              className="hr-add-skill"
              disabled={vacancy.skills.length >= 30}
              onClick={() => updateField('skills', [
                ...vacancy.skills,
                { name: '', proficiency: 'BEGINNER', mandatory: true },
              ])}
            >
              ＋ Add skill
            </button>
          </section>

          <div className="hr-editor-submit">
            <Button disabled={saving} onClick={confirmPublish}>
              {saving ? 'Saving…' : publishActionLabel}
            </Button>
            <Button kind="secondary" disabled={saving} onClick={() => save('DRAFT')}>
              Save as draft
            </Button>
            <Button kind="secondary" disabled={saving} onClick={() => go('vacancies')}>
              Cancel
            </Button>
          </div>
        </div>

      </div>
      {publishDialog === 'confirm' && (
        <AuthMessage
          label="Confirmation"
          title={`${publishActionLabel}?`}
          message={isUpdatingPublished ? 'Your changes will be applied to the published vacancy.' : vacancy.title.trim()
            ? `“${vacancy.title.trim()}” will be visible to job seekers.`
            : 'This vacancy will be visible to job seekers.'}
          action={{ label: saving ? 'Saving…' : publishActionLabel, run: () => save('PUBLISHED'), disabled: saving, keepOpen: true }}
          secondary={saving ? undefined : { label: 'Cancel', run: () => setPublishDialog(null) }}
          onDismiss={saving ? undefined : () => setPublishDialog(null)}
        />
      )}
      {publishDialog === 'success' && (
        <AuthMessage
          label="Success"
          title={isUpdatingPublished ? 'Vacancy updated' : 'Vacancy published'}
          message={isUpdatingPublished ? 'Your changes to the published vacancy have been saved.' : 'Your vacancy is now visible to job seekers.'}
          action={{ label: 'View vacancies', run: () => go('vacancies') }}
          onDismiss={() => go('vacancies')}
        />
      )}
    </>
  )
}
