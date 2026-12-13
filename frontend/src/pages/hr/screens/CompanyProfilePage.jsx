import { useEffect, useState } from 'react'
import AuthMessage from '../../../components/auth/AuthMessage'
import {
  getCompanyVerification,
  getLatestRecruiterProfileChangeRequest,
  getRecruiterProfile,
  fileToBase64,
  submitRecruiterProfileChangeRequest,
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
  { name: 'email', label: 'Account email', readOnly: true },
  { name: 'jobPosition', label: 'Job position', required: true },
]

const companyFields = [
  { name: 'companyDisplayName', label: 'Company display name', required: true },
  { name: 'companyWebsite', label: 'Company website', type: 'url' },
  { name: 'companyAddress', label: 'Company address', required: true },
  { name: 'companyDescription', label: 'About the company', multiline: true },
]

const dismissedChangeRequestStorageKey = 'skillbridge.hr.dismissed-profile-change-request'

function readDismissedChangeRequestId() {
  try {
    return window.localStorage.getItem(dismissedChangeRequestStorageKey)
  } catch {
    return null
  }
}

function saveDismissedChangeRequestId(requestId) {
  try {
    window.localStorage.setItem(dismissedChangeRequestStorageKey, requestId)
  } catch {
    // Keep the status usable when browser storage is unavailable.
  }
}

function clearDismissedChangeRequestId() {
  try {
    window.localStorage.removeItem(dismissedChangeRequestStorageKey)
  } catch {
    // Reopening the status still works for the current page session.
  }
}

function ProfileField({
  label,
  name,
  value,
  onChange,
  type = 'text',
  required = false,
  multiline = false,
  readOnly = false,
}) {
  let input

  if (readOnly) {
    input = <p className="hr-field-readonly">{value || 'Not provided'}</p>
  } else if (multiline) {
    input = (
      <textarea
        name={name}
        value={value ?? ''}
        onChange={onChange}
        rows={3}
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
    <label className="hr-field">
      <span>{label}</span>
      {input}
    </label>
  )
}

function ProfileFields({ fields, profile, onChange }) {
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
    <dl className="hr-company-profile-details">
      {fields.map(({ name, label, type }) => {
        const value = profile[name]
        return (
          <div key={name}>
            <dt>{label}</dt>
            <dd>
              {type === 'url' && /^https?:\/\//i.test(value || '') ? (
                <a href={value} target="_blank" rel="noopener noreferrer">
                  {value}
                </a>
              ) : (
                value || 'Not provided'
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function ProfileChangeRequestStatus({ request, onDismiss }) {
  const isApproved = request.status === 'APPROVED'
  const registeredNameChanged = request.currentRegisteredCompanyName
    && request.requestedRegisteredCompanyName
    && request.currentRegisteredCompanyName !== request.requestedRegisteredCompanyName
  const requestLabel = registeredNameChanged
    ? 'SSM company name update'
    : request.requestType === 'SSM_DOCUMENT_UPDATE'
      ? 'SSM document update'
      : 'Profile change request'
  const statusLabel = request.status.replaceAll('_', ' ')
  const reviewedDate = request.reviewedAt
    ? new Date(request.reviewedAt).toLocaleString()
    : null

  if (isApproved) {
    return (
      <section className="hr-profile-change-approved" data-status={request.status}>
        <div>
          <strong>Latest {requestLabel.toLowerCase()} · Approved</strong>
          <span>
            Reference {request.id}
            {reviewedDate && ` · Reviewed ${reviewedDate}`}
          </span>
        </div>
        {request.reason && (
          <details>
            <summary>Admin note</summary>
            <p>{request.reason}</p>
          </details>
        )}
        <button
          type="button"
          className="hr-profile-change-close"
          aria-label="Hide request status"
          title="Hide request status"
          onClick={onDismiss}
        >
          ×
        </button>
      </section>
    )
  }

  const statusMessage = request.status === 'PENDING'
    ? request.requestType === 'SSM_DOCUMENT_UPDATE'
      ? registeredNameChanged
        ? 'Your current registered company name and SSM document remain active until an administrator reviews this request.'
        : 'The currently approved SSM document remains active until an administrator reviews this request.'
      : 'The approved representative or address remains active until an administrator reviews this request.'
    : request.reason || 'The administrator has reviewed this request.'

  return (
    <section className="hr-profile-change-status" data-status={request.status}>
      <strong>{requestLabel} · {statusLabel}</strong>
      <p>{statusMessage}</p>
      <small>Reference {request.id}</small>
      <button
        type="button"
        className="hr-profile-change-close"
        aria-label="Hide request status"
        title="Hide request status"
        onClick={onDismiss}
      >
        ×
      </button>
    </section>
  )
}

export function CompanyProfilePage({ go, editing, onSaved }) {
  const [profile, setProfile] = useState(null)
  const [initialProfile, setInitialProfile] = useState(null)
  const [changeRequest, setChangeRequest] = useState(null)
  const [dismissedChangeRequestId, setDismissedChangeRequestId] = useState(
    readDismissedChangeRequestId,
  )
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

  function dismissChangeRequest() {
    if (!changeRequest) return
    const requestId = String(changeRequest.id)
    saveDismissedChangeRequestId(requestId)
    setDismissedChangeRequestId(requestId)
  }

  function showChangeRequest() {
    clearDismissedChangeRequestId()
    setDismissedChangeRequestId(null)
  }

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

  const profileSections = (
    <div className="hr-company-form-column">
      <section className="hr-card hr-company-recruiter">
        <h2>Recruiter information</h2>
        <div className={editing ? 'hr-form-grid' : undefined}>
          <ProfileFields
            fields={recruiterFields}
            profile={profile}
            onChange={editing ? updateField : undefined}
          />
        </div>
      </section>
      <section className="hr-card hr-company-public">
        <h2>Public company information</h2>
        <ProfileFields
          fields={companyFields}
          profile={profile}
          onChange={editing ? updateField : undefined}
        />
        {editing && (
          <small>
            This information helps applicants understand your company before applying.
          </small>
        )}
      </section>
    </div>
  )

  return (
    <>
      <header className="hr-page-title hr-company-heading">
        <div>
          <h1>{editing ? 'Edit company profile' : 'Company profile'}</h1>
          <p>
            {editing
              ? 'Update your recruiter and public company information.'
              : 'Review the company information job seekers see on your vacancies.'}
          </p>
        </div>
        {!editing && (
          <Button type="button" onClick={() => go('company/edit')}>
            Edit profile
          </Button>
        )}
      </header>

      {error && <p className="hr-form-error" role="alert">{error}</p>}
      {changeRequest && (
        String(changeRequest.id) === dismissedChangeRequestId ? (
          <button
            type="button"
            className="hr-profile-change-reopen"
            onClick={showChangeRequest}
          >
            Show latest request status
          </button>
        ) : (
          <ProfileChangeRequestStatus
            request={changeRequest}
            onDismiss={dismissChangeRequest}
          />
        )
      )}

      {editing ? (
        <form
          className="hr-company-edit"
          onSubmit={event => {
            event.preventDefault()
            if (!saving) setSaveDialog('confirm')
          }}
        >
          {profileSections}
          {status === 'APPROVED' && !identityChanged && (
            <label className="hr-profile-change-declaration">
              <input
                type="checkbox"
                checked={ssmDocumentOnly}
                onChange={event => setSsmDocumentOnly(event.target.checked)} />
              <span>Submit an updated SSM document or registered company name (no address or PIC change)</span>
            </label>
          )}
          {(identityChanged || (ssmDocumentOnly && !identityChanged)) && (
            <section className="hr-card hr-profile-change-form">
              <h2>
                {ssmDocumentOnly && !identityChanged
                  ? 'Update SSM evidence'
                  : 'Admin review required'}
              </h2>
              <p>
                {ssmDocumentOnly && !identityChanged
                  ? (
                    'Submit a current SSM document for Admin review. Your existing '
                    + 'approved details and document remain active until approval.'
                  )
                  : (
                    'Changes to the company representative or registered address '
                    + 'will stay pending. Your currently approved details remain '
                    + 'active until an administrator approves the request.'
                  )}
              </p>
              {ssmDocumentOnly && !identityChanged && (
                <label className="hr-field">
                  <span>Registered company name as shown on the updated SSM document</span>
                  <input
                    type="text"
                    value={requestedRegisteredCompanyName}
                    onChange={event => setRequestedRegisteredCompanyName(event.target.value)}
                    required
                  />
                </label>
              )}
              {(addressChanged || (ssmDocumentOnly && !identityChanged)) && (
                <label className="hr-field">
                  <span>
                    {ssmDocumentOnly && !identityChanged
                      ? 'Updated SSM company profile · PDF, JPG or PNG · max 5 MB'
                      : 'Current SSM company profile or address evidence · PDF, JPG or PNG · max 5 MB'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={event => setRegistrationEvidence(event.target.files?.[0] || null)} />
                </label>
              )}
              {profile.name.trim() !== initialProfile.name.trim() && (
                <label className="hr-field">
                  <span>Letter authorising the new company representative · PDF, JPG or PNG · max 5 MB</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={event => setAuthorityEvidence(event.target.files?.[0] || null)} />
                </label>
              )}
              <label className="hr-profile-change-declaration">
                <input
                  type="checkbox"
                  checked={declarationConfirmed}
                  onChange={event => setDeclarationConfirmed(event.target.checked)} />
                <span>
                  I am authorised to request these changes and confirm that the
                  information is accurate.
                </span>
              </label>
            </section>
          )}
          <div className="hr-company-actions">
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
