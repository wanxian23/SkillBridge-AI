import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import JobFact from '../../components/jobseeker/JobFact'
import AuthMessage from '../../components/auth/AuthMessage'
import ProfileEntryDialog from '../../components/jobseeker/ProfileEntryDialog'
import PhotoCropControls from '../../components/jobseeker/PhotoCropControls'
import { cropPhoto, initialPhotoCrop } from '../../utils/photoCrop'
import ProfileLocationFields from '../../components/jobseeker/ProfileLocationFields'
import MailingAddressFields from '../../components/jobseeker/MailingAddressFields'
import { qualificationLevels } from '../../components/jobseeker/qualificationLevels'
import SkillPicker from '../../components/common/SkillPicker'
import TableAction from '../../components/admin/TableAction'
import useApiLoad from '../../hooks/useApiLoad'
import { authError } from '../../services/auth'
import { getJobSeekerProfile, jobSeekerPhotoUrl, listJobSeekerSkills, updateJobSeekerProfile } from '../../services/jobSeekerProfile'
import '../../styles/jobseeker/ProfileEditor.css'

function AdditionalProfileFields({ fields, values, onChange }) {
  return fields.map(({ name, label, options, ...inputProps }) => {
    const value = values[name] ?? ''
    const update = event => {
      const value = event.target.value
      onChange(name, inputProps.inputMode === 'numeric' ? value.replace(/[^0-9]/g, '') : value)
    }
    return (
      <label key={name}>
        {label}
        {options ? (
          <select value={value} onChange={update}>
            <option value="">Select an option</option>
            {value && !options.includes(value) && <option>{value}</option>}
            {options.map(option => <option key={option}>{option}</option>)}
          </select>
        ) : <input {...inputProps} value={value} onChange={update} />}
      </label>
    )
  })
}

const personalFields = [
  { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
  { name: 'nationality', label: 'Nationality', maxLength: 100 },
]

const backgroundFields = [
  { name: 'educationLevel', label: 'Highest education level', options: qualificationLevels },
  { name: 'graduationYear', label: 'Graduation year', inputMode: 'numeric', pattern: '[1-9][0-9]{3}', maxLength: 4 },
]

const linkFields = [
  { name: 'linkedInUrl', label: 'LinkedIn URL', maxLength: 300 },
  { name: 'portfolioUrl', label: 'Portfolio URL', maxLength: 300 },
]

const preferenceFields = [
  { name: 'preferredLocation', label: 'Preferred work location', maxLength: 500 },
  { name: 'preferredWorkMode', label: 'Preferred work mode', options: ['On-site', 'Hybrid', 'Remote'] },
  { name: 'preferredEmploymentType', label: 'Preferred employment type', options: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary', 'Freelance'] },
  { name: 'noticePeriodDays', label: 'Notice period (days)', inputMode: 'numeric', pattern: '[0-9]{1,38}', maxLength: 38 },
]

export default function EditProfilePage() {
  const { state, hash } = useLocation()
  const result = useApiLoad(getJobSeekerProfile)
  if (result.status === 'loading') {
    return <p className="js-page" role="status">Loading your profile…</p>
  }
  if (result.status === 'error') {
    return <p className="js-page" role="alert">{authError(result.error)}</p>
  }
  return <ProfileForm initialProfile={result.data}
    roadmapSkillIds={Array.isArray(state?.roadmapSkillIds) ? state.roadmapSkillIds : []}
    focusSkills={hash === '#skills'} />
}

function ProfileEntryList({ type, entries, onEdit, onRemove }) {
  const isEducation = type === 'education'
  const title = isEducation ? 'Education' : 'Work experience'
  return (
    <section className="js-profile-entries" aria-label={title}>
      <div className="js-profile-entry-heading">
        <h3>{title}</h3>
        <button type="button" className="js-entry-button"
          onClick={() => onEdit({ type })}>
          + Add {title.toLowerCase()}
        </button>
      </div>
      {entries.length === 0 && <p className="js-profile-entry-empty">No {title.toLowerCase()} entries yet.</p>}
      {entries.map(entry => {
        const entryTitle = isEducation ? entry.qualification || entry.institution : entry.jobTitle
        const details = isEducation
          ? [entry.fieldOfStudy, entry.qualification && entry.institution]
          : [entry.company, entry.employmentType]
        const dates = [entry.startDate, entry.current ? 'Present' : entry.endDate].filter(Boolean).join(' – ')
        return (
          <div className="js-profile-entry" key={entry.id}>
            <div className="js-profile-entry-details">
              <h4>{entryTitle}</h4>
              {details.some(Boolean) && <p>{details.filter(Boolean).join(' · ')}</p>}
              {dates && <JobFact icon="calendar">{dates}</JobFact>}
            </div>
            <div className="adm-table-actions js-profile-entry-actions" role="group" aria-label={entryTitle}>
              <TableAction label="Edit" onClick={() => onEdit({ type, entry })} />
              <TableAction label="Remove" destructive onClick={() => onRemove({ type, entry })} />
            </div>
          </div>
        )
      })}
    </section>
  )
}

function ProfileForm({ initialProfile, roadmapSkillIds, focusSkills }) {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(initialProfile)
  const [additionalDraft, setAdditionalDraft] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [crop, setCrop] = useState(initialPhotoCrop)
  const [photoError, setPhotoError] = useState('')
  const photoInput = useRef(null)
  const skillsSection = useRef(null)
  useEffect(() => {
    if (focusSkills) skillsSection.current?.scrollIntoView({ block: 'start' })
  }, [focusSkills])
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])
  const additional = additionalDraft ?? initialProfile.additionalProfile ?? {}
  const mailingAddressTooLong = (additional.mailingAddress?.length ?? 0) > 500
  const [skillIds, setSkillIds] = useState(null)
  const [newSkills, setNewSkills] = useState({})
  const [skillProficiencies, setSkillProficiencies] = useState({})
  const savedSkills = initialProfile.selectedSkills ?? []
  const skillCatalogue = useApiLoad(listJobSeekerSkills)
  const loadingRoadmapSkills = roadmapSkillIds.length > 0 && skillCatalogue.status === 'loading'
  const catalogueSkills = skillCatalogue.data ?? []
  const knownNames = new Set(savedSkills.map(skill => skill.skillName.trim().toLowerCase()))
  const suggestedSkills = catalogueSkills.filter(skill => {
    const name = skill.skillName.trim().toLowerCase()
    if (!roadmapSkillIds.includes(skill.skillId) || knownNames.has(name)) return false
    knownNames.add(name)
    return true
  })
  const selectedSkillIds = skillIds ?? [...savedSkills, ...suggestedSkills].map(skill => skill.skillId)
  const skillOptions = catalogueSkills.map(skill => ({
    value: skill.skillId,
    name: skill.skillName,
    label: skill.skillCategory ? `${skill.skillName} (${skill.skillCategory})` : skill.skillName,
  }))
  skillOptions.push(...Object.entries(newSkills).map(([value, name]) => ({
    value, name, label: `${name} (new)`,
  })))
  const [entryEditor, setEntryEditor] = useState(null)
  const [removal, setRemoval] = useState(null)
  const [removedIds, setRemovedIds] = useState({ education: [], experience: [] })
  const [confirmSave, setConfirmSave] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  function updateField(event) {
    setProfile({ ...profile, [event.target.name]: event.target.value })
    setMessage('')
  }
  function updateAdditionalField(name, value) {
    setAdditionalDraft({ ...additional, [name]: value })
    setMessage('')
  }
  function choosePhoto(event) {
    const file = event.target.files[0]
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setPreviewUrl('')
      setPhotoError('Choose a JPEG or PNG photo up to 2 MB.')
      return
    }
    setPhotoError('')
    setCrop(initialPhotoCrop)
    setPreviewUrl(URL.createObjectURL(file))
  }
  function addNewSkill(name) {
    const id = `new:${name.toLowerCase()}`
    setNewSkills(current => ({ ...current, [id]: name }))
    setSkillIds(current => [...(current ?? selectedSkillIds), id])
  }

  async function saveProfile() {
    if (saving) return
    setConfirmSave(false)
    setSaving(true)
    setMessage('')
    try {
      const croppedPhoto = previewUrl ? await cropPhoto(previewUrl, crop) : null
      await updateJobSeekerProfile({
        ...profile,
        additionalProfile: additionalDraft && Object.fromEntries(
          Object.entries(additionalDraft).map(([name, value]) => [name, value?.trim() || null]),
        ),
        skillIds: skillIds !== null || suggestedSkills.length > 0
          ? selectedSkillIds.filter(id => !Object.hasOwn(newSkills, id)) : null,
        skillProficiencies: Object.fromEntries(
          Object.entries(skillProficiencies).filter(([id]) =>
            selectedSkillIds.includes(id) && !Object.hasOwn(newSkills, id)),
        ),
        newSkills: selectedSkillIds.filter(id => Object.hasOwn(newSkills, id)).map(id => ({
          name: newSkills[id],
          proficiency: skillProficiencies[id] ?? 'BEGINNER',
        })),
        removedEducationIds: removedIds.education,
        removedExperienceIds: removedIds.experience,
      }, croppedPhoto)
      setFeedback({
        title: 'Profile updated',
        message: 'Your changes have been saved.',
        close: () => navigate('/jobseeker/profile'),
      })
    } catch (error) {
      setMessage(authError(error))
    } finally {
      setSaving(false)
    }
  }
  function saveEntry(entry) {
    const type = entryEditor.type
    const records = profile[type]
    const updated = entryEditor.entry
      ? records.map((record) => (record.id === entry.id ? entry : record))
      : [...records, entry]
    setProfile({ ...profile, [type]: updated })
    setEntryEditor(null)
    setMessage('')
    setFeedback({
      title: entryEditor.entry ? 'Entry updated' : 'Entry added',
      message: 'Select Save profile to apply this change.',
    })
  }
  function removeEntry() {
    const { type, entry } = removal
    setProfile({ ...profile, [type]: profile[type].filter(record => record.id !== entry.id) })
    if (initialProfile[type].some(record => record.id === entry.id)) {
      setRemovedIds({ ...removedIds, [type]: [...removedIds[type], entry.id] })
    }
    setRemoval(null)
    setMessage('')
    setFeedback({ title: 'Entry removed', message: 'Select Save profile to apply this change.' })
  }
  const dismissFeedback = feedback?.close || (() => setFeedback(null))
  return (
    <form className="js-page js-profile-editor" onSubmit={event => {
      event.preventDefault()
      if (!saving && !loadingRoadmapSkills && !mailingAddressTooLong && !photoError) setConfirmSave(true)
    }} aria-busy={saving}>
      <div className="js-profile-editor__heading">
        <PageHeading
          title="Edit profile"
          subtitle="Keep your career information up to date for clearer job comparisons."
        />
      </div>
      <div className="js-columns js-profile-columns">
        <div className="js-stack">
          <Card title="Personal information">
            <p>Use the name you want shown on your profile. Date of birth and nationality are optional.</p>
            <div className="js-form-grid">
              <label>
                <span>Full name <span className="js-required-mark" aria-hidden="true">*</span></span>
                <input
                  name="name"
                  value={profile.name}
                  onChange={updateField}
                  maxLength={100}
                  required
                />
              </label>
              <AdditionalProfileFields fields={personalFields} values={additional} onChange={updateAdditionalField} />
            </div>
          </Card>
          <Card title="Current location">
            <p>Select the state or federal territory where you live.</p>
            <div className="js-form-grid">
              <ProfileLocationFields location={profile.location}
                onChange={location => setProfile({ ...profile, location })} />
            </div>
          </Card>
          <Card title="Postal address (optional)">
            <p>Enter this only if you want to save an address where you receive physical mail.</p>
            <MailingAddressFields value={additional.mailingAddress}
              onChange={value => updateAdditionalField('mailingAddress', value)} />
            {mailingAddressTooLong && (
              <p className="js-feedback" role="alert">Shorten the mailing address to 500 characters or fewer.</p>
            )}
          </Card>
          <Card title="Career direction">
            <p>Name the roles you’re interested in and summarise the experience you bring.</p>
            <label>
              Career interest
              <input
                name="interest"
                value={profile.interest}
                onChange={updateField}
                maxLength={2000}
              />
            </label>
            <label>
              Career summary
              <textarea
                name="summary"
                value={profile.summary}
                onChange={updateField}
                maxLength={5000}
                rows={4}
              />
            </label>
          </Card>
          <Card title="Job preferences">
            <p>Set where and how you’d like to work, and how much notice you need before starting.</p>
            <div className="js-form-grid">
              <AdditionalProfileFields fields={preferenceFields} values={additional} onChange={updateAdditionalField} />
            </div>
          </Card>
          <Card title="Education & experience">
            <p>Add each qualification or role separately, starting with your most recent entries.</p>
            <div className="js-form-grid">
              <AdditionalProfileFields fields={backgroundFields} values={additional} onChange={updateAdditionalField} />
            </div>
            <ProfileEntryList
              type="education"
              entries={profile.education}
              onEdit={setEntryEditor}
              onRemove={setRemoval}
            />
            <ProfileEntryList
              type="experience"
              entries={profile.experience}
              onEdit={setEntryEditor}
              onRemove={setRemoval}
            />
          </Card>
          <section id="skills" className="js-card" ref={skillsSection}>
            <h2>Skills &amp; evidence</h2>
            <p>Search the catalogue or add a missing skill. Set your proficiency and describe where you used it.</p>
            {suggestedSkills.some(skill => selectedSkillIds.includes(skill.skillId)) && (
              <p role="status">Skills from your completed learning activities are preselected. Review them before saving.</p>
            )}
            {skillCatalogue.status === 'ready' && (
              <SkillPicker
                options={skillOptions}
                onCreate={addNewSkill}
                selectedIds={selectedSkillIds}
                onChange={setSkillIds}
              />
            )}
            {skillCatalogue.status === 'loading' && <p role="status">Loading skills…</p>}
            {skillCatalogue.status === 'error' && (
              <p role="alert">The skills catalogue could not be loaded.</p>
            )}
            {selectedSkillIds.length > 0 && (
              <div className="js-profile-skill-proficiencies">
                {selectedSkillIds.map(id => {
                  const savedSkill = savedSkills.find(skill => skill.skillId === id)
                  const name = savedSkill?.skillName ?? skillOptions.find(option => option.value === id)?.label ?? id
                  return (
                    <label key={id}>
                      {name} proficiency
                      <select value={skillProficiencies[id] ?? savedSkill?.proficiencyLevel ?? 'BEGINNER'}
                        onChange={event => setSkillProficiencies({ ...skillProficiencies, [id]: event.target.value })}>
                        <option value="BEGINNER">Beginner</option>
                        <option value="INTERMEDIATE">Intermediate</option>
                        <option value="ADVANCED">Advanced</option>
                      </select>
                    </label>
                  )
                })}
              </div>
            )}
            {profile.skills && (
              <div>
                <p>Previously entered skills: {profile.skills}</p>
                <button type="button" className="js-entry-button"
                  onClick={() => setProfile({ ...profile, skills: '' })}>
                  Clear previously entered skills
                </button>
              </div>
            )}
            <label className="js-profile-editor__evidence">
              Skill evidence
              <textarea
                id="profile-skill-evidence"
                name="evidence"
                value={profile.evidence}
                onChange={updateField}
                maxLength={5000}
                rows={4}
              />
            </label>
          </section>
          <Card title="Profile links">
            <p>Add links to your professional profile or portfolio.</p>
            <div className="js-form-grid">
              <AdditionalProfileFields fields={linkFields} values={additional} onChange={updateAdditionalField} />
            </div>
          </Card>
        </div>
        <div className="js-stack">
          <Card title="Profile photo" className="js-profile-editor__photo">
            <p>Choose a JPEG or PNG up to 2 MB. Adjust the square preview before saving.</p>
            {!previewUrl && jobSeekerPhotoUrl(additional.profilePhotoPath) && (
              <img className="js-profile-photo" src={jobSeekerPhotoUrl(additional.profilePhotoPath)}
                alt="Saved profile photo" />
            )}
            <label className="js-profile-editor__upload">
              Choose photo
              <input ref={photoInput} type="file" accept="image/jpeg,image/png" onChange={choosePhoto} />
            </label>
            <PhotoCropControls source={previewUrl} crop={crop} onChange={setCrop} />
            {(previewUrl || photoError) && (
              <button type="button" className="js-entry-button" onClick={() => {
                setPreviewUrl('')
                setPhotoError('')
                photoInput.current.value = ''
              }}>Clear selection</button>
            )}
            {photoError && <p className="js-feedback" role="alert">{photoError}</p>}
          </Card>
          <Card title="Current employment">
            <p>Choose the option that best describes your current work situation.</p>
            <label>
              Current employment status
              <select
                name="employment"
                value={profile.employment}
                onChange={updateField}
              >
                <option value="">Select status</option>
                <option>Employed</option>
                <option>Self-employed</option>
                <option>Not currently employed</option>
                <option>Prefer not to say</option>
              </select>
            </label>
          </Card>
          <Card title="Profile visibility">
            <p>Choose whether recruiters can see your profile or whether to keep it private.</p>
            <label>
              <span>Who can see your profile? <span className="js-required-mark" aria-hidden="true">*</span></span>
              <select
                name="visibility"
                required
                value={profile.visibility}
                onChange={updateField}
              >
                <option>Visible to recruiters</option>
                <option>Private</option>
              </select>
            </label>
          </Card>
        </div>
      </div>
      <div className="js-actions js-profile-edit-actions">
        <button className="js-button js-button--primary" type="submit" disabled={saving || loadingRoadmapSkills}>
          {saving ? 'Saving…' : 'Save profile'}
        </button>
        <Link className="js-button js-button--tint" to="/jobseeker/profile">
          Cancel
        </Link>
      </div>
      {message && (
        <p className="js-feedback" role="alert">
          {message}
        </p>
      )}
      {entryEditor && (
        <ProfileEntryDialog
          type={entryEditor.type}
          entry={entryEditor.entry}
          onSave={saveEntry}
          onCancel={() => setEntryEditor(null)}
        />
      )}
      {confirmSave && (
        <AuthMessage className="auth-message--jobseeker" label="Confirmation" title="Save profile changes?"
          message="This will apply your profile changes, including any education and work experience changes."
          action={{ label: 'Save profile', run: saveProfile }}
          secondary={{ label: 'Cancel', run: () => setConfirmSave(false) }}
          onDismiss={() => setConfirmSave(false)} />
      )}
      {removal && (
        <AuthMessage className="auth-message--jobseeker" label="Confirmation" title="Remove this entry?"
          message={`Remove ${removal.entry.institution || removal.entry.jobTitle} from your profile?`}
          action={{ label: 'Remove entry', run: removeEntry, danger: true }}
          secondary={{ label: 'Cancel', run: () => setRemoval(null) }}
          onDismiss={() => setRemoval(null)} />
      )}
      {feedback && (
        <AuthMessage className="auth-message--jobseeker" label="Success" title={feedback.title} message={feedback.message}
          action={{ label: 'OK', run: dismissFeedback }} onDismiss={dismissFeedback} />
      )}
    </form>
  )
}
