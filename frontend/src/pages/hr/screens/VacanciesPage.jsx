import { useEffect, useState } from 'react'
import { Button } from '../HrShared'
import {
  getRecruiterVacancies,
  getRecruiterVacancy,
  saveRecruiterVacancy,
  deleteRecruiterVacancy,
  vacancyApiError,
} from '../../../services/recruiterVacancies'

const initialVacancy = {
  title: 'Junior Web Developer',
  category: 'Software development',
  description: (
    'Assist the team to build and maintain web applications. Work with designers '
    + 'and developers to deliver user-friendly features.'
  ),
  location: 'Melaka',
  employmentType: 'Full-time',
  salaryMin: '3000',
  salaryMax: '4000',
  qualificationRequirement: 'Diploma or degree in Computer Science, Software Engineering, or a related field.',
  experienceType: 'NONE',
  experienceRequirement: 'Fresh graduates are welcome.',
  careerLevel: 'Junior',
  minimumExperienceMonths: '',
  acceptsInternshipExperience: true,
  minimumQualificationLevel: 'DIPLOMA',
  acceptedFields: 'Computer Science, Software Engineering, Information Technology, or related fields',
  acceptsEquivalentQualification: true,
  acceptsProjectEvidence: true,
  closingDate: '2027-06-30',
  status: 'DRAFT',
  skills: [
    { name: 'JavaScript', proficiency: 'INTERMEDIATE', mandatory: true },
    { name: 'React', proficiency: 'BEGINNER', mandatory: true },
    { name: 'Git', proficiency: 'BEGINNER', mandatory: false },
  ],
}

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
    status: vacancy.status,
    skills: vacancy.skills || [],
  }
}

export function VacancyListPage({ go, search, setSearch, vacancyFilter, setVacancyFilter }) {
  const [vacancies, setVacancies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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

  const filteredVacancies = vacancies.filter(vacancy => {
    const query = search.toLowerCase()
    const searchText = `${vacancy.title} ${vacancy.location}`.toLowerCase()
    const matchesSearch = searchText.includes(query)
    const matchesStatus = vacancyFilter === 'All statuses'
      || vacancy.status === vacancyFilter.toUpperCase()
    return matchesSearch && matchesStatus
  })
  const publishedCount = vacancies.filter(vacancy => vacancy.status === 'PUBLISHED').length
  const draftCount = vacancies.filter(vacancy => vacancy.status === 'DRAFT').length

  async function handleDelete(vacancy) {
    const hasApplications = vacancy.applicationCount > 0
    const confirmation = hasApplications
      ? 'This vacancy has applications and cannot be deleted.'
      : `Delete “${vacancy.title}”? This action cannot be undone.`

    if (hasApplications || !window.confirm(confirmation)) return

    setError('')
    try {
      await deleteRecruiterVacancy(vacancy.id)
      setVacancies(current => current.filter(item => item.id !== vacancy.id))
    } catch (deleteError) {
      setError(vacancyApiError(deleteError))
    }
  }

  return (
    <>
      <header className="hr-page-title">
        <h1>Manage vacancies</h1>
        <p>Manage your roles, requirements and applications.</p>
      </header>

      <div className="hr-vacancy-toolbar">
        <div>
          <h2>Your vacancies</h2>
          <p>{publishedCount} published · {draftCount} draft</p>
        </div>
        <Button onClick={() => go('vacancy/new')}>Create vacancy</Button>
      </div>

      <div className="hr-vacancy-search-row">
        <label className="hr-vacancy-field">
          <span>Search vacancies</span>
          <input
            placeholder="Search by job title or location"
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </label>
        <label className="hr-vacancy-field">
          <span>Vacancy status</span>
          <select
            value={vacancyFilter}
            onChange={event => setVacancyFilter(event.target.value)}
          >
            <option>All statuses</option>
            <option>Published</option>
            <option>Draft</option>
          </select>
        </label>
      </div>

      {error && <p className="hr-form-error" role="alert">{error}</p>}
      <section className="hr-card hr-vacancies-list">
        <div className="hr-vacancies-head">
          <strong>ROLE / LOCATION</strong>
          <strong>STATUS</strong>
          <strong>APPLICATIONS</strong>
          <strong>ACTIONS</strong>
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
              <span>{vacancy.location} · {vacancy.employmentType}</span>
              <small>
                {vacancy.status === 'DRAFT'
                  ? 'Complete requirements before publishing'
                  : `Closing ${displayDate(vacancy.closingDate)}`}
              </small>
            </div>
            <strong className="hr-vacancy-status">{vacancy.status === 'DRAFT' ? 'Draft' : 'Published'}</strong>
            <strong className="hr-vacancy-apps">
              {vacancy.status === 'DRAFT' ? 'Not published' : `${vacancy.applicationCount} applicants`}
            </strong>
            <div className="hr-vacancy-actions">
              <button onClick={() => go(`vacancy/edit/${vacancy.id}`)}>
                {vacancy.status === 'DRAFT' ? 'Continue draft' : 'Edit vacancy'}
              </button>
              {vacancy.status === 'PUBLISHED' && (
                <button onClick={() => go('applicants/all')}>View applicants</button>
              )}
              <button
                className="hr-delete-vacancy"
                disabled={vacancy.applicationCount > 0}
                title={vacancy.applicationCount > 0
                  ? 'Vacancies with applications cannot be deleted'
                  : undefined}
                onClick={() => handleDelete(vacancy)}>
                Delete vacancy
              </button>
            </div>
          </div>
        ))}
      </section>

      <aside className="hr-vacancy-guidance">
        <h2>Clear requirements lead to better matches</h2>
        <p>
          Keep responsibilities separate from skills, education and experience
          requirements. Your company must be verified before publishing.
        </p>
      </aside>
    </>
  )
}

function VacancyField({ label, value, onChange, type = 'text', required = false, ...props }) {
  return (
    <label className="hr-field">
      <span>{label}</span>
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

export function VacancyEditorPage({ page, experience, setExperience, flash, go }) {
  const vacancyId = page.startsWith('vacancy/edit/') ? page.slice('vacancy/edit/'.length) : null
  const [vacancy, setVacancy] = useState(initialVacancy)
  const [loading, setLoading] = useState(Boolean(vacancyId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isEditing = Boolean(vacancyId)

  useEffect(() => {
    if (!vacancyId) return undefined
    const controller = new AbortController()
    getRecruiterVacancy(vacancyId, controller.signal)
      .then(
        existing => {
          setVacancy(vacancyFromApi(existing))
          const experienceLabel = existing.experienceType === 'NONE'
            ? 'Not required'
            : existing.experienceType[0]
              + existing.experienceType.slice(1).toLowerCase()
          setExperience(experienceLabel)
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
  }, [vacancyId, setExperience])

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

  async function save(status) {
    setSaving(true)
    setError('')
    const request = {
      ...vacancy,
      salaryMin: Number(vacancy.salaryMin),
      salaryMax: Number(vacancy.salaryMax),
      experienceType: experience === 'Not required' ? 'NONE' : experience.toUpperCase(),
      minimumExperienceMonths: vacancy.minimumExperienceMonths === ''
        ? null : Number(vacancy.minimumExperienceMonths),
      status,
    }

    try {
      await saveRecruiterVacancy(request, vacancyId)
      flash(status === 'PUBLISHED' ? 'Vacancy published successfully.' : 'Draft saved successfully.')
      go('vacancies')
    } catch (saveError) {
      setError(vacancyApiError(saveError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <p>Loading vacancy…</p>
  }

  return (
    <>
      <header className="hr-page-title">
        <h1>
          {isEditing
            ? vacancy.status === 'DRAFT'
              ? 'Continue vacancy draft'
              : 'Edit vacancy'
            : 'Create vacancy'}
        </h1>
        <p>Prepare vacancy details and requirements before publishing.</p>
      </header>

      {error && <p className="hr-form-error" role="alert">{error}</p>}

      <div className="hr-editor-layout hr-editor-figma">
        <div className="hr-editor-main">
          <section className="hr-card hr-form-card">
            <h2 className="hr-editor-section-title">01 Role details</h2>
            <div className="hr-form-grid">
              <VacancyField
                label="Job title *"
                value={vacancy.title}
                onChange={value => updateField('title', value)}
                required
              />
              <VacancyField
                label="Job category *"
                value={vacancy.category}
                onChange={value => updateField('category', value)}
                required
              />
              <VacancyField
                label="Location *"
                value={vacancy.location}
                onChange={value => updateField('location', value)}
                required
              />
              <label className="hr-field">
                <span>Employment type *</span>
                <select
                  value={vacancy.employmentType}
                  onChange={event => updateField('employmentType', event.target.value)}
                >
                  <option>Full-time</option>
                  <option>Part-time</option>
                  <option>Contract</option>
                  <option>Internship</option>
                </select>
              </label>
              <VacancyField
                label="Minimum monthly salary (RM)"
                type="number"
                min="0"
                value={vacancy.salaryMin}
                onChange={value => updateField('salaryMin', value)}
              />
              <VacancyField
                label="Maximum monthly salary (RM)"
                type="number"
                min="0"
                value={vacancy.salaryMax}
                onChange={value => updateField('salaryMax', value)}
              />
              <VacancyField
                label="Career level *"
                value={vacancy.careerLevel}
                onChange={value => updateField('careerLevel', value)}
                required
              />
              <VacancyField
                label="Closing date *"
                type="date"
                value={vacancy.closingDate}
                onChange={value => updateField('closingDate', value)}
                required
              />
            </div>
          </section>

          <section className="hr-card hr-form-card">
            <h2 className="hr-editor-section-title">02 What will this person do?</h2>
            <label className="hr-field">
              <span>Job description / responsibilities *</span>
              <textarea
                value={vacancy.description}
                onChange={event => updateField('description', event.target.value)}
                required
              />
            </label>
          </section>

          <section className="hr-card hr-form-card">
            <h2 className="hr-editor-section-title">03 Education requirements</h2>
            <VacancyField
              label="Qualification requirement *"
              value={vacancy.qualificationRequirement}
              onChange={value => updateField('qualificationRequirement', value)}
              required
            />
            <VacancyField
              label="Accepted fields of study *"
              value={vacancy.acceptedFields}
              onChange={value => updateField('acceptedFields', value)}
              required
            />
          </section>

          <section className="hr-card hr-form-card">
            <h2 className="hr-editor-section-title">04 Experience requirements</h2>
            <div className="hr-field">
              <span>Experience policy</span>
              <div className="hr-choice-row">
                {['Not required', 'Preferred', 'Required'].map(option => (
                  <button
                    type="button"
                    key={option}
                    className={experience === option ? 'chosen' : ''}
                    onClick={() => {
                      setExperience(option)
                      updateField('experienceType', option === 'Not required' ? 'NONE' : option.toUpperCase())
                    }}
                  >
                    <i>{experience === option ? '●' : '○'}</i>
                    <strong>{option}</strong>
                  </button>
                ))}
              </div>
            </div>
            {experience !== 'Not required' && (
              <div className="hr-form-grid">
                <VacancyField
                  label="Minimum relevant experience (months) *"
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
                onChange={event => updateField('experienceRequirement', event.target.value)}
              />
            </label>
          </section>

          <section className="hr-card hr-form-card">
            <h2 className="hr-editor-section-title">05 Required skills</h2>
            <p>Set a proficiency level and indicate whether each skill is mandatory.</p>
            {vacancy.skills.map((skill, index) => (
              <div className="hr-skill-edit" key={`${skill.name}-${index}`}>
                <input
                  aria-label={`Required skill ${index + 1}`}
                  value={skill.name}
                  onChange={event => updateSkill(index, 'name', event.target.value)}
                  placeholder="Skill name"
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
                  onClick={() => updateField(
                    'skills',
                    vacancy.skills.filter((_, skillIndex) => skillIndex !== index),
                  )}
                >
                  Remove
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
            <Button disabled={saving} onClick={() => save('PUBLISHED')}>
              {saving ? 'Saving…' : 'Publish vacancy →'}
            </Button>
            <Button kind="secondary" disabled={saving} onClick={() => save('DRAFT')}>
              Save as draft
            </Button>
            <Button kind="secondary" disabled={saving} onClick={() => go('vacancies')}>
              Cancel
            </Button>
          </div>
        </div>

        <aside className="hr-editor-aside">
          <section className="hr-card hr-draft-note">
            <h2>{vacancy.status === 'PUBLISHED' ? 'Published vacancy' : 'Vacancy draft'}</h2>
            <strong>Company verified</strong>
            <p>Applicants compare their skills, education and relevant experience against the requirements you set.</p>
            <strong>Career level is a label</strong>
            <small>“Junior” does not automatically require work experience. Set the experience policy separately.</small>
          </section>
        </aside>
      </div>
    </>
  )
}
