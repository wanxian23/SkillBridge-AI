import { useState } from 'react'
import { approveProfileImport, previewProfileImport, readResumeFile } from '../../services/resumeImport'

const labels = {
  location: 'Location', summary: 'Career summary', linkedInUrl: 'LinkedIn', portfolioUrl: 'Portfolio',
  education: 'Education', experience: 'Work experience', skills: 'Skills',
}

function describe(value) {
  if (Array.isArray(value)) return value.map(describe).filter(Boolean).join(' · ')
  if (value && typeof value === 'object') {
    const details = Object.entries(value)
      .filter(([key, item]) => !['id', 'current'].includes(key) && typeof item === 'string' && item.trim())
      .map(([, item]) => item)
    if (value.current && !value.endDate) details.push('Present')
    return details.join(', ')
  }
  return typeof value === 'string' ? value : ''
}

function hasContent(value) {
  if (typeof value === 'string') return Boolean(value.trim())
  if (Array.isArray(value)) return value.some(hasContent)
  return value && typeof value === 'object' && Object.values(value).some(hasContent)
}

export default function ResumeImportPanel({ onImported }) {
  const [file, setFile] = useState(null)
  const [data, setData] = useState(null)
  const [candidates, setCandidates] = useState({})
  const [selected, setSelected] = useState([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function checkProfile(imported) {
    const proposal = await previewProfileImport(imported)
    setCandidates(proposal)
    setSelected([])
    if (!Object.keys(proposal).length) setMessage('Resume filled. No empty profile fields can be filled from this file.')
  }

  async function importFile() {
    if (!file || busy) return
    setBusy(true)
    setError('')
    setMessage('')
    setCandidates({})
    setData(null)
    try {
      const imported = await readResumeFile(file)
      if (!hasContent(imported)) {
        setError('No resume details were found. Try a clearer PDF or photo.')
        return
      }
      setData(imported)
      onImported(imported)
      setMessage('Resume form filled where fields were empty. Review the details before saving.')
      try {
        await checkProfile(imported)
      } catch {
        setError('Resume filled, but profile suggestions could not be checked. Try again below.')
      }
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not read the CV. Check the file and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function retryProfile() {
    setBusy(true)
    setError('')
    try {
      await checkProfile(data)
    } catch {
      setError('Could not check profile suggestions. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function saveProfile() {
    setBusy(true)
    setError('')
    try {
      const remaining = await approveProfileImport(data, selected)
      setCandidates(remaining)
      setSelected([])
      setMessage('Selected empty profile fields were updated. Your resume remains editable.')
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not update your profile. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const hasCandidates = Object.keys(candidates).length > 0
  return (
    <section className="js-stack" aria-label="Import a resume">
      <p className="js-small">Choose a PDF, JPG or PNG up to 5 MB. AI will read the file to fill the resume form.
        Existing resume fields are kept.</p>
      <label>
        CV file
        <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={busy}
          onChange={event => {
            const chosen = event.target.files?.[0] ?? null
            setFile(null)
            setError('')
            if (chosen && (!['application/pdf', 'image/jpeg', 'image/png'].includes(chosen.type) || chosen.size > 5 * 1024 * 1024)) {
              setError('Choose a PDF, JPG or PNG up to 5 MB.')
              event.target.value = ''
            } else {
              setFile(chosen)
            }
          }} />
      </label>
      <button type="button" className="js-entry-button" disabled={!file || busy} onClick={importFile}>
        {busy ? 'Working…' : 'Read CV'}
      </button>
      {message && <p className="js-feedback" role="status">{message}</p>}
      {error && <p className="js-error" role="alert">{error}</p>}
      {data && !hasCandidates && error && (
        <button type="button" className="js-entry-button" disabled={busy} onClick={retryProfile}>Check profile again</button>
      )}
      {hasCandidates && (
        <div className="js-stack">
          <h3>Update empty fields in My Profile?</h3>
          <p className="js-small">Select the information you approve. Existing profile information will be kept.</p>
          {Object.entries(candidates).map(([key, value]) => (
            <label className="js-checkbox" key={key}>
              <input type="checkbox" checked={selected.includes(key)} disabled={busy}
                onChange={event => {
                  const checked = event.target.checked
                  setSelected(current => checked ? [...current, key] : current.filter(item => item !== key))
                }} />
              <span><strong>{labels[key] || key}</strong> · {describe(value)}</span>
            </label>
          ))}
          <div className="js-actions">
            <button type="button" className="js-entry-button" disabled={!selected.length || busy}
              onClick={saveProfile}>Save selected to My Profile</button>
            <button type="button" className="js-entry-button" disabled={busy} onClick={() => {
              setCandidates({})
              setSelected([])
              setMessage('Profile unchanged. Your resume form is ready for review.')
            }}>Skip profile update</button>
          </div>
        </div>
      )}
    </section>
  )
}
