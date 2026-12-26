import { useState } from 'react'
import FeedbackDialog from './FeedbackDialog'
import { restoreReportedVacancy } from '../../services/adminVacancies'

export default function RestoreVacancyDialog({ id, expectedStatus, onClose, onRestored }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function restore() {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await restoreReportedVacancy(id, expectedStatus)
      onRestored()
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not restore this vacancy. Please try again.')
      setSaving(false)
    }
  }

  return (
    <FeedbackDialog status={error ? 'Restore failed' : 'Confirmation'} tone={error ? 'error' : undefined}
      title="Restore this vacancy?"
      message="The vacancy will return to Published and appear in job discovery if its closing date has not passed. The original report will stay on record."
      details={error || undefined}
      primary={{ label: saving ? 'Restoring…' : 'Restore vacancy', onClick: restore, disabled: saving, keepOpen: true }}
      secondary={saving ? undefined : { label: 'Cancel', onClick: onClose }}
      onClose={saving ? undefined : onClose} />
  )
}
