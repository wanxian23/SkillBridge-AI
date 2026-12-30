import { useEffect, useState } from 'react'
import AuthMessage from '../../../components/auth/AuthMessage'
import editIcon from '../../../assets/icons/pencil-square.svg'
import {
  getCompanyVerification,
  getLatestRecruiterProfileChangeRequest,
  getRecruiterProfile,
  fileToBase64,
  submitRecruiterProfileChangeRequest,
  updateRecruiterProfile,
} from '../../../services/recruiter'
import { Button, SideIcon } from '../HrShared'
import CompanyEvidenceUpload from '../CompanyEvidenceUpload'
import '../../../styles/hr-company-profile.css'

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
  { name: 'email', label: 'Account email', readOnly: true },
  { name: 'jobPosition', label: 'Job position', required: true },
]
const editableRecruiterFields = [
  ...recruiterFields.filter(field => !field.readOnly),
  ...recruiterFields.filter(field => field.readOnly),
]

const companyFields = [
  { name: 'companyDisplayName', label: 'Company display name', required: true },
  { name: 'companyWebsite', label: 'Company website', type: 'url' },
  { name: 'companyAddress', label: 'Company address', required: true, multiline: true, rows: 2 },
  { name: 'companyDescription', label: 'About the company', multiline: true, rows: 4 },
]

function ProfileField({
  label,
  name,
  value,
  onChange,
  type = 'text',
  required = false,
  multiline = false,
  rows = 3,
  readOnly = false,
}) {
  let input

  if (readOnly) {
    input = <input className="hr-field-readonly" name={name} value={value ?? ''} placeholder="Not provided" readOnly />
  } else if (multiline) {
    input = (
      <textarea
        name={name}
        value={value ?? ''}
        onChange={onChange}
        rows={rows}
        required={required}
      />
    )
  } else {
    input = (
      <input
        name={name}
        type={type}
        value={value ?? ''}
        onChange={onChange}
        required={required}
      />
    )
  }

  return (
    <label className={`hr-field${readOnly || multiline ? ' hr-company-edit-field--wide' : ''}`}>
      <span>{label}{required && <span className="hr-company-required" aria-hidden="true"> *</span>}</span>
      {input}
    </label>
  )
}

function ProfileFields({ fields, profile, onChange, publicCompany = false }) {
  if (onChange) {
    return fields.map(field => (
      <ProfileField
        key={field.name}
        {...field}
        value={profile[field.name]}
        onChange={onChange}
      />
    ))
  }

  return (
    <dl className={`hr-company-profile-details${publicCompany ? ' hr-company-public-details' : ''}`}>
      {fields.map(({ name, label, type }) => {
        const value = profile[name]
        return (
          <div key={name} data-field={name}>
            <dt>{label}</dt>
            <dd>
              {type === 'url' && /^https?:\/\//i.test(value || '') ? (
                <a href={value} target="_blank" rel="noopener noreferrer">
                  {value}
                  {publicCompany && <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
                    strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 3h4v4m0-4L7 9m0-5H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V9" />
                  </svg>}
                </a>
              ) : (
                value || <span className="hr-company-profile-details__missing">Not provided</span>
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

const profileChangeStatusLabels = {
  PENDING: 'Pending review',
  APPROVED: 'Approved',
  CHANGES_REQUESTED: 'Changes requested',
  REJECTED: 'Rejected',
}

function ProfileChangeRequestStatus({ request }) {
  const dismissible = request.status === 'APPROVED' || request.status === 'REJECTED'
  const dismissalKey = `skillbridge.hr.dismissed-${request.status.toLowerCase()}-profile-change`
  const [dismissed, setDismissed] = useState(() => {
    try {
      return dismissible && window.localStorage.getItem(dismissalKey) === String(request.id)
    } catch {
      return false
    }
  })
  const pending = request.status === 'PENDING'
  const registeredNameChanged = request.currentRegisteredCompanyName
    && request.requestedRegisteredCompanyName
    && request.currentRegisteredCompanyName !== request.requestedRegisteredCompanyName
  const requestLabel = registeredNameChanged
    ? 'SSM company name update'
    : request.requestType === 'SSM_DOCUMENT_UPDATE' ? 'SSM document update' : 'Profile change request'
  const currentDetails = registeredNameChanged
    ? 'Your current registered company name and SSM document'
    : request.requestType === 'SSM_DOCUMENT_UPDATE' ? 'Your approved SSM document' : 'Your approved representative and address'
  const date = request.reviewedAt || request.submittedAt
  const note = request.reason?.trim()

  function dismissStatus() {
    setDismissed(true)
    try {
      window.localStorage.setItem(dismissalKey, String(request.id))
    } catch {
      // The status can still be dismissed for the current page.
    }
  }

  if (dismissible && dismissed) return null

  return (
    <section className="hr-profile-change-status" data-status={request.status} aria-label={requestLabel}>
      <span className="hr-profile-change-icon"><SideIcon type="document" /></span>
      <div className="hr-profile-change-content">
        <header>
          <h2>{requestLabel}</h2>
          <span className="hr-profile-change-badge">{profileChangeStatusLabels[request.status] ?? request.status}</span>
        </header>
        <div className="hr-profile-change-meta">
          <span>Reference {request.id}</span>
          {date && <time dateTime={date}>
            {request.reviewedAt ? 'Reviewed' : 'Submitted'} {new Date(date).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' })}
          </time>}
        </div>
        {pending && <p className="hr-profile-change-pending">{currentDetails} will stay in use until the review is complete.</p>}
        {note && !pending && (
          <section className="hr-profile-change-note">
            <h3>Administrator’s note</h3>
            <p>{note}</p>
          </section>
        )}
      </div>
      {dismissible && (
        <button type="button" className="hr-profile-change-dismiss" onClick={dismissStatus}
          aria-label="Dismiss request status">×</button>
      )}
    </section>
  )
}

export function CompanyProfilePage({ go, editing, onSaved }) {
  const [profile, setProfile] = useState(null)
  const [initialProfile, setInitialProfile] = useState(null)
  const [changeRequest, setChangeRequest] = useState(null)
  const [status, setStatus] = useState('NOT_SUBMITTED')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveDialog, setSaveDialog] = useState(null)
  const [error, setError] = useState('')
  const [registrationEvidence, setRegistrationEvidence] = useState(null)
  const [authorityEvidence, setAuthorityEvidence] = useState(null)
  const [ssmDocumentOnly, setSsmDocumentOnly] = useState(false)
  const [requestedRegisteredCompanyName, setRequestedRegisteredCompanyName] = useState('')
  const [declarationConfirmed, setDeclarationConfirmed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getRecruiterProfile(controller.signal),
      getCompanyVerification(controller.signal),
      getLatestRecruiterProfileChangeRequest(controller.signal).catch(() => null),
    ]).then(
      ([savedProfile, verification, latestChange]) => {
        if (controller.signal.aborted) return
        setProfile({ ...emptyProfile, ...savedProfile })
        setInitialProfile({ ...emptyProfile, ...savedProfile })
        setRequestedRegisteredCompanyName(savedProfile.registeredCompanyName || '')
        setChangeRequest(latestChange)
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
      const picChanged = profile.name.trim() !== initialProfile.name.trim()
      const addressChanged = profile.companyAddress.trim() !== initialProfile.companyAddress.trim()
      const documentOnlyRequest = ssmDocumentOnly && !picChanged && !addressChanged
      const needsReview = picChanged || addressChanged || documentOnlyRequest
      let changeSubmission = null

      if (needsReview) {
        if (!declarationConfirmed) {
          throw new Error('Confirm that you are authorised to request these changes.')
        }
        if ((addressChanged || documentOnlyRequest) && !registrationEvidence) {
          throw new Error('Upload current SSM company or registered-address evidence.')
        }
        if (picChanged && !authorityEvidence) {
          throw new Error('Upload a letter authorising the new company representative.')
        }

      const evidencePayload = async file => {
        if (!file) return {}

        return {
          name: file.name,
          type: file.type,
          data: await fileToBase64(file),
        }
      }
        const [registrationFile, authorityFile] = await Promise.all([
          evidencePayload(registrationEvidence),
          evidencePayload(authorityEvidence),
        ])
        changeSubmission = {
          companyRepresentative: profile.name,
          companyAddress: profile.companyAddress,
          registeredCompanyName: requestedRegisteredCompanyName.trim(),
          registrationEvidenceName: registrationFile.name,
          registrationEvidenceType: registrationFile.type,
          registrationEvidenceData: registrationFile.data,
          authorityEvidenceName: authorityFile.name,
          authorityEvidenceType: authorityFile.type,
          authorityEvidenceData: authorityFile.data,
          ssmDocumentOnly: documentOnlyRequest,
          declarationConfirmed,
        }
      }

      const savedProfile = await updateRecruiterProfile({
        ...profile,
        name: initialProfile.name,
        companyAddress: initialProfile.companyAddress,
        registeredCompanyName: initialProfile.registeredCompanyName,
      })
      if (changeSubmission) {
        const pendingChange = await submitRecruiterProfileChangeRequest(changeSubmission)
        setChangeRequest(pendingChange)
      }

      setProfile({ ...emptyProfile, ...savedProfile })
      setInitialProfile({ ...emptyProfile, ...savedProfile })
      setRequestedRegisteredCompanyName(savedProfile.registeredCompanyName || '')
      onSaved(savedProfile)
      const nextDialog = needsReview
        ? documentOnlyRequest ? 'document-pending' : 'review-pending'
        : 'success'
      setSaveDialog(nextDialog)
    } catch (requestError) {
      setSaveDialog(null)
      setError(
        requestError.response?.data?.message
          || requestError.message
          || 'Could not save your company profile.',
      )
    } finally {
      setSaving(false)
    }
  }

  const copy = verificationCopy[status] || verificationCopy.NOT_SUBMITTED

  if (loading) {
    return <p role="status">Loading company profile…</p>
  }

  if (!profile || !initialProfile) {
    return (
      <p
        role={error ? 'alert' : 'status'}
        className={error ? 'hr-form-error' : undefined}
      >
        {error || 'Loading company profile…'}
      </p>
    )
  }

  const picChanged = profile.name.trim() !== initialProfile.name.trim()
  const addressChanged = profile.companyAddress.trim() !== initialProfile.companyAddress.trim()
  const identityChanged = picChanged || addressChanged
  const documentOnly = ssmDocumentOnly && !identityChanged
  const showSsmOption = status === 'APPROVED' && !identityChanged

  const profileSections = (
    <>
      <section className={editing ? 'hr-card hr-form-card' : 'hr-card hr-company-recruiter'} aria-labelledby="hr-company-recruiter-title">
        <h2 className={editing ? 'hr-vacancy-detail__section-heading' : 'hr-company-section-title'} id="hr-company-recruiter-title">
          <span><SideIcon type="person" /></span>
          Recruiter information
        </h2>
        <div className={editing ? 'hr-form-grid' : undefined}>
          <ProfileFields
            fields={editing ? editableRecruiterFields : recruiterFields}
            profile={profile}
            onChange={editing ? updateField : undefined}
          />
        </div>
      </section>
      <section className={editing ? 'hr-card hr-form-card' : 'hr-card hr-company-public'} aria-labelledby="hr-company-public-title">
        <h2 className={editing ? 'hr-vacancy-detail__section-heading' : 'hr-company-section-title'} id="hr-company-public-title">
          <span><SideIcon type="building" /></span>
          Public company information
        </h2>
        <div className={editing ? 'hr-form-grid' : undefined}>
          <ProfileFields fields={companyFields} profile={profile} onChange={editing ? updateField : undefined}
            publicCompany={!editing} />
        </div>
      </section>
    </>
  )

  return (
    <>
      {editing ? (
        <header className="hr-page-title hr-company-editor-heading">
          <h1>Edit company profile</h1>
          <p>Update your recruiter and public company information.</p>
        </header>
      ) : (
        <header className="hr-page-title hr-company-heading hr-company-heading--overview">
          <div>
            <h1>Company profile</h1>
            <p>Review the company information job seekers see on your vacancies.</p>
          </div>
          <Button type="button" onClick={() => go('company/edit')}>
            <span className="hr-company-edit-icon" aria-hidden="true" style={{ '--edit-icon': `url("${editIcon}")` }} />
            Edit profile
          </Button>
        </header>
      )}

      {error && <p className="hr-form-error" role="alert">{error}</p>}
      {changeRequest && <ProfileChangeRequestStatus key={`${changeRequest.id}:${changeRequest.status}`} request={changeRequest} />}

      {editing ? (
        <form
          className="hr-editor-layout hr-editor-figma hr-company-editor-layout"
          onSubmit={event => {
            event.preventDefault()
            if (!saving) setSaveDialog('confirm')
          }}
        >
          <div className="hr-editor-main">
            {profileSections}
            {(showSsmOption || identityChanged || documentOnly) && (
              <section className="hr-card hr-form-card" aria-labelledby="hr-company-ssm-title">
                <h2 className="hr-vacancy-detail__section-heading" id="hr-company-ssm-title">
                  <span><SideIcon type="shield" /></span> {identityChanged ? 'Changes requiring review' : 'SSM registration'}
                </h2>
                <div className="hr-company-edit-review">
                  {showSsmOption && (
                    <label className="hr-profile-change-declaration hr-company-edit-choice">
                      <input type="checkbox" checked={ssmDocumentOnly}
                        onChange={event => setSsmDocumentOnly(event.target.checked)} />
                      <span>
                        <strong>Update SSM document or registered company name</strong>
                        <small>Upload an updated company profile from SSM for admin review.</small>
                      </span>
                    </label>
                  )}
                  {(identityChanged || documentOnly) && (
                    <>
                      <p>Your approved details stay active until an administrator approves these changes.</p>
                      {documentOnly && (
                        <ProfileField label="Registered company name on the updated SSM document" required
                          name="requestedRegisteredCompanyName" value={requestedRegisteredCompanyName}
                          onChange={event => setRequestedRegisteredCompanyName(event.target.value)} />
                      )}
                      <div className="hr-company-edit-evidence">
                        {(addressChanged || documentOnly) && (
                          <CompanyEvidenceUpload heading="h3" title={documentOnly ? 'Updated SSM company profile' : 'SSM or registered address evidence'}
                            detail="Accepted formats are PDF, JPG and PNG." file={registrationEvidence}
                            onChange={event => setRegistrationEvidence(event.target.files?.[0] || null)} />
                        )}
                        {picChanged && (
                          <CompanyEvidenceUpload heading="h3" title="Representative authorisation letter"
                            detail="Accepted formats are PDF, JPG and PNG." file={authorityEvidence}
                            onChange={event => setAuthorityEvidence(event.target.files?.[0] || null)} />
                        )}
                      </div>
                      <label className="hr-profile-change-declaration hr-company-edit-choice">
                        <input type="checkbox" checked={declarationConfirmed}
                          onChange={event => setDeclarationConfirmed(event.target.checked)} />
                        <span>I am authorised to request these changes and confirm that the information is accurate.</span>
                      </label>
                    </>
                  )}
                </div>
              </section>
            )}
            <div className="hr-editor-submit">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save company profile'}
              </Button>
              <Button
                type="button"
                kind="secondary"
                disabled={saving}
                onClick={() => go('company')}
              >
                Cancel
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="hr-company-layout">
          <div className="hr-company-form-column">{profileSections}</div>
          <aside className="hr-card hr-company-verification">
            <h2 className="hr-company-section-title"><span><SideIcon type="shield" /></span>Company verification</h2>
            <div className="hr-company-verification-status" data-status={status}>
              <strong>{copy.title}</strong>
              <p>{copy.detail}</p>
            </div>
            <div className="hr-company-verification__registry">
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
            </div>
            <Button
              type="button"
              kind="secondary"
              onClick={() => go(`verification/${verificationPaths[status] || '1'}`)}
            >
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
          action={{
            label: saving ? 'Saving…' : 'Save changes',
            run: saveProfile,
            disabled: saving,
            keepOpen: true,
          }}
          secondary={saving ? undefined : {
            label: 'Cancel',
            run: () => setSaveDialog(null),
          }}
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
      {saveDialog === 'review-pending' && (
        <AuthMessage
          label="Submitted"
          title="Changes sent for Admin review"
          message={(
            'Your website, display name, description and job position are saved. '
            + 'The approved representative and address will only change after Admin approval.'
          )}
          action={{ label: 'View company profile', run: () => go('company') }}
          onDismiss={() => go('company')}
        />
      )}
      {saveDialog === 'document-pending' && (
        <AuthMessage
          label="Submitted"
          title="SSM document sent for Admin review"
          message={(
            'Your currently approved company details remain active. The new SSM '
            + 'document will replace the existing verification evidence only after Admin approval.'
          )}
          action={{ label: 'View company profile', run: () => go('company') }}
          onDismiss={() => go('company')}
        />
      )}
    </>
  )
}
