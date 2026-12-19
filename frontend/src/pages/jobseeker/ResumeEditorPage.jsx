import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import { reviewResumeDraft, getResume } from '../../services/resumeDrafts'
import { getJobSeekerProfile } from '../../services/jobSeekerProfile'
import { resumeFields } from '../../data/jobseekerMockData'
import useApiLoad from '../../hooks/useApiLoad'
import { getCurrentUser } from '../../services/auth'
import { fillResumeFromProfile, profileResumeFields, resumeEntries } from '../../utils/resumeEntries'
import { applyResumeSuggestion, collectResumeAiFields, formatRefereeSuggestion, isCurrentSuggestion } from '../../utils/resumeAiReview'

const educationFields = [
  ['qualification', 'Qualification'], ['institution', 'Institution'], ['qualificationLevel', 'Qualification level'],
  ['fieldOfStudy', 'Field of study'], ['startDate', 'Start date or year'], ['endDate', 'End date, year or Present'],
  ['result', 'Result (e.g. CGPA 3.75 / 4.00)'], ['location', 'Location'], ['additionalDetails', 'Honours and achievements', true],
]
const experienceFields = [
  ['jobTitle', 'Position'], ['company', 'Employer'], ['employmentType', 'Type (e.g. Internship or Full-time)'],
  ['location', 'Location'], ['startDate', 'Start date or year'], ['endDate', 'End date, year or Present'],
  ['responsibilities', 'Responsibilities and achievements', true],
]
const skillFields = [['name', 'Skill'], ['proficiency', 'Proficiency'], ['description', 'How you applied this skill', true]]

// A small input component keeps the editor fields consistent and easy to read.
function Field({ label, name, resume, onChange, placeholder, type = 'text', multiline = false }) {
  const value = resume[name] ?? ''
  const props = { name, value, onChange: event => onChange(name, event.target.value), placeholder }
  return (
    <div className={multiline ? 'js-resume-form__multiline' : undefined}>
      <label>
        {label}
        {multiline ? <textarea rows={4} {...props} /> : <input type={type} {...props} />}
      </label>
    </div>
  )
}

function EntryFields({ title, itemLabel, entries, fields, onChange }) {
  return (
    <>
      <div className="js-actions js-resume-form__section-heading">
        <h3 className="js-accent">{title}</h3>
        <Button variant="tint" showArrow={false} onClick={() => onChange([...entries, {}])}>
          Add {itemLabel.toLowerCase()}
        </Button>
      </div>
      {entries.map((entry, index) => (
        <Card key={index} title={`${itemLabel} ${index + 1}`}>
          {entry.dates && <p>Existing date range: {entry.dates}. Enter dates below to replace it.</p>}
          <div className="js-form-grid">
            {fields.map(([name, label, multiline]) => (
              <Field key={name} {...{ name, label, multiline }} resume={entry} onChange={(_, value) => {
                const newDates = name === 'startDate' || name === 'endDate' ? { dates: '' } : {}
                onChange(entries.map((item, i) => i === index ? { ...item, ...newDates, [name]: value } : item))
              }} />
            ))}
          </div>
          <div className="js-actions">
            <Button variant="tint" showArrow={false} onClick={() => onChange(entries.filter((_, i) => i !== index))}>
              Remove {itemLabel.toLowerCase()} {index + 1}
            </Button>
          </div>
        </Card>
      ))}
    </>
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
    if (items.length > 100 || items.some(item => item.source.length > 5000)) {
      setAiError('AI review supports up to 100 filled fields and 5,000 characters per field.')
      return
    }
    setGenerating(true)
    try {
      const suggestions = await reviewResumeDraft({
        title: resume.title.trim(),
        skills: skills.slice(0, 2000),
        fields: items.map(({ id, section, source }) => ({ id, section, text: source })),
      })
      const byId = new Map(suggestions.map(item => [item.id, item.text]))
      const next = items.filter(item => byId.has(item.id) && byId.get(item.id) !== item.source.trim())
        .map(item => ({ ...item, suggestion: byId.get(item.id) }))
      setReviewSummary({ ...summary,
        unchanged: [...summary.unchanged, ...items.filter(item => byId.get(item.id) === item.source.trim()).map(item => item.label)],
        unavailable: items.filter(item => !byId.has(item.id)).map(item => item.label),
      })
      setReviews(local ? [...next, local] : next)
      if (!next.length && !local && suggestions.length) setAiMessage('There are no wording changes to apply.')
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
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setResume({ ...resume, photo: reader.result })
      setError('')
    }
    reader.readAsDataURL(file)
  }
  function preview(event) {
    event.preventDefault()
    if (!resume.title.trim() || !resume.name.trim()) {
      setError('Enter a resume title and full name before previewing.')
      return
    }
    const draft = {
      ...resume,
      id: resumeId,
    }
    navigate(`/jobseeker/resume-studio/${resumeId ?? 'new'}/preview`, {
      state: { working: draft },
    })
  }
  const fieldProps = { resume, onChange: updateField }
  const visibleReviews = reviews.filter(review => isCurrentSuggestion(resume, review))
  return (
    <form className="js-page js-editor" onSubmit={preview}>
      <PageHeading
        title={resumeId ? 'Edit your resume' : 'Create a new resume'}
        subtitle={
          resumeId
            ? 'Edit the source fields; the preview keeps the same Qarera section order and alignment.'
            : 'Use the Qarera layout, check required details, then generate your draft.'
        }
      />
      <div className="js-columns js-profile-columns">
        <Card title="Resume information" className="js-resume-form">
          <div className="js-actions">
            <Button variant="tint" onClick={loadProfile} disabled={loadingProfile || generating}>
              {loadingProfile ? 'Loading profile…' : 'Fill from my profile'}
            </Button>
          </div>
          {profileMessage && <p role="status">{profileMessage}</p>}
          <Field label="Resume title" name="title" {...fieldProps} />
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
          <h3 className="js-accent">Professional links and availability</h3>
          <div className="js-form-grid">
            <Field label="LinkedIn" name="linkedInUrl" {...fieldProps} />
            <Field label="Portfolio" name="portfolioUrl" {...fieldProps} />
            <Field label="Notice period (days)" name="noticePeriodDays" {...fieldProps} />
          </div>
          <EntryFields title="Education" itemLabel="Education record" entries={resume.education}
            fields={educationFields} onChange={education => updateField('education', education)} />
          <EntryFields title="Work experience and internships" itemLabel="Work record" entries={resume.experience}
            fields={experienceFields} onChange={experience => updateField('experience', experience)} />
          {existing?.extraWork && (
            <Field label="Additional work experience" name="extraWork" multiline {...fieldProps} />
          )}
          <EntryFields title="Skills" itemLabel="Skill" entries={resume.skillEntries}
            fields={skillFields} onChange={skillEntries => updateField('skillEntries', skillEntries)} />
          <Field label="Other skills" name="skills" placeholder="Java, SQL, Git" {...fieldProps} />
          <Field label="Skill evidence" name="skillEvidence" multiline
            placeholder="Describe a task, achievement, or result that demonstrates your skills" {...fieldProps} />
          <h3 className="js-accent">Projects</h3>
          <Field label="Project name" name="project" {...fieldProps} />
          <Field label="Project details" name="projectDescription" multiline {...fieldProps} />
          <h3 className="js-accent">Additional sections</h3>
          <Field label="Certifications" name="certifications" multiline {...fieldProps} />
          <Field label="Languages and proficiency" name="languages" multiline {...fieldProps} />
          <Field label="Co-curricular activities" name="activities" multiline {...fieldProps} />
          <Field label="Referees (with their permission)" name="referees" multiline {...fieldProps} />
        </Card>
        <div className="js-stack">
          <Card title="Qarera · Malaysia">
            <p className="js-small">A4 · Single column · Dates aligned right</p>
            <div className="js-photo-settings">
              <div className="js-between">
                <h3>Resume photo</h3>
                <span className="js-small">Optional</span>
              </div>
              <div className="js-actions">
                <label className="js-upload">
                  Upload photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={uploadPhoto}
                  />
                </label>
                <div>
                  <strong>
                    {resume.photo ? 'Photo uploaded' : 'No photo uploaded'}
                  </strong>
                  <p className="js-note">JPG or PNG · Max 2 MB</p>
                </div>
              </div>
              <label className="js-checkbox">
                <input
                  type="checkbox"
                  checked={resume.includePhoto}
                  disabled={!resume.photo}
                  onChange={(event) =>
                    setResume({ ...resume, includePhoto: event.target.checked })
                  }
                />
                Include photo in resume
              </label>
              <p className="js-small">
                Upload first, then tick to include it. Unticked means no photo
                in the exported resume.
              </p>
            </div>
          </Card>
          <Card>
            <h3 className="js-accent">Before generating</h3>
            <p className="js-small">
              Missing details are flagged in the draft. Complete required fields
              before export; empty optional sections are omitted.
            </p>
            <p className="js-small">
              AI can refine wording, not create qualifications, employers, dates
              or achievements.
            </p>
            <p className="js-small">
              Generate with AI reviews your filled resume text sections together. Review each suggestion before applying it.
              Remove confidential details from the text first. Referee formatting runs in your browser.
            </p>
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
                    <div><strong>Suggestion</strong><p>{review.suggestion}</p></div>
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
        </div>
      </div>
      {error && (
        <p role="alert" className="js-error">
          {error}
        </p>
      )}
      <div>
        <Button type="submit">
          {resumeId ? 'Preview resume' : 'Generate resume draft'}
        </Button>
      </div>
      {!resumeId && (
        <div>
          <Button to="/jobseeker/resume-studio" variant="tint">
            Back to my resumes
          </Button>
        </div>
      )}
    </form>
  )
}
