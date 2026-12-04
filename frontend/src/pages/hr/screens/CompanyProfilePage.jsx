import { useEffect, useState } from 'react'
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
  REJECTED: '5',
  APPROVED: '6',
}

const verificationCopy = {
  NOT_SUBMITTED: {
    title: 'Not verified',
    detail: 'Submit your company details for review before recruiting.',
  },
  PENDING: {
    title: 'Awaiting review',
    detail: 'Your company details are being checked by an administrator.',
  },
  REJECTED: {
    title: 'Action required',
    detail: 'Review the decision and update your company verification details.',
  },
  APPROVED: {
    title: 'Verified',
    detail: 'Your company has been approved to publish vacancies and review applicants.',
  },
}

function ProfileField({ label, name, value, onChange, type = 'text', required = false }) {
  return (
    <label className="hr-field">
      <span>{label}</span>
      <input
        name={name}
        type={type}
        value={value ?? ''}
        onChange={onChange}
        required={required}
      />
    </label>
  )
}

export function CompanyProfilePage({ go, flash }) {
  const [profile, setProfile] = useState(emptyProfile)
  const [status, setStatus] = useState('NOT_SUBMITTED')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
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

  async function saveProfile(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      const savedProfile = await updateRecruiterProfile(profile)
      setProfile({ ...emptyProfile, ...savedProfile })
      flash('Company profile saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save your company profile.')
    } finally {
      setSaving(false)
    }
  }

  const copy = verificationCopy[status] || verificationCopy.NOT_SUBMITTED

  if (loading) return <p role="status">Loading company profile…</p>

  return (
    <>
      <header className="hr-page-title">
        <h1>Company profile</h1>
        <p>Manage the company information job seekers see on your vacancies.</p>
      </header>

      {error && <p className="hr-form-error" role="alert">{error}</p>}

      <form onSubmit={saveProfile}>
        <div className="hr-company-layout">
          <div className="hr-company-form-column">
            <section className="hr-card hr-company-public">
              <h2>Public company information</h2>
              <ProfileField
                label="Company display name"
                name="companyDisplayName"
                value={profile.companyDisplayName}
                onChange={updateField}
                required
              />
              <ProfileField
                label="Company website"
                name="companyWebsite"
                value={profile.companyWebsite}
                onChange={updateField}
                type="url"
              />
              <ProfileField
                label="Company address"
                name="companyAddress"
                value={profile.companyAddress}
                onChange={updateField}
                required
              />
              <label className="hr-field">
                <span>About the company</span>
                <textarea
                  name="companyDescription"
                  value={profile.companyDescription}
                  onChange={updateField}
                  rows="3"
                />
              </label>
              <small>This information helps applicants understand your company before applying.</small>
            </section>

            <section className="hr-card hr-company-recruiter">
              <h2>Recruiter information</h2>
              <div className="hr-form-grid">
                <ProfileField
                  label="Recruiter"
                  name="name"
                  value={profile.name}
                  onChange={updateField}
                  required
                />
                <ProfileField
                  label="Job position"
                  name="jobPosition"
                  value={profile.jobPosition}
                  onChange={updateField}
                  required
                />
              </div>
              <small>Your role identifies you as the company representative.</small>
            </section>
          </div>

          <aside className="hr-card hr-company-verification">
            <h2>Company verification</h2>
            <strong>{copy.title}</strong>
            <p>{copy.detail}</p>
            <button type="button" onClick={() => go(`verification/${verificationPaths[status] || '1'}`)}>
              View verification
            </button>
            <h3>Updating registered details?</h3>
            <p>Use the verification flow to submit changes to your registered company name, registration number or supporting evidence.</p>
            <dl>
              <dt>Registered company</dt>
              <dd>{profile.registeredCompanyName || 'Not provided yet'}</dd>
              <dt>SSM registration number</dt>
              <dd>{profile.companyRegistrationNumber || 'Not provided yet'}</dd>
            </dl>
          </aside>
        </div>

        <div className="hr-company-actions">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save company profile'}
          </Button>
          <Button
            type="button"
            kind="secondary"
            onClick={() => go(`verification/${verificationPaths[status] || '1'}`)}
          >
            Verification details
          </Button>
        </div>
      </form>
    </>
  )
}
