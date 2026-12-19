import { useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import AuthMessage from '../../components/auth/AuthMessage'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import ResumeDocument from '../../components/jobseeker/ResumeDocument'
import useApiLoad from '../../hooks/useApiLoad'
import { getResume, saveResume } from '../../services/resumeDrafts'
import { buildResumeDocument } from '../../utils/resumeDocument'
import { printResume } from '../../utils/printResume'
import { missingResumeDetails } from '../../utils/resumeEntries'

export default function ResumePreviewPage() {
  const { resumeId } = useParams()
  const location = useLocation()
  if (location.state?.working) return <ResumePreview resume={location.state.working} working />
  return <SavedResumePreview key={resumeId} resumeId={resumeId} />
}

function SavedResumePreview({ resumeId }) {
  const result = useApiLoad(getResume, resumeId)
  if (result.status === 'ready') return <ResumePreview resume={result.data} />
  return (
    <div className="js-page">
      {result.status === 'loading' ? <p role="status">Loading resume…</p> : <>
        <PageHeading title="Could not load the resume" />
        <Button to="/jobseeker/resume-studio">Back to my resumes</Button>
      </>}
    </div>
  )
}

function ResumePreview({ resume, working }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [confirmUpdate, setConfirmUpdate] = useState(false)
  const [exportOptions, setExportOptions] = useState(false)
  const [exporting, setExporting] = useState(false)
  const paper = useRef(null)
  const resumeDocument = buildResumeDocument(resume)
  const missing = missingResumeDetails(resume)
  const editPath = resume.id ? `/jobseeker/resume-studio/${resume.id}/edit` : '/jobseeker/resume-studio/new'

  async function confirmSave() {
    setSaving(true)
    setError('')
    try {
      await saveResume(resume.id, resume)
      setSaved(true)
    } catch (failure) {
      setError(failure.response?.data?.message || 'The resume could not be saved. Please try again.')
      setSaving(false)
    }
  }

  function returnToResumes() {
    navigate('/jobseeker/resume-studio', { replace: true })
  }

  async function exportResume(format) {
    setExportOptions(false)
    setExporting(true)
    setError('')
    try {
      if (format === 'pdf') {
        await printResume(paper.current, resumeDocument.filename)
      } else {
        const { createResumeDocx } = await import('../../utils/exportResumeDocx')
        const file = await createResumeDocx(resumeDocument)
        const url = URL.createObjectURL(file)
        const download = document.createElement('a')
        download.href = url
        download.download = `${resumeDocument.filename}.docx`
        download.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch {
      setError('Could not export the resume. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="js-page">
      <PageHeading
        title="Review your resume"
        subtitle={`${resume.name} · ${resume.title} · Review and complete any missing details.`}
      />
      <div className="js-preview-columns">
        <ResumeDocument document={resumeDocument} paperRef={paper} />
        <div className="js-stack">
          <Card
            title={
              missing.length
                ? 'Draft · needs your details'
                : 'Ready for your review'
            }
          >
            <p>
              The preview uses only information already entered. Missing facts
              are not invented.
            </p>
            <h3 className="js-accent">
              {missing.length
                ? 'Details to complete before sharing'
                : 'Required details completed'}
            </h3>
            {missing.length > 0 && (
              <ol className="js-missing-list">
                {missing.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            )}
          </Card>
          <div className="js-actions">
            {working && <Button disabled={saving} onClick={resume.id ? () => setConfirmUpdate(true) : confirmSave}>
              {saving ? 'Saving…' : resume.id ? 'Update resume' : 'Save resume'}
            </Button>}
            <Button variant="tint" disabled={saving} onClick={() => navigate(editPath, { state: { working: working ? resume : null } })}>
              Edit resume
            </Button>
            <Button variant="tint" showArrow={false} disabled={saving || exporting} onClick={() => setExportOptions(true)}>
              {exporting ? 'Preparing export…' : 'Export resume'}
            </Button>
          </div>
          <p className="js-small">
            Complete the required details before using this resume in an application.
          </p>
          {error && (
            <p className="js-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
      {exportOptions && (
        <AuthMessage className="auth-message--jobseeker" label="Export" title="Export resume"
          message="Choose Word for an editable document. For PDF, select Save as PDF in your browser’s print dialog."
          action={{ label: 'PDF', run: () => exportResume('pdf') }}
          secondary={{ label: 'Word (.docx)', run: () => exportResume('docx') }}
          onDismiss={() => setExportOptions(false)} />
      )}
      {confirmUpdate && (
        <AuthMessage className="auth-message--jobseeker" label="Confirmation" title="Update this resume?"
          message="This will save your changes to the existing resume."
          action={{ label: 'Update resume', run: () => {
            setConfirmUpdate(false)
            confirmSave()
          } }}
          secondary={{ label: 'Cancel', run: () => setConfirmUpdate(false) }}
          onDismiss={() => setConfirmUpdate(false)} />
      )}
      {saved && (
        <AuthMessage className="auth-message--jobseeker" label="Success" title={resume.id ? 'Resume updated' : 'Resume saved'}
          message={resume.id ? 'Your changes are saved in Resume Studio.' : 'You can reopen or edit this resume from Resume Studio.'}
          action={{ label: 'OK', run: returnToResumes }} onDismiss={returnToResumes} />
      )}
    </div>
  )
}
