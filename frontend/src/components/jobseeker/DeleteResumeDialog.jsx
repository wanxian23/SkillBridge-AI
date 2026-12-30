import { useState } from 'react'
import AuthMessage from '../auth/AuthMessage'
import { deleteResume } from '../../services/resumeDrafts'

export default function DeleteResumeDialog({ resume, onCancel, onDeleted }) {
  const [pending, setPending] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await deleteResume(resume.id)
      setDeleted(true)
    } catch (failure) {
      if (failure.response?.status === 409) setBlocked(true)
      else setError('Could not delete this resume. Please try again.')
    } finally {
      setPending(false)
    }
  }

  if (deleted) return (
    <AuthMessage key="deleted" className="auth-message--jobseeker" label="Success" title="Resume deleted"
      message={`“${resume.title}” was removed from Resume Studio.`}
      action={{ label: 'Done', run: onDeleted }} onDismiss={onDeleted} />
  )

  if (blocked) return (
    <AuthMessage key="blocked" className="auth-message--jobseeker" label="Notice" title="Resume cannot be deleted"
      message="The server could not remove this resume. Refresh Resume Studio and try again."
      action={{ label: 'OK', run: onCancel }} onDismiss={onCancel} />
  )

  return (
    <AuthMessage key="confirm" className="auth-message--jobseeker" label="Confirmation" tone="warning" title="Delete this resume?"
      message={`“${resume.title}” will be permanently removed from Resume Studio.`}
      detail="Applications already submitted keep their own resume copy."
      action={{ label: pending ? 'Deleting…' : 'Delete resume', run: confirm, danger: true, keepOpen: true, disabled: pending }}
      secondary={pending ? undefined : { label: 'Cancel', run: onCancel }} onDismiss={pending ? undefined : onCancel}>
      {error && <p role="alert">{error}</p>}
    </AuthMessage>
  )
}
