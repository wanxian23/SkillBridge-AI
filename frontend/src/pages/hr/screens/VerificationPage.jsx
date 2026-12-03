import { useEffect, useState } from 'react'
import {
  fileToBase64,
  getCompanyVerification,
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
  const visibleName = file?.name || savedName || 'Maximum 5 MB · No file selected'

  return (
    <section className="hr-card hr-verification-doc">
      <strong>{title}</strong>
      <p>{detail}</p>
      <span>{visibleName}</span>
      <label className="hr-doc-button">
        {file || savedName ? 'Change file' : 'Choose file'}
        <input
          type="file"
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

export function VerificationPage({ page, go }) {
  const requestedStep = Math.max(1, Math.min(8, Number(page.split('/')[1]) || 1))
  const [profile, setProfile] = useState(emptyProfile)
  const [verification, setVerification] = useState(null)
  const [registrationFile, setRegistrationFile] = useState(null)
  const [authorityFile, setAuthorityFile] = useState(null)
  const [declarationConfirmed, setDeclarationConfirmed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getRecruiterProfile(controller.signal),
      getCompanyVerification(controller.signal),
    ]).then(
      ([savedProfile, savedVerification]) => {
        if (controller.signal.aborted) return
        setProfile({ ...emptyProfile, ...savedProfile })
        setVerification(savedVerification)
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
  }, [])

  function setStep(step) {
    go(`verification/${step}`)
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

  async function submit() {
    setError('')
    if (!profile.registeredCompanyName.trim() || !profile.companyRegistrationNumber.trim()) {
      setError('Enter your registered company name and SSM registration number first.')
      setStep(1)
      return
    }
    if (!registrationFile || !authorityFile) {
      setError('Attach both company registration evidence and authority letter.')
      return
    }
    if (!declarationConfirmed) {
      setError('Confirm the declaration before submitting your verification.')
      return
    }

    setSubmitting(true)
    try {
      const [registrationData, authorityData] = await Promise.all([
        fileToBase64(registrationFile),
        fileToBase64(authorityFile),
      ])
      const saved = await submitCompanyVerification({
        profile: {
          ...profile,
          companyDisplayName: profile.companyDisplayName || profile.registeredCompanyName,
          phone: profile.phone.replace(/\D/g, ''),
        },
        registrationEvidenceName: registrationFile.name,
        registrationEvidenceType: evidenceType(registrationFile),
        registrationEvidenceData: registrationData,
        authorityEvidenceName: authorityFile.name,
        authorityEvidenceType: evidenceType(authorityFile),
        authorityEvidenceData: authorityData,
        declarationConfirmed,
      })
      setVerification(saved)
      setStep(3)
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Could not submit verification.')
    } finally {
      setSubmitting(false)
    }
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
  const canEdit = requestedStep === 1 || requestedStep === 2 || requestedStep === 7 || requestedStep === 8
  const step = status === 'PENDING'
    ? 3
    : status === 'APPROVED'
      ? 6
      : status === 'REJECTED' && !canEdit
        ? 5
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
            <VerificationField label="Registered company name *" name="registeredCompanyName" value={profile.registeredCompanyName} onChange={updateProfile} required />
            <VerificationField label="SSM registration number *" name="companyRegistrationNumber" value={profile.companyRegistrationNumber} onChange={updateProfile} required />
            <VerificationField label="Company address *" name="companyAddress" value={profile.companyAddress} onChange={updateProfile} required />
            <VerificationField label="Company website (optional)" name="companyWebsite" value={profile.companyWebsite} onChange={updateProfile} type="url" />
            <VerificationField label="Recruiter name *" name="name" value={profile.name} onChange={updateProfile} required />
            <VerificationField label="Job position *" name="jobPosition" value={profile.jobPosition} onChange={updateProfile} required />
            <VerificationField label="Contact email *" name="email" value={profile.email} onChange={updateProfile} type="email" required />
            <VerificationField label="Contact phone *" name="phone" value={profile.phone} onChange={updateProfile} type="tel" required />
          </div>
          <div className="hr-verification-alert">
            <strong>Company verification required</strong>
            <p>Your account is created. You can publish jobs and view applicants once an administrator approves your company.</p>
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
              savedName={verification?.registrationEvidenceName}
              onChange={event => selectFile(setRegistrationFile, event)}
            />
            <FileCard
              title="Authority to represent this company"
              detail="Company authorisation letter · PDF, JPG or PNG"
              file={authorityFile}
              savedName={verification?.authorityEvidenceName}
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
            <Button onClick={submit} disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit for review'}
            </Button>
            <Button kind="secondary" onClick={() => setStep(1)}>Back to details</Button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <PageHeading title="Verification submitted" subtitle="Your company details are awaiting administrator review." />
          <div className="hr-verification-alert status">
            <strong>◷ Awaiting review</strong>
            <p>Submitted {readableDate(verification?.submittedAt)} · Reference {verification?.reference || '—'}<br />Vacancy publishing and applicant access are locked until approval.</p>
          </div>
          <section className="hr-card hr-verification-info">
            <strong>Submission summary</strong>
            <p>{profile.registeredCompanyName} · Registration {profile.companyRegistrationNumber}<br />{profile.name} · {profile.jobPosition} · {profile.email}<br />Company registration evidence and authority letter attached.</p>
          </section>
          <section className="hr-card hr-verification-info">
            <strong>What happens next?</strong>
            <p>An administrator will check your company and authority to recruit. You will see the decision here. If more information is needed, we will explain what to update.</p>
          </section>
          <p className="hr-review-wait">No action is needed while we review your submission.</p>
        </>
      )}

      {step === 4 && (
        <>
          <PageHeading title="Update your verification" subtitle="The administrator needs more information before making a decision." />
          <div className="hr-verification-alert status">
            <strong>! Changes requested</strong>
            <p>{verification?.decisionReason || 'Review the administrator’s note and upload corrected company evidence.'}</p>
          </div>
          <section className="hr-card hr-verification-info">
            <strong>Submission {verification?.reference || ''}</strong>
            <p>{profile.registeredCompanyName} · Reviewed {readableDate(verification?.reviewedAt)}<br />Your company details have been retained. Publishing and applicant access remain locked.</p>
          </section>
          <Button onClick={() => setStep(2)}>Update and resubmit</Button>
        </>
      )}

      {step === 5 && (
        <>
          <PageHeading title="Verification not approved" subtitle="Review the reason below before requesting another review." />
          <div className="hr-verification-alert status">
            <strong>× Rejected</strong>
            <p>{verification?.decisionReason || 'The administrator has not provided a reason yet.'}</p>
          </div>
          <section className="hr-card hr-verification-info">
            <strong>Your account remains available</strong>
            <p>You can correct company details and submit supporting evidence. You cannot publish vacancies or access applicants until approval.</p>
          </section>
          <Button onClick={() => setStep(1)}>Correct company details</Button>
        </>
      )}

      {step === 6 && (
        <>
          <PageHeading title="Company details verified" subtitle="Your recruiter workspace is ready." />
          <div className="hr-verification-alert approved">
            <strong>✓ Approved</strong>
            <p>{profile.registeredCompanyName} · Reviewed {readableDate(verification?.reviewedAt)}<br />Company details and representative authority checked. This does not endorse individual job advertisements.</p>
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
