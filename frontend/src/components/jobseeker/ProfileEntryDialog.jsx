import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import ProfileLocationFields from './ProfileLocationFields'
import InstitutionInput from './InstitutionInput'
import { qualificationLevels } from './qualificationLevels'
import { fieldsOfStudy } from '../../data/fieldsOfStudy'

const dateFields = [
  { name: 'startDate', label: 'Start date', inputType: 'date' },
  { name: 'endDate', label: 'End date (optional)', inputType: 'date' },
  { name: 'current' },
]

function calendarValue(value) {
  if (value?.length === 4) return `${value}-01-01`
  if (value?.length === 7) return `${value}-01`
  return value || ''
}

const educationFields = [
  {
    name: 'institution',
    label: 'Institution name',
    placeholder: 'Enter institution name',
    maxLength: 200,
  },
  {
    name: 'qualification',
    label: 'Qualification',
    placeholder: 'Enter qualification',
    maxLength: 255,
  },
  {
    name: 'fieldOfStudy',
    label: 'Field of study',
    placeholder: 'Enter field of study',
    maxLength: 200,
  },
  { name: 'qualificationLevel', label: 'Qualification level' },
]
const educationNotes = [
  { name: 'result', label: 'Result (optional)', placeholder: 'Enter result', maxLength: 500 },
  { name: 'additionalDetails', label: 'Additional details (optional)', inputType: 'textarea', maxLength: 5000 },
]
const experienceFields = [
  { name: 'jobTitle', label: 'Job title', placeholder: 'Enter job title', maxLength: 200 },
  { name: 'company', label: 'Company name', placeholder: 'Enter company name', maxLength: 200 },
  {
    name: 'employmentType',
    label: 'Employment type',
    placeholder: 'Enter employment type',
    maxLength: 200,
  },
]
const experienceNotes = [
  {
    name: 'responsibilities',
    label: 'Responsibilities',
    placeholder: 'Enter responsibilities',
    inputType: 'textarea',
    maxLength: 5000,
  },
]

export default function ProfileEntryDialog({ type, entry, onSave, onCancel }) {
  const dialogRef = useRef(null)
  const titleId = useId()
  const fieldOfStudyListId = useId()
  const [draft, setDraft] = useState(entry || {})
  const isEducation = type === 'education'
  const sections = [
    { title: isEducation ? 'Qualification details' : 'Role details', fields: isEducation ? educationFields : experienceFields },
    { title: 'Location and dates', fields: [{ name: 'location' }, ...dateFields] },
    { title: 'Additional information', fields: isEducation ? educationNotes : experienceNotes },
  ]
  const title = `${entry ? 'Edit' : 'Add'} ${isEducation ? 'education' : 'work experience'}`

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function saveEntry(event) {
    event.preventDefault()
    // The dialog is rendered outside the profile form. Stop React's submit
    // event here so Save entry does not also submit the whole profile.
    event.stopPropagation()
    const values = { ...draft }
    sections.flatMap(section => section.fields).forEach(({ name }) => {
      if (name !== 'current') values[name] = (draft[name] || '').trim()
    })
    const current = Boolean(draft.current)
    onSave({
      ...values,
      current,
      endDate: current ? '' : values.endDate,
      id: entry?.id || crypto.randomUUID(),
    })
  }

  function renderField({ name, label, placeholder, maxLength, inputType }) {
    if (name === 'qualificationLevel') {
      const savedLevel = draft.qualificationLevel || ''
      return (
        <label key={name}>
          {label}
          <select value={savedLevel}
            onChange={event => setDraft({ ...draft, qualificationLevel: event.target.value })}>
            <option value="">Select a qualification level</option>
            {savedLevel && !qualificationLevels.includes(savedLevel) && <option>{savedLevel}</option>}
            {qualificationLevels.map(level => <option key={level}>{level}</option>)}
          </select>
        </label>
      )
    }
    if (name === 'location') {
      return <ProfileLocationFields key={name} location={draft.location || ''}
        onChange={location => setDraft({ ...draft, location })} />
    }
    if (name === 'current') {
      return (
        <label key={name} className="js-entry-current js-entry-field-wide">
          <input type="checkbox" checked={Boolean(draft.current)}
            onChange={event => setDraft({ ...draft, current: event.target.checked })} />
          {isEducation ? 'I currently study here' : 'I currently work here'}
        </label>
      )
    }
    const Field = name === 'institution' ? InstitutionInput : inputType === 'textarea' ? 'textarea' : 'input'
    const disabled = name === 'endDate' && draft.current
    const required = name === 'institution' || name === 'jobTitle' || name === 'startDate'
    return (
      <label key={name} htmlFor={`entry-${name}`} className={inputType === 'textarea' ? 'js-entry-field-wide' : undefined}>
        <span>{label}{required && <span className="js-required-mark" aria-hidden="true"> *</span>}</span>
        <Field
          id={`entry-${name}`}
          name={name}
          type={Field === 'input' ? inputType || 'text' : undefined}
          rows={Field === 'textarea' ? 3 : undefined}
          disabled={disabled}
          value={inputType === 'date' ? calendarValue(disabled ? '' : draft[name]) : draft[name] || ''}
          placeholder={placeholder}
          list={name === 'fieldOfStudy' ? fieldOfStudyListId : undefined}
          maxLength={maxLength}
          required={required}
          onChange={event => setDraft({ ...draft, [name]: event.target.value })}
        />
        {name === 'fieldOfStudy' && (
          <datalist id={fieldOfStudyListId}>
            {fieldsOfStudy.map(field => <option key={field} value={field} />)}
          </datalist>
        )}
        {inputType === 'date' && !disabled && draft[name] && draft[name].length < 10 &&
          <small>Saved as {draft[name]}. Choose a date to change it.</small>}
      </label>
    )
  }

  return createPortal(
    <dialog ref={dialogRef} className="js-page js-entry-dialog" aria-labelledby={titleId} onCancel={onCancel}>
      <form onSubmit={saveEntry}>
        <header className="js-entry-dialog-heading">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="js-entry-dialog-close" aria-label="Close" onClick={onCancel}>
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className="js-entry-dialog-body">
          {sections.map(section => (
            <fieldset key={section.title}>
              <legend>{section.title}</legend>
              <div className="js-entry-dialog-fields">{section.fields.map(renderField)}</div>
            </fieldset>
          ))}
        </div>
        <div className="js-entry-actions">
          <button type="button" className="js-entry-button" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="submit"
            className="js-entry-button js-entry-button--primary"
          >
            Save entry
          </button>
        </div>
      </form>
    </dialog>,
    document.body
  )
}
