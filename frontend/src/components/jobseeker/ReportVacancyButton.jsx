import { useState } from 'react'
import AuthMessage from '../auth/AuthMessage'
import { reportVacancy } from '../../services/jobSeekerVacancies'

const theme = 'auth-message--jobseeker'
const reasonLimit = 1000

export default function ReportVacancyButton({ job, onReported, reported = false }) {
  const [step, setStep] = useState(null)
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [submission, setSubmission] = useState(null)
  const isReported = reported || Boolean(submission)

  function close() {
    setStep(null)
    setError('')
  }

  async function submit() {
    if (sending) return
    setSending(true)
    setError('')
    try {
      const result = await reportVacancy(job.id, reason.trim())
      setSubmission(result)
      setReason('')
      setStep('submitted')
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not send your report. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <span className="js-job-icon-action js-report-action">
        <button type="button" className="js-report-job" aria-disabled={isReported}
          aria-label={`${isReported ? 'Vacancy reported' : 'Report vacancy'}: ${job.title}`}
          onClick={() => { if (!isReported) setStep('reason') }}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" stroke="currentColor"
            strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M5 21V4" />
            <path d="M5 5c5-5 9 4 14 0v10c-5 4-9-5-14 0" fill={isReported ? 'currentColor' : 'none'} />
          </svg>
        </button>
        <span className="js-job-icon-hint" aria-hidden="true">{isReported ? 'Vacancy reported' : 'Report vacancy'}</span>
      </span>
      {step === 'reason' && (
        <AuthMessage key="reason" className={theme} label="Vacancy report" title="Report this vacancy?"
          message={`Tell us what concerns you about “${job.title}”.`} onDismiss={close}
          action={{ label: 'Continue', disabled: !reason.trim(), run: () => setStep('confirm') }}
          secondary={{ label: 'Cancel', run: close }}>
          <label className="js-report-reason">
            <span>Reason for reporting</span>
            <textarea rows={4} maxLength={reasonLimit} value={reason}
              placeholder="Describe the concern, such as misleading information or a request for payment."
              onChange={event => setReason(event.target.value)} />
          </label>
        </AuthMessage>
      )}
      {step === 'confirm' && (
        <AuthMessage key="confirm" className={`${theme} js-report-confirmation`} tone="warning" label="Warning" title="Submit this report?"
          message="Please check that your reason accurately describes your concern. An administrator will review this report."
          detail={reason.trim()}
          onDismiss={sending ? undefined : close}
          action={{ label: sending ? 'Submitting…' : 'Submit report', disabled: sending, danger: true, keepOpen: true, run: submit }}
          secondary={sending ? undefined : { label: 'Back', run: () => { setError(''); setStep('reason') } }}>
          {error && <p role="alert" className="js-report-error">{error}</p>}
        </AuthMessage>
      )}
      {step === 'submitted' && (
        <AuthMessage key="submitted" className={theme} label="Vacancy report" onDismiss={onReported}
          title={submission.created ? 'Report submitted' : 'Vacancy already reported'}
          message={submission.created ? 'An administrator will review your report.' : 'Your earlier report is already on record.'}
          action={{ label: 'Done', run: onReported }} />
      )}
    </>
  )
}
