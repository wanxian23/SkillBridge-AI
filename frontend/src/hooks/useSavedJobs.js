import { useState } from 'react'
import useApiLoad from './useApiLoad'
import { listSavedJobs, updateSavedJob } from '../services/savedJobs'

export default function useSavedJobs() {
  const [attempt, setAttempt] = useState(0)
  const { status, data } = useApiLoad(listSavedJobs, undefined, attempt)
  const [changes, setChanges] = useState({})
  const [pending, setPending] = useState({})
  const [saveError, setSaveError] = useState('')

  const saved = new Map((data ?? []).map(job => [job.id, job]))
  for (const [id, job] of Object.entries(changes)) {
    if (job) saved.set(id, job)
    else saved.delete(id)
  }

  async function toggleSaved(job) {
    setSaveError('')
    setPending(current => ({ ...current, [job.id]: true }))
    try {
      const willSave = !saved.has(job.id)
      const entry = await updateSavedJob(job.id, willSave)
      setChanges(current => ({ ...current, [job.id]: willSave ? entry : null }))
    } catch {
      setSaveError(`Could not update saved jobs for ${job.title}. Please try again.`)
    } finally {
      setPending(current => ({ ...current, [job.id]: false }))
    }
  }

  return { status, saved, pending, saveError, toggleSaved, retry: () => setAttempt(value => value + 1) }
}
