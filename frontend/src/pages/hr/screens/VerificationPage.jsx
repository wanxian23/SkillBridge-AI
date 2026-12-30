import { useEffect, useState } from 'react'
import previewIcon from '../../../assets/icons/eye.svg'
import AuthMessage from '../../../components/auth/AuthMessage'
import DocumentPreview from '../../../components/common/DocumentPreview'
import FileCard from '../CompanyEvidenceUpload'
import {
  companyVerificationEvidenceUrl,
  fileToBase64,
  getCompanyVerification,
  getLatestRecruiterProfileChangeRequest,
  getRecruiterProfile,
  submitCompanyVerification,
  updateRecruiterProfile,
} from '../../../services/recruiter'
import { Button, SideIcon } from '../HrShared'
import '../../../styles/hr-verification.css'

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
      <span>{label}{required && <span className="hr-vacancy-required" aria-hidden="true"> *</span>}</span>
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

function PageHeading({ title, subtitle, action, step }) {
  return (
    <header className={`hr-page-title${action ? ' hr-verification-heading-with-action' : ''}`}>
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {step && <VerificationSteps current={step} />}
      </div>
      {action}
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

function VerificationSteps({ current }) {
  return (
    <ol className="hr-verification-steps" aria-label="Company verification steps">
      {['Company details', 'Documents'].map((label, index) => (
        <li key={label} aria-current={current === index + 1 ? 'step' : undefined}>
          <span>{index + 1}</span>{label}
        </li>
      ))}
    </ol>
  )
}

function VerificationStatusCard({ status, title, children, note }) {
  return (
    <section className={`hr-verification-alert ${status} hr-verification-result`}>
      <span className="hr-verification-result__icon"><SideIcon type="shield" /></span>
      <div className="hr-verification-result__details">
        <h2>{title}</h2>
        {children}
      </div>
      {note && (
        <section className="hr-verification-decision-note">
          <h3>Administrator’s note</h3>
          <p>{note}</p>
        </section>
      )}
    </section>
  )
}

function SubmittedDocuments({ verification }) {
  const [preview, setPreview] = useState(null)
  const documents = [
    { kind: 'registration', title: 'Company registration evidence', name: verification?.registrationEvidenceName, attached: verification?.registrationEvidenceAttached },
    { kind: 'authority', title: 'Representative authority', name: verification?.authorityEvidenceName, attached: verification?.authorityEvidenceAttached },
  ].filter(document => document.attached)

  if (documents.length === 0) return null

  return (
    <section className="hr-card hr-verification-info hr-verification-submitted">
      <h2 className="hr-submission-heading">Submitted documents</h2>
      <ul className="hr-submitted-documents">
        {documents.map(document => (
          <li key={document.kind}>
            <div className="hr-verification-submitted__file">
              <span className="hr-verification-submitted__icon" data-pdf={/\.pdf$/i.test(document.name || '')} aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6" />
                </svg>
              </span>
              <div><strong>{document.title}</strong><p>{document.name || 'File attached'}</p></div>
            </div>
            <button type="button" className="hr-button secondary" onClick={() => setPreview(document)}
              aria-label={`Preview ${document.title}`} aria-haspopup="dialog">
              <span className="hr-verification-submitted__preview-icon" aria-hidden="true" style={{ '--preview-icon': `url("${previewIcon}")` }} />
              Preview
            </button>
          </li>
        ))}
      </ul>
      {preview && <DocumentPreview key={preview.kind} title={preview.title} filename={preview.name}
        evidenceUrl={companyVerificationEvidenceUrl(preview.kind)} closeClassName="hr-button secondary"
        onClose={() => setPreview(null)} />}
    </section>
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

  return (
    <div className="hr-verification-screen">
      {error && <p className="hr-form-error" role="alert">{error}</p>}

      {step === 1 && (
        <>
          <PageHeading
            title="Verify your company"
            subtitle="Enter the details shown on your company registration and identify the recruiter representing it."
            step={1}
          />
          <section className="hr-card hr-verification-form-section">
            <h2><SideIcon type="building" /> Company details</h2>
            <div className="hr-verify-fields">
            <VerificationField
              label="Registered company name"
              name="registeredCompanyName"
              value={profile.registeredCompanyName}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="SSM registration number"
              name="companyRegistrationNumber"
              value={profile.companyRegistrationNumber}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="Company address"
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
            </div>
          </section>
          <section className="hr-card hr-verification-form-section">
            <h2><SideIcon type="person" /> Recruiter details</h2>
            <div className="hr-verify-fields">
            <VerificationField
              label="Recruiter name"
              name="name"
              value={profile.name}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="Job position"
              name="jobPosition"
              value={profile.jobPosition}
              onChange={updateProfile}
              required
            />
            <VerificationField
              label="Contact email"
              name="email"
              value={profile.email}
              onChange={updateProfile}
              type="email"
              required
            />
            <VerificationField
              label="Contact phone"
              name="phone"
              value={profile.phone}
              onChange={updateProfile}
              type="tel"
              required
            />
            </div>
          </section>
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
          <PageHeading title="Submit verification" subtitle="Attach both documents and confirm your declaration before submitting." step={2} />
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
          <section className="hr-card hr-verification-form-section">
          <h2>Declaration</h2>
          {summary}
          <label className="hr-declaration">
            <input
              type="checkbox"
              checked={declarationConfirmed}
              onChange={event => setDeclarationConfirmed(event.target.checked)}
            />
            I am authorised to recruit for this company and confirm these details are accurate.
          </label>
          <p className="hr-submit-terms">By submitting, I agree to the Employer Terms. Read our Privacy Notice in Bahasa Melayu or English.</p>
          </section>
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
          <PageHeading title="Verification submitted" subtitle="Your company details are awaiting administrator review."
            action={(
              <span className="hr-vacancy-action hr-verification-refresh">
                <Button type="button" kind="secondary" aria-label="Refresh verification status" onClick={() => {
                  setError('')
                  setLoading(true)
                  setRefresh(value => value + 1)
                }}>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                    strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 5v5h-5" />
                    <path d="M20 10a8 8 0 1 0 0 5" />
                  </svg>
                </Button>
                <span className="hr-remove-skill-hint" aria-hidden="true">Refresh verification status</span>
              </span>
            )} />
          <VerificationStatusCard status="status hr-submission-status" title="Awaiting review">
            <SubmissionFields fields={[
              ['Submission reference', verification?.reference],
              ['Submitted on', verification?.submittedAt && readableDate(verification.submittedAt)],
            ]} />
          </VerificationStatusCard>
          <div className="hr-verification-review-details">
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
          </div>
          <SubmittedDocuments verification={verification} />
          <section className="hr-card hr-verification-info">
            <h2 className="hr-submission-heading">What happens next?</h2>
            <p>
              No action is needed while we review your submission. Check back here for the administrator’s decision. Vacancy publishing
              and applicant access become available after approval.
            </p>
          </section>
        </>
      )}

      {(step === 4 || step === 5) && (
        <>
          <PageHeading title={step === 5 ? 'Company verification rejected' : 'Changes requested'}
            subtitle="Review the administrator’s decision before resubmitting." />
          <VerificationStatusCard status={step === 5 ? 'rejected' : 'changes-requested'}
            title={step === 5 ? 'Rejected' : 'Changes requested'}
            note={verification?.decisionReason?.trim() || 'No reason was provided.'}>
            {submittedProfile.registeredCompanyName && <strong>{submittedProfile.registeredCompanyName}</strong>}
            {verification?.reviewedAt && (
              <time dateTime={verification.reviewedAt}>Reviewed {readableDate(verification.reviewedAt)}</time>
            )}
          </VerificationStatusCard>
          <section className="hr-card hr-verification-info">
            <strong>{step === 5 ? 'Prepare a new submission' : 'Update your submission'}</strong>
            <p>
              Correct your company details or evidence and submit them for review.
              Recruitment access becomes available after approval.
            </p>
          </section>
          <SubmittedDocuments verification={verification} />
          <div className="hr-verify-actions">
            <Button type="button" onClick={() => setStep(1, true)}>{step === 5 ? 'Correct company details' : 'Update submission'}</Button>
          </div>
        </>
      )}

      {step === 6 && (
        <>
          <PageHeading title="Company details verified" subtitle="Your recruiter workspace is ready." />
          <VerificationStatusCard status="approved" title="Approved">
              <strong>{profile.registeredCompanyName}</strong>
              {(approvedSsmReviewDate || verification?.reviewedAt) && (
                <time dateTime={approvedSsmReviewDate || verification.reviewedAt}>
                  Reviewed {readableDate(approvedSsmReviewDate || verification.reviewedAt)}
                </time>
              )}
              <p>Company details and representative authority checked. This does not endorse individual job advertisements.</p>
          </VerificationStatusCard>
          <SubmittedDocuments verification={verification} />
          <section className="hr-card hr-verification-info hr-verification-recruiting">
            <h2 className="hr-submission-heading">Start recruiting</h2>
            <p>You can now create vacancies and review applicants. Each listing must follow the Employer Terms and job-posting rules.</p>
            <div className="hr-verify-actions">
              <Button onClick={() => go('vacancy/new')}>Create vacancy</Button>
              <Button kind="secondary" onClick={() => go('dashboard')}>Go to dashboard</Button>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
