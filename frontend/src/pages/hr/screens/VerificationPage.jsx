import { useEffect, useState } from 'react'
import AuthMessage from '../../../components/auth/AuthMessage'
import {
  fileToBase64,
  getCompanyVerification,
  getLatestRecruiterProfileChangeRequest,
  getRecruiterProfile,
  submitCompanyVerification,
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

function VerificationField({ label, name, value, onChange, type = 'text', required = false }) {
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

function evidenceType(file) {
  if (file.type) return file.type
  if (file.name.toLowerCase().endsWith('.pdf')) return 'application/pdf'
  if (file.name.toLowerCase().endsWith('.png')) return 'image/png'
  return 'image/jpeg'
}

function readableDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-MY', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function FileCard({ title, detail, file, savedName, onChange }) {
  const visibleName = file?.name || savedName
  const fileStatus = file ? 'Selected for submission' : 'Saved for resubmission'
  const actionLabel = visibleName ? 'Replace file' : 'Choose file'

  return (
    <section className="hr-card hr-verification-doc">
      <strong>{title}</strong>
      <p>{detail}</p>
      <div className="hr-evidence-file-status" role="status">
        {visibleName ? (
          <>
            <span className="hr-evidence-file-label">{fileStatus}</span>
            <strong className="hr-evidence-file-name">{visibleName}</strong>
            {file && savedName && file.name !== savedName && (
              <span className="hr-evidence-file-previous">Replaces {savedName} when submitted</span>
            )}
          </>
        ) : (
          <span>No file selected · Maximum 5 MB</span>
        )}
      </div>
      <label className="hr-doc-button">
        {actionLabel}
        <input
          type="file"
          aria-label={`${actionLabel} for ${title}`}
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          onChange={onChange}
        />
      </label>
    </section>
  )
}

function PageHeading({ title, subtitle }) {
  return (
    <header className="hr-page-title">
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  )
}

function SubmissionFields({ fields }) {
  return (
    <dl className="hr-submission-fields">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || <span>Not provided</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

export function VerificationPage({ page, go, onVerificationChange, editingAfterReview }) {
  const requestedStep = Math.max(1, Math.min(8, Number(page.split('/')[1]) || 1))
  const [profile, setProfile] = useState(emptyProfile)
  const [verification, setVerification] = useState(null)
  const [latestProfileChange, setLatestProfileChange] = useState(null)
  const [registrationFile, setRegistrationFile] = useState(null)
  const [authorityFile, setAuthorityFile] = useState(null)
  const [declarationConfirmed, setDeclarationConfirmed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submissionDialog, setSubmissionDialog] = useState(null)
  const savedRegistrationName = verification?.registrationEvidenceAttached ? verification.registrationEvidenceName : null
  const savedAuthorityName = verification?.authorityEvidenceAttached ? verification.authorityEvidenceName : null
  const missingSubmissionItems = [
    !registrationFile && !savedRegistrationName && 'Upload your company registration evidence.',
    !authorityFile && !savedAuthorityName && 'Upload your company authorisation letter.',
    !declarationConfirmed && 'Tick the declaration checkbox.',
  ].filter(Boolean)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getRecruiterProfile(controller.signal),
      getCompanyVerification(controller.signal),
      getLatestRecruiterProfileChangeRequest(controller.signal).catch(() => null),
    ]).then(
      ([savedProfile, savedVerification, savedProfileChange]) => {
        if (controller.signal.aborted) return
        setProfile({ ...emptyProfile, ...savedProfile })
        setVerification(savedVerification)
        setLatestProfileChange(savedProfileChange)
        setDeclarationConfirmed(savedVerification.declarationConfirmed === true)
        onVerificationChange(savedVerification)
        setLoading(false)
      },
      () => {
        if (!controller.signal.aborted) {
          setError('Could not load your verification details. Refresh the page to try again.')
          setLoading(false)
        }
      },
    )

    return () => controller.abort()
  }, [refresh, onVerificationChange])

  function setStep(step, edit = editingAfterReview) {
    go(`verification/${step}`, {
      state: edit && (step === 1 || step === 2) ? { editingVerification: true } : null,
    })
  }

  function updateProfile(event) {
    const { name, value } = event.target
    setProfile(current => ({ ...current, [name]: value }))
  }

  function selectFile(setFile, event) {
    const file = event.target.files?.[0]
    if (!file) return
    const validTypes = ['application/pdf', 'image/png', 'image/jpeg']
    const validExtension = /\.(pdf|png|jpe?g)$/i.test(file.name)

    if (!validTypes.includes(file.type) && !validExtension) {
      setError('Choose a PDF, PNG or JPG document.')
      event.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Each verification document must not exceed 5 MB.')
      event.target.value = ''
      return
    }

    setError('')
    setFile(file)
  }

  function confirmSubmission() {
    setError('')
    if (!profile.registeredCompanyName.trim() || !profile.companyRegistrationNumber.trim()) {
      setError('Enter your registered company name and SSM registration number first.')
      setStep(1)
      return
    }
    if (missingSubmissionItems.length) {
      setSubmissionDialog('incomplete')
      return
    }

    setSubmissionDialog('confirm')
  }

  async function submit() {
    if (submitting) return
    setSubmitting(true)
    try {
      const [registrationData, authorityData] = await Promise.all([
        registrationFile && fileToBase64(registrationFile),
        authorityFile && fileToBase64(authorityFile),
      ])
      const saved = await submitCompanyVerification({
        profile: {
          ...profile,
          companyDisplayName: profile.companyDisplayName || profile.registeredCompanyName,
          phone: profile.phone.replace(/\D/g, ''),
        },
        ...(registrationFile && {
          registrationEvidenceName: registrationFile.name,
          registrationEvidenceType: evidenceType(registrationFile),
          registrationEvidenceData: registrationData,
        }),
        ...(authorityFile && {
          authorityEvidenceName: authorityFile.name,
          authorityEvidenceType: evidenceType(authorityFile),
          authorityEvidenceData: authorityData,
        }),
        declarationConfirmed,
      })
      setVerification(saved)
      setRegistrationFile(null)
      setAuthorityFile(null)
      onVerificationChange(saved)
      setSubmissionDialog('success')
    } catch (requestError) {
      setSubmissionDialog(null)
      setError(requestError.response?.data?.message || requestError.message || 'Could not submit verification.')
    } finally {
      setSubmitting(false)
    }
  }

  function viewSubmission() {
    setSubmissionDialog(null)
    setStep(3)
  }

  async function continueToDocuments() {
    setError('')
    if (!profile.registeredCompanyName.trim() || !profile.companyRegistrationNumber.trim()) {
      setError('Enter your registered company name and SSM registration number first.')
      return
    }

    try {
      const savedProfile = await updateRecruiterProfile({
        ...profile,
        companyDisplayName: profile.companyDisplayName || profile.registeredCompanyName,
        phone: profile.phone.replace(/\D/g, ''),
      })
      setProfile({ ...emptyProfile, ...savedProfile })
      setStep(2)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save your company details.')
    }
  }

  if (loading) return <p role="status">Loading verification status…</p>

  const status = verification?.status || 'NOT_SUBMITTED'
  const submittedProfile = verification?.submittedProfile ?? profile
  const approvedSsmReviewDate = latestProfileChange?.requestType === 'SSM_DOCUMENT_UPDATE'
    && latestProfileChange.status === 'APPROVED'
    ? latestProfileChange.reviewedAt
    : null
  const canEdit = editingAfterReview && [1, 2].includes(requestedStep)
  const step = status === 'PENDING'
    ? 3
    : status === 'APPROVED'
      ? 6
      : status === 'REJECTED' && !canEdit
        ? 5
        : status === 'CHANGES_REQUESTED' && !canEdit
          ? 4
          : requestedStep

  const summary = (
    <div className="hr-verification-summary">
      <strong>{profile.registeredCompanyName || 'Registered company name not provided'}</strong>
      <p>
        Registration: {profile.companyRegistrationNumber || '—'} · {profile.name || 'Recruiter'}, {profile.jobPosition || 'Job position'}
        <br />
        Verification files are available only to authorised reviewers.
      </p>
    </div>
  )

  const submitTerms = (
    <>
      <p className="hr-submit-instruction">Attach your documents, then review your declaration before submitting.</p>
      <p className="hr-submit-terms">By submitting, I agree to the Employer Terms. Read our Privacy Notice in Bahasa Melayu or English.</p>
    </>
  )

  if (error) {
    // Keep the error visible while retaining the same form layout.
  }

  return (
    <div className="hr-verification-screen">
      {error && <p className="hr-form-error" role="alert">{error}</p>}

      {step === 1 && (
        <>
          <PageHeading
            title="Verify your company"
            subtitle="Step 1 of 2 · Company details · Publishing unlocks after approval."
          />
          <div className="hr-verify-fields">
            <VerificationField
              label="Registered company name *"
              name="registeredCompanyName"
              value={profile.registeredCompanyName}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="SSM registration number *"
              name="companyRegistrationNumber"
              value={profile.companyRegistrationNumber}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="Company address *"
              name="companyAddress"
              value={profile.companyAddress}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="Company website (optional)"
              name="companyWebsite"
              value={profile.companyWebsite}
              onChange={updateProfile}
              type="url"
            />
            <VerificationField
              label="Recruiter name *"
              name="name"
              value={profile.name}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="Job position *"
              name="jobPosition"
              value={profile.jobPosition}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="Contact email *"
              name="email"
              value={profile.email}
              onChange={updateProfile}
              type="email"
              required
            />
            <VerificationField
              label="Contact phone *"
              name="phone"
              value={profile.phone}
              onChange={updateProfile}
              type="tel"
              required
            />
          </div>
          <div className="hr-verification-alert">
            <strong>Company verification required</strong>
            <p>
              Your account is created. You can publish jobs and view applicants
              once an administrator approves your company.
            </p>
          </div>
          <Button onClick={continueToDocuments}>Continue to documents</Button>
        </>
      )}

      {(step === 2 || step === 7 || step === 8) && (
        <>
          <PageHeading title="Submit verification" subtitle="Step 2 of 2 · Documents and declaration" />
          <div className="hr-verification-docs">
            <FileCard
              title="Company registration evidence"
              detail="SSM company / business profile · PDF, JPG or PNG"
              file={registrationFile}
              savedName={savedRegistrationName}
              onChange={event => selectFile(setRegistrationFile, event)}
            />
            <FileCard
              title="Authority to represent this company"
              detail="Company authorisation letter · PDF, JPG or PNG"
              file={authorityFile}
              savedName={savedAuthorityName}
              onChange={event => selectFile(setAuthorityFile, event)}
            />
          </div>
          {summary}
          <label className="hr-declaration">
            <input
              type="checkbox"
              checked={declarationConfirmed}
              onChange={event => setDeclarationConfirmed(event.target.checked)}
            />
            I am authorised to recruit for this company and confirm these details are accurate.
          </label>
          {submitTerms}
          <div className="hr-verify-actions">
            <Button onClick={confirmSubmission} disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit for review'}
            </Button>
            <Button kind="secondary" onClick={() => setStep(1)}>Back to details</Button>
          </div>
        </>
      )}

      {submissionDialog === 'incomplete' && (
        <AuthMessage
          tone="error"
          label="Action required"
          title="Complete your verification submission"
          message={missingSubmissionItems.join(' ')}
          action={{ label: 'Back to documents', run: () => setSubmissionDialog(null) }}
          onDismiss={() => setSubmissionDialog(null)}
        />
      )}
      {submissionDialog === 'confirm' && (
        <AuthMessage
          label="Confirm submission"
          title="Submit company verification?"
          message={(
            `Your company details and both documents for “${profile.registeredCompanyName.trim()}” `
            + 'will be sent for administrator review.'
          )}
          action={{
            label: submitting ? 'Submitting…' : 'Submit for review',
            run: submit,
            disabled: submitting,
            keepOpen: true,
          }}
          secondary={submitting ? undefined : {
            label: 'Cancel',
            run: () => setSubmissionDialog(null),
          }}
          onDismiss={submitting ? undefined : () => setSubmissionDialog(null)}
        />
      )}
      {submissionDialog === 'success' && (
        <AuthMessage
          label="Success"
          title="Verification submitted"
          message="Your company verification is awaiting administrator review."
          detail={verification?.reference
            ? `Submission reference: ${verification.reference}`
            : undefined}
          action={{ label: 'View submission status', run: viewSubmission }}
          onDismiss={viewSubmission}
        />
      )}

      {step === 3 && (
        <>
          <PageHeading title="Verification submitted" subtitle="Your company details are awaiting administrator review." />
          <div className="hr-verification-alert status hr-submission-status">
            <strong>Awaiting review</strong>
            <SubmissionFields fields={[
              ['Submission reference', verification?.reference],
              ['Submitted on', verification?.submittedAt && readableDate(verification.submittedAt)],
            ]} />
          </div>
          <section className="hr-card hr-verification-info">
            <h2 className="hr-submission-heading">Company details</h2>
            <SubmissionFields fields={[
              ['Registered company name', submittedProfile.registeredCompanyName],
              ['SSM registration number', submittedProfile.companyRegistrationNumber],
              ['Company address', submittedProfile.companyAddress],
              ['Company website', submittedProfile.companyWebsite],
            ]} />
          </section>
          <section className="hr-card hr-verification-info">
            <h2 className="hr-submission-heading">Recruiter details</h2>
            <SubmissionFields fields={[
              ['Recruiter name', submittedProfile.name],
              ['Job position', submittedProfile.jobPosition],
              ['Contact email', submittedProfile.email],
              ['Contact phone', submittedProfile.phone],
            ]} />
          </section>
          <section className="hr-card hr-verification-info">
            <h2 className="hr-submission-heading">Submitted documents</h2>
            <SubmissionFields fields={[
              ['Company registration evidence', verification?.registrationEvidenceName
                || (verification?.registrationEvidenceAttached ? 'File attached' : null)],
              ['Representative authority', verification?.authorityEvidenceName
                || (verification?.authorityEvidenceAttached ? 'File attached' : null)],
            ]} />
          </section>
          <section className="hr-card hr-verification-info">
            <h2 className="hr-submission-heading">What happens next?</h2>
            <p>
              Check back here for the administrator’s decision. Vacancy publishing
              and applicant access become available after approval.
            </p>
          </section>
          <p className="hr-review-wait">No action is needed while we review your submission.</p>
          <Button
            type="button"
            kind="secondary"
            onClick={() => {
              setError('')
              setLoading(true)
              setRefresh(value => value + 1)
            }}
          >
            Refresh verification status
          </Button>
        </>
      )}

      {(step === 4 || step === 5) && (
        <>
          <PageHeading title={step === 5 ? 'Company verification rejected' : 'Changes requested'}
            subtitle="Review the administrator’s decision before resubmitting." />
          <div className={`hr-verification-alert ${step === 5 ? 'rejected' : 'changes-requested'}`}>
            <strong>{step === 5 ? 'Rejected' : 'Changes requested'}</strong>
            <p>{[submittedProfile.registeredCompanyName,
              verification?.reviewedAt && `Reviewed ${readableDate(verification.reviewedAt)}`].filter(Boolean).join(' · ')}</p>
            <dl className="hr-verification-decision-note">
              <dt>Administrator’s note</dt>
              <dd>{verification?.decisionReason || 'No reason was provided.'}</dd>
            </dl>
          </div>
          <section className="hr-card hr-verification-info">
            <strong>{step === 5 ? 'Prepare a new submission' : 'Update your submission'}</strong>
            <p>
              Correct your company details or evidence and submit them for review.
              Recruitment access becomes available after approval.
            </p>
          </section>
          <div className="hr-verify-actions">
            <Button type="button" onClick={() => setStep(1, true)}>{step === 5 ? 'Correct company details' : 'Update submission'}</Button>
          </div>
        </>
      )}

      {step === 6 && (
        <>
          <PageHeading title="Company details verified" subtitle="Your recruiter workspace is ready." />
          <div className="hr-verification-alert approved">
            <strong>Approved</strong>
            <p>
              {profile.registeredCompanyName} · Reviewed {readableDate(
                approvedSsmReviewDate || verification?.reviewedAt,
              )}
            </p>
            <p>Company details and representative authority checked. This does not endorse individual job advertisements.</p>
          </div>
          <section className="hr-card hr-verification-info">
            <strong>Start recruiting</strong>
            <p>You can now create vacancies and review applicants. Each listing must follow the Employer Terms and job-posting rules.</p>
          </section>
          <div className="hr-verify-actions">
            <Button onClick={() => go('dashboard')}>Go to dashboard</Button>
            <Button kind="secondary" onClick={() => go('vacancy/new')}>Create vacancy</Button>
          </div>
        </>
      )}
    </div>
  )
}
