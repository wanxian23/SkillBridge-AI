import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import PhotoCropControls from '../../components/jobseeker/PhotoCropControls'
import ResumeImportPanel from '../../components/jobseeker/ResumeImportPanel'
import InstitutionInput from '../../components/jobseeker/InstitutionInput'
import { qualificationLevels } from '../../components/jobseeker/qualificationLevels'
import { fieldsOfStudy } from '../../data/fieldsOfStudy'
import { reviewResumeDraft, getResume } from '../../services/resumeDrafts'
import { getJobSeekerPhotoData, getJobSeekerProfile } from '../../services/jobSeekerProfile'
import { resumeFields } from '../../data/jobseekerMockData'
import useApiLoad from '../../hooks/useApiLoad'
import { getCurrentUser } from '../../services/auth'
import { fillResumeFromProfile, importedResumeFields, profileResumeFields, resumeEntries } from '../../utils/resumeEntries'
import {
  applyResumeSuggestion, batchResumeAiFields, collectResumeAiFields, formatRefereeSuggestion, isCurrentSuggestion,
} from '../../utils/resumeAiReview'
import { cropPhoto, initialPhotoCrop, photoBlobToDataUrl } from '../../utils/photoCrop'
import trashIcon from '../../assets/icons/trash.svg'
import '../../styles/jobseeker/ResumeEditor.css'

const educationFields = [
  ['qualification', 'Qualification'], ['institution', 'Institution'],
  ['qualificationLevel', 'Qualification level', false, qualificationLevels],
  ['fieldOfStudy', 'Field of study', false, fieldsOfStudy], ['startDate', 'Start date'], ['endDate', 'End date'],
  ['result', 'Result (e.g. CGPA 3.75 / 4.00)'], ['location', 'Location'], ['additionalDetails', 'Honours and achievements', true],
]
const experienceFields = [
  ['jobTitle', 'Position'], ['company', 'Employer'], ['employmentType', 'Type (e.g. Internship or Full-time)'],
  ['location', 'Location'], ['startDate', 'Start date'], ['endDate', 'End date'],
  ['responsibilities', 'Responsibilities and achievements', true],
]
const skillFields = [['name', 'Skill'], ['proficiency', 'Proficiency', false, ['Beginner', 'Intermediate', 'Advanced']]]
const projectFields = [['name', 'Project name'], ['details', 'Project details', true]]

// A small input component keeps the editor fields consistent and easy to read.
function Field({ label, name, resume, onChange, placeholder, type = 'text', multiline = false, options }) {
  const value = resume[name] ?? ''
  const marked = label.endsWith(' *')
  const props = { name, value, onChange: event => onChange(name, event.target.value), placeholder }
  return (
    <div className={multiline ? 'js-resume-form__multiline' : undefined}>
      <label>
        <span>{marked ? label.slice(0, -2) : label}{marked && <span className="js-required-mark" aria-hidden="true"> *</span>}</span>
        {options ? (
          <select {...props}>
            <option value="">Select {label.toLowerCase()}</option>
            {value && !options.includes(value) && <option>{value}</option>}
            {options.map(option => <option key={option}>{option}</option>)}
          </select>
        ) : name === 'institution' ? <InstitutionInput {...props} />
          : multiline ? <textarea rows={4} {...props} /> : <input type={type} {...props} />}
      </label>
    </div>
  )
}

function ResumeDateField({ name, label, entry, onChange }) {
  const value = entry[name] ?? ''
  const present = name === 'endDate' && value.toLowerCase() === 'present'
  const calendarValue = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''

  return (
    <div className="js-resume-date-field">
      <label>
        {label}
        <input type="date" name={name} value={calendarValue} disabled={present}
          onChange={event => onChange(event.target.value)} />
      </label>
      {value && !calendarValue && !present && <p className="js-small">Saved as {value}. Choose a date to replace it.</p>}
      {name === 'endDate' && <label className="js-resume-present">
        <input type="checkbox" checked={present} onChange={event => onChange(event.target.checked ? 'Present' : '')} />
        Present
      </label>}
    </div>
  )
}

function EntryFields({ title, itemLabel, entries, fields, onChange }) {
  return (
    <Card>
      <div className="js-actions js-resume-form__section-heading">
        <h2>{title}</h2>
        <Button variant="tint" showArrow={false} onClick={() => onChange([...entries, {}])}>
          Add {itemLabel.toLowerCase()}
        </Button>
      </div>
      {!entries.length && <p className="js-resume-editor-empty">No {itemLabel.toLowerCase()}s added yet.</p>}
      {entries.map((entry, index) => (
        <article key={index} className="js-resume-form__entry">
          <header>
            <h3>{itemLabel} {index + 1}</h3>
            <button type="button" className="js-resume-editor-remove"
              aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`} title={`Remove ${itemLabel.toLowerCase()}`}
              onClick={() => onChange(entries.filter((_, i) => i !== index))}>
              <span aria-hidden="true" style={{ '--resume-remove-icon': `url("${trashIcon}")` }} />
            </button>
          </header>
          {entry.dates && <p>Existing date range: {entry.dates}. Enter dates below to replace it.</p>}
          <div className="js-form-grid">
            {fields.map(([name, label, multiline, options]) => {
              const isDate = name === 'startDate' || name === 'endDate'
              function update(value) {
                const newDates = isDate ? { dates: '' } : {}
                onChange(entries.map((item, i) => i === index ? { ...item, ...newDates, [name]: value } : item))
              }
              return isDate
                ? <ResumeDateField key={name} name={name} label={label} entry={entry} onChange={update} />
                : <Field key={name} {...{ name, label, multiline, options }} resume={entry} onChange={(_, value) => update(value)} />
            })}
          </div>
        </article>
      ))}
    </Card>
  )
}

export default function ResumeEditorPage() {
  const { resumeId } = useParams()
  const { state } = useLocation()
  if (state?.working) return <ResumeEditor resumeId={resumeId} existing={state.working} />
  if (!resumeId) return <ResumeEditor />
  return <SavedResumeEditor key={resumeId} resumeId={resumeId} />
}

function SavedResumeEditor({ resumeId }) {
  const result = useApiLoad(getResume, resumeId)
  if (result.status === 'ready') return <ResumeEditor resumeId={resumeId} existing={result.data} />
  return (
    <div className="js-page">
      {result.status === 'loading' ? <p role="status">Loading resume…</p> : <>
        <PageHeading title="Could not load the resume" />
        <Button to="/jobseeker/resume-studio">Back to my resumes</Button>
      </>}
    </div>
  )
}

function ResumeEditor({ resumeId, existing }) {
  const navigate = useNavigate()
  const [resume, setResume] = useState(() => ({
    ...Object.fromEntries(Object.entries(resumeFields).map(([key, value]) => [key, typeof value === 'boolean' ? false : ''])),
    title: '', ...existing, ...resumeEntries(existing ?? {}),
  }))
  const [error, setError] = useState('')
  const [generating, setGenerating] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [aiMessage, setAiMessage] = useState('')
  const [aiError, setAiError] = useState('')
  const [reviews, setReviews] = useState([])
  const [reviewSummary, setReviewSummary] = useState(null)
  const [photoUrl, setPhotoUrl] = useState('')
  const [photoCrop, setPhotoCrop] = useState(initialPhotoCrop)
  const [photoChanged, setPhotoChanged] = useState(false)
  const [useProfilePhoto, setUseProfilePhoto] = useState(Boolean(existing?.useProfilePhoto))
  const [profilePhoto, setProfilePhoto] = useState(existing?.useProfilePhoto ? existing.photo : '')
  const [availableProfilePhoto, setAvailableProfilePhoto] = useState('')
  const [profilePhotoStatus, setProfilePhotoStatus] = useState('loading')
  const [photoCheck, setPhotoCheck] = useState(0)
  const [preparingPreview, setPreparingPreview] = useState(false)
  const photoSource = useProfilePhoto ? profilePhoto : photoUrl || resume.photo

  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl)
  }, [photoUrl])

  useEffect(() => {
    const controller = new AbortController()
    getJobSeekerPhotoData(controller.signal).then(photo => {
      if (controller.signal.aborted) return
      setAvailableProfilePhoto(photo)
      setProfilePhotoStatus('ready')
    }).catch(failure => {
      if (controller.signal.aborted) return
      setAvailableProfilePhoto('')
      setProfilePhotoStatus(failure.response?.status === 404 ? 'missing' : 'error')
      setUseProfilePhoto(false)
    })
    return () => controller.abort()
  }, [photoCheck])
  function updateField(name, value) {
    setResume(current => ({ ...current, [name]: value }))
  }
  async function loadProfile() {
    setError('')
    setProfileMessage('')
    setLoadingProfile(true)
    try {
      const [profile, account] = await Promise.all([getJobSeekerProfile(), getCurrentUser().catch(() => null)])
      const values = profileResumeFields(profile, account)
      setResume(current => fillResumeFromProfile(current, values))
      setProfileMessage('Filled missing fields and added records from your profile. Your existing edits were kept.')
    } catch {
      setError('Could not load your profile. Check your login or enter the details manually.')
    } finally {
      setLoadingProfile(false)
    }
  }
  async function generateWithAi() {
    setAiMessage('')
    setAiError('')
    const local = formatRefereeSuggestion(resume.referees)
    setReviews(local ? [local] : [])
    const { items, skills, missing } = collectResumeAiFields(resume)
    const summary = {
      missing: resume.referees?.trim() ? missing : [...missing, 'Referees'],
      unchanged: resume.referees?.trim() && !local ? ['Referees (formatted locally)'] : [],
      unavailable: [],
    }
    setReviewSummary(summary)
    if (!items.length) {
      if (!local) setAiError('Add resume details before generating suggestions.')
      return
    }
    if (!resume.title.trim()) {
      setAiError('Enter a resume title or target role first.')
      return
    }
    if (items.some(item => item.source.length > 5000)) {
      setAiError('AI review supports up to 5,000 characters per field.')
      return
    }
    setGenerating(true)
    try {
      const byId = new Map()
      for (const batch of batchResumeAiFields(items)) {
        try {
          const suggestions = await reviewResumeDraft({
            title: resume.title.trim(),
            skills: skills.slice(0, 2000),
            fields: batch.map(({ id, section, source }) => ({ id, section, text: source })),
          })
          for (const suggestion of suggestions) byId.set(suggestion.id, suggestion.text)
        } catch (failure) {
          setAiError(failure.response?.data?.message || 'Some suggestions could not be loaded. Try again.')
          break
        }
      }
      const next = items.filter(item => byId.has(item.id) && byId.get(item.id) !== item.source.trim())
        .map(item => ({ ...item, suggestion: byId.get(item.id) }))
      setReviewSummary({ ...summary,
        unchanged: [...summary.unchanged, ...items.filter(item => byId.get(item.id) === item.source.trim()).map(item => item.label)],
        unavailable: items.filter(item => !byId.has(item.id)).map(item => item.label),
      })
      setReviews(local ? [...next, local] : next)
      if (!next.length && !local && byId.size === items.length) setAiMessage('There are no wording changes to apply.')
    } catch (failure) {
      setAiError(failure.response?.data?.message || 'Could not generate suggestions. Try again or continue editing.')
    } finally {
      setGenerating(false)
    }
  }

  function dismissSuggestion(id) {
    setReviews(current => current.filter(review => review.id !== id))
  }
  function uploadPhoto(event) {
    const file = event.target.files[0]
    if (!file) return
    if (
      !['image/jpeg', 'image/png'].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError('Choose a JPG or PNG photo under 2 MB.')
      event.target.value = ''
      return
    }
    setPhotoUrl(URL.createObjectURL(file))
    setUseProfilePhoto(false)
    setPhotoCrop(initialPhotoCrop)
    setPhotoChanged(true)
    setError('')
    event.target.value = ''
  }
  function selectProfilePhoto(checked) {
    setError('')
    if (!checked) {
      setUseProfilePhoto(false)
      setPhotoCrop(initialPhotoCrop)
      setPhotoChanged(Boolean(photoUrl))
      if (!photoUrl && !resume.photo) setResume(current => ({ ...current, includePhoto: false }))
      return
    }
    if (profilePhotoStatus !== 'ready' || !availableProfilePhoto) return
    setProfilePhoto(availableProfilePhoto)
    setUseProfilePhoto(true)
    setPhotoCrop(initialPhotoCrop)
    setPhotoChanged(true)
    setResume(current => ({ ...current, includePhoto: true }))
  }
  async function preview(event) {
    event.preventDefault()
    if (preparingPreview) return
    if (!resume.title.trim() || !resume.name.trim()) {
      setError('Enter a resume title and full name before previewing.')
      return
    }
    setPreparingPreview(true)
    try {
      const source = photoSource
      const photo = photoChanged && source
        ? await photoBlobToDataUrl(await cropPhoto(source, photoCrop))
        : source
      const draft = { ...resume, photo, useProfilePhoto, id: resumeId }
      navigate(`/jobseeker/resume-studio/${resumeId ?? 'new'}/preview`, {
        state: { working: draft },
      })
    } catch {
      setError('Could not prepare the photo. Choose another image and try again.')
    } finally {
      setPreparingPreview(false)
    }
  }
  const fieldProps = { resume, onChange: updateField }
  const visibleReviews = reviews.filter(review => isCurrentSuggestion(resume, review))
  return (
    <form className="js-page js-editor js-resume-editor" onSubmit={preview}>
      <header className="js-resume-editor-heading">
        <PageHeading title={resumeId ? 'Edit your resume' : 'Create a new resume'}
          subtitle="Add your details, then check the A4 preview before saving." />
      </header>
      <div className="js-resume-editor-layout">
        <div className="js-resume-editor-sections">
          <Card title="Import a CV">
            <ResumeImportPanel onImported={data => {
              setResume(current => fillResumeFromProfile(current, importedResumeFields(data)))
            }} />
          </Card>
          <Card>
            <div className="js-actions js-resume-form__section-heading">
              <h2>Resume information</h2>
              <Button variant="tint" onClick={loadProfile} disabled={loadingProfile || generating}>
                {loadingProfile ? 'Loading profile…' : 'Fill from my profile'}
              </Button>
            </div>
            {profileMessage && <p role="status">{profileMessage}</p>}
            <Field label="Resume title *" name="title" {...fieldProps} />
            <div className="js-form-grid">
              <Field label="Full name *" name="name" {...fieldProps} />
              <Field label="Location *" name="location" {...fieldProps} />
              <Field
                label="Email *"
                name="email"
                placeholder="Add email address"
                type="email"
                {...fieldProps}
              />
              <Field
                label="Phone *"
                name="phone"
                placeholder="Add phone number"
                type="tel"
                {...fieldProps}
              />
            </div>
            <Field label="Career objective" name="objective" multiline {...fieldProps} />
          </Card>
          <Card title="Professional links and availability">
            <div className="js-form-grid">
              <Field label="LinkedIn" name="linkedInUrl" {...fieldProps} />
              <Field label="Portfolio" name="portfolioUrl" {...fieldProps} />
              <Field label="Notice period (days)" name="noticePeriodDays" {...fieldProps} />
            </div>
          </Card>
          <EntryFields title="Education" itemLabel="Education record" entries={resume.education}
            fields={educationFields} onChange={education => updateField('education', education)} />
          <EntryFields title="Work experience and internships" itemLabel="Work record" entries={resume.experience}
            fields={experienceFields} onChange={experience => updateField('experience', experience)} />
          {existing?.extraWork && (
            <Card><Field label="Additional work experience" name="extraWork" multiline {...fieldProps} /></Card>
          )}
          <EntryFields title="Skills" itemLabel="Skill" entries={resume.skillEntries}
            fields={skillFields} onChange={skillEntries => updateField('skillEntries', skillEntries)} />
          <EntryFields title="Projects" itemLabel="Project" entries={resume.projects}
            fields={projectFields} onChange={projects => updateField('projects', projects)} />
          <Card title="Additional sections">
            <Field label="Certifications" name="certifications" multiline {...fieldProps} />
            <Field label="Languages and proficiency" name="languages" multiline {...fieldProps} />
            <Field label="Co-curricular activities" name="activities" multiline {...fieldProps} />
            <Field label="Referees (with their permission)" name="referees" multiline {...fieldProps} />
          </Card>
        </div>
        <aside className="js-resume-editor-tools" aria-label="Resume tools">
          <Card title="Resume photo">
            <div className="js-photo-settings">
              <p className="js-small">Optional · JPG or PNG up to 2 MB</p>
              <label className="js-checkbox">
                <input type="checkbox" checked={useProfilePhoto} disabled={profilePhotoStatus !== 'ready' || preparingPreview}
                  onChange={event => selectProfilePhoto(event.target.checked)} />
                Use photo from My Profile
              </label>
              {profilePhotoStatus === 'loading' && <p className="js-note" role="status">Checking your profile photo…</p>}
              {profilePhotoStatus === 'missing' && (
                <p className="js-note">No photo saved in My Profile. Add one there to use this option.</p>
              )}
              {profilePhotoStatus === 'error' && (
                <div>
                  <p className="js-note" role="alert">Could not check your profile photo.</p>
                  <button type="button" className="js-entry-button" onClick={() => {
                    setProfilePhotoStatus('loading')
                    setPhotoCheck(current => current + 1)
                  }}>Try again</button>
                </div>
              )}
              <div className="js-actions">
                <label className="js-upload">
                  Upload photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    disabled={preparingPreview}
                    onChange={uploadPhoto}
                  />
                </label>
                <div>
                  <strong>
                    {photoSource ? 'Photo selected' : 'No photo uploaded'}
                  </strong>
                </div>
              </div>
              <PhotoCropControls source={photoSource} crop={photoCrop} onChange={crop => {
                setPhotoCrop(crop)
                setPhotoChanged(true)
              }} />
              <label className="js-checkbox">
                <input
                  type="checkbox"
                  checked={resume.includePhoto}
                  disabled={!photoSource}
                  onChange={(event) =>
                    setResume({ ...resume, includePhoto: event.target.checked })
                  }
                />
                Include photo in resume
              </label>
              <p className="js-small">
                Adjust the square preview, then tick to include the photo in the exported resume.
              </p>
            </div>
          </Card>
          <Card title="AI wording review" className="js-resume-ai-review">
            <div className="js-resume-ai-description">
              <p>AI suggests clearer wording for sections you’ve filled in. Names, dates, and skill levels stay as entered.</p>
              <p>Review each suggestion and choose whether to apply it.</p>
              <p className="js-resume-ai-privacy"><strong>Before you start</strong> Remove confidential details. Referee formatting runs in your browser.</p>
            </div>
            <Button variant="tint" onClick={generateWithAi} disabled={generating || loadingProfile}>
              {generating ? 'Generating…' : 'Generate with AI'}
            </Button>
            {generating && <p role="status">Gemini is drafting wording for your resume.</p>}
            {aiMessage && <p role="status" className="js-feedback">{aiMessage}</p>}
            {aiError && <p role="alert" className="js-error">{aiError}</p>}
            {reviewSummary && (
              <div className="js-stack" role="status">
                {reviewSummary.missing.length > 0 && <div>
                  <h4>Needs your input</h4>
                  <p>{reviewSummary.missing.join(', ')}.</p>
                </div>}
                {reviewSummary.unchanged.length > 0 && <div>
                  <h4>Reviewed and kept as written</h4>
                  <p>{reviewSummary.unchanged.join(', ')}.</p>
                </div>}
                {reviewSummary.unavailable.length > 0 && <div>
                  <h4>No response for these fields</h4>
                  <p>{reviewSummary.unavailable.join(', ')}. Run the review again to retry.</p>
                </div>}
              </div>
            )}
            {visibleReviews.length > 0 && (
              <div className="js-stack" aria-label="Resume suggestions">
                <h3>Review suggestions</h3>
                {visibleReviews.map(review => (
                  <div className="js-resume-field-polish__review" key={review.id}>
                    <h4>{review.label}</h4>
                    {review.source.trim() && <div><strong>Original</strong><p>{review.source}</p></div>}
                    <div><strong>Suggested wording</strong><p>{review.suggestion}</p></div>
                    <div className="js-actions">
                      <Button showArrow={false} onClick={() => {
                        setResume(current => applyResumeSuggestion(current, review))
                        dismissSuggestion(review.id)
                      }}>Accept</Button>
                      <Button variant="tint" showArrow={false} onClick={() => dismissSuggestion(review.id)}>Keep original</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </aside>
      </div>
      {error && (
        <p role="alert" className="js-error">
          {error}
        </p>
      )}
      <div className="js-actions js-resume-editor-footer">
        <Button to="/jobseeker/resume-studio" variant="tint">Back to my resumes</Button>
        <Button type="submit" disabled={preparingPreview}>
          {preparingPreview ? 'Preparing preview…' : resumeId ? 'Preview resume' : 'Generate resume draft'}
        </Button>
      </div>
    </form>
  )
}
