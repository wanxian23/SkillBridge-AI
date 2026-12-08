import { useEffect, useState } from 'react'
import AuthMessage from '../../../components/auth/AuthMessage'
import {
  getCompanyVerification,
  getRecruiterProfile,
  updateRecruiterProfile,
} from '../../../services/recruiter'
import { Button } from '../HrShared'

const emptyProfile = {
  name: '',
  email: '',
  phone: '',
  companyDisplayName: '',
  registeredCompanyName: '',
  companyRegistrationNumber: '',
  companyWebsite: '',
  companyAddress: '',
  companyDescription: '',
  jobPosition: '',
}

const verificationPaths = {
  NOT_SUBMITTED: '1',
  PENDING: '3',
  CHANGES_REQUESTED: '4',
  REJECTED: '5',
  APPROVED: '6',
}

const verificationCopy = {
  NOT_SUBMITTED: {
    title: 'Not verified',
    detail: 'Submit your company details for review before recruiting.',
    action: 'Start verification',
  },
  PENDING: {
    title: 'Awaiting review',
    detail: 'Your company details are being checked by an administrator.',
    action: 'View submission',
  },
  CHANGES_REQUESTED: {
    title: 'Changes requested',
    detail: 'Review the administrator’s feedback before resubmitting your details.',
    action: 'View requested changes',
  },
  REJECTED: {
    title: 'Action required',
    detail: 'Review the decision and update your company verification details.',
    action: 'Review decision',
  },
  APPROVED: {
    title: 'Verified',
    detail: 'Your company has been approved to publish vacancies and review applicants.',
    action: 'View verification',
  },
}

const recruiterFields = [
  { name: 'name', label: 'Company representative (PIC)', required: true },
  { name: 'jobPosition', label: 'Job position', required: true },
]

const companyFields = [
  { name: 'companyDisplayName', label: 'Company display name', required: true },
  { name: 'companyWebsite', label: 'Company website', type: 'url' },
  { name: 'companyAddress', label: 'Company address', required: true },
  { name: 'companyDescription', label: 'About the company', multiline: true },
]

function ProfileField({ label, name, value, onChange, type = 'text', required = false, multiline }) {
  return (
    <label className="hr-field">
      <span>{label}</span>
      {multiline ? <textarea name={name} value={value ?? ''} onChange={onChange} rows={3} /> : <input
        name={name}
        type={type}
        value={value ?? ''}
        onChange={onChange}
        required={required}
      />}
    </label>
  )
}

function ProfileFields({ fields, profile, onChange }) {
  if (onChange) {
    return fields.map(field => <ProfileField key={field.name} {...field}
      value={profile[field.name]} onChange={onChange} />)
  }

  return (
    <dl className="hr-company-profile-details">
      {fields.map(({ name, label, type }) => {
        const value = profile[name]
        return (
          <div key={name}>
            <dt>{label}</dt>
            <dd>{type === 'url' && /^https?:\/\//i.test(value || '')
              ? <a href={value} target="_blank" rel="noopener noreferrer">{value}</a>
              : value || 'Not provided'}</dd>
          </div>
        )
      })}
    </dl>
  )
}

export function CompanyProfilePage({ go, editing, onSaved }) {
  const [profile, setProfile] = useState(null)
  const [status, setStatus] = useState('NOT_SUBMITTED')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveDialog, setSaveDialog] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getRecruiterProfile(controller.signal),
      getCompanyVerification(controller.signal),
    ]).then(
      ([savedProfile, verification]) => {
        if (controller.signal.aborted) return
        setProfile({ ...emptyProfile, ...savedProfile })
        setStatus(verification.status || 'NOT_SUBMITTED')
        setLoading(false)
      },
      () => {
        if (!controller.signal.aborted) {
          setError('Could not load your company profile. Refresh the page to try again.')
          setLoading(false)
        }
      },
    )

    return () => controller.abort()
  }, [])

  function updateField(event) {
    const { name, value } = event.target
    setProfile(current => ({ ...current, [name]: value }))
  }

  async function saveProfile() {
    if (saving) return
    setSaving(true)
    setError('')

    try {
      const savedProfile = await updateRecruiterProfile(profile)
      setProfile({ ...emptyProfile, ...savedProfile })
      onSaved(savedProfile)
      setSaveDialog('success')
    } catch (requestError) {
      setSaveDialog(null)
      setError(requestError.response?.data?.message || 'Could not save your company profile.')
    } finally {
      setSaving(false)
    }
  }

  const copy = verificationCopy[status] || verificationCopy.NOT_SUBMITTED

  if (loading) return <p role="status">Loading company profile…</p>
  if (!profile) return <p role="alert" className="hr-form-error">{error}</p>

  const profileSections = (
    <div className="hr-company-form-column">
      <section className="hr-card hr-company-recruiter">
        <h2>Recruiter information</h2>
        <div className={editing ? 'hr-form-grid' : undefined}>
          <ProfileFields fields={recruiterFields} profile={profile} onChange={editing ? updateField : undefined} />
        </div>
      </section>
      <section className="hr-card hr-company-public">
        <h2>Public company information</h2>
        <ProfileFields fields={companyFields} profile={profile} onChange={editing ? updateField : undefined} />
        {editing && <small>This information helps applicants understand your company before applying.</small>}
      </section>
    </div>
  )

  return (
    <>
      <header className="hr-page-title hr-company-heading">
        <div>
          <h1>{editing ? 'Edit company profile' : 'Company profile'}</h1>
          <p>{editing
            ? 'Update your recruiter and public company information.'
            : 'Review the company information job seekers see on your vacancies.'}</p>
        </div>
        {!editing && <Button type="button" onClick={() => go('company/edit')}>Edit profile</Button>}
      </header>

      {error && <p className="hr-form-error" role="alert">{error}</p>}

      {editing ? (
        <form className="hr-company-edit" onSubmit={event => {
          event.preventDefault()
          if (!saving) setSaveDialog('confirm')
        }}>
          {profileSections}
          <div className="hr-company-actions">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save company profile'}
            </Button>
            <Button type="button" kind="secondary" disabled={saving} onClick={() => go('company')}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="hr-company-layout">
          {profileSections}
          <aside className="hr-card hr-company-verification">
            <h2>Company verification</h2>
            <div className="hr-company-verification-status" data-status={status}>
              <strong>{copy.title}</strong>
              <p>{copy.detail}</p>
            </div>
            <h3>Registered details</h3>
            <dl>
              <div>
                <dt>Registered company name</dt>
                <dd>{profile.registeredCompanyName || 'Not provided yet'}</dd>
              </div>
              <div>
                <dt>SSM registration number</dt>
                <dd>{profile.companyRegistrationNumber || 'Not provided yet'}</dd>
              </div>
            </dl>
            <Button type="button" kind="secondary" onClick={() => go(`verification/${verificationPaths[status] || '1'}`)}>
              {copy.action}
            </Button>
          </aside>
        </div>
      )}
      {saveDialog === 'confirm' && (
        <AuthMessage
          label="Confirmation"
          title="Save company profile changes?"
          message="Your recruiter and public company information will be updated."
          action={{ label: saving ? 'Saving…' : 'Save changes', run: saveProfile, disabled: saving, keepOpen: true }}
          secondary={saving ? undefined : { label: 'Cancel', run: () => setSaveDialog(null) }}
          onDismiss={saving ? undefined : () => setSaveDialog(null)}
        />
      )}
      {saveDialog === 'success' && (
        <AuthMessage
          label="Success"
          title="Company profile saved"
          message="Your changes have been saved."
          action={{ label: 'View company profile', run: () => go('company') }}
          onDismiss={() => go('company')}
        />
      )}
    </>
  )
}
