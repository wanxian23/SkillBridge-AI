import { useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import editIcon from '../../assets/icons/pencil-square.svg'
import trashIcon from '../../assets/icons/trash.svg'
import AuthMessage from '../../components/auth/AuthMessage'
import PageHeading from '../../components/jobseeker/PageHeading'
import Card from '../../components/jobseeker/Card'
import Button from '../../components/jobseeker/Button'
import ResumeStudioPagination from '../../components/jobseeker/ResumeStudioPagination'
import DeleteResumeDialog from '../../components/jobseeker/DeleteResumeDialog'
import useApiLoad from '../../hooks/useApiLoad'
import { getResume, saveResume } from '../../services/resumeDrafts'
import { buildResumeDocument } from '../../utils/resumeDocument'
import { printResume } from '../../utils/printResume'
import { missingResumeDetails } from '../../utils/resumeEntries'
import '../../styles/jobseeker/ResumePreview.css'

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
  const [overflow, setOverflow] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const paper = useRef(null)
  const resumeDocument = useMemo(() => buildResumeDocument(resume), [resume])
  const missing = missingResumeDetails(resume)
  const editPath = resume.id ? `/jobseeker/resume-studio/${resume.id}/edit` : '/jobseeker/resume-studio/new'
  const needsReview = missing.length > 0 || overflow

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
    if (overflow) return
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
    <div className="js-page js-resume-preview">
      <header className="js-resume-preview-heading">
        <PageHeading title="Review your resume"
          subtitle={[resume.title, resume.name].filter(Boolean).join(' · ')} />
        <span className="js-saved-roadmap__status js-resume-review-status" data-status={needsReview ? 'DRAFT' : 'READY'}>
          {missing.length ? 'Needs details' : overflow ? 'Review length' : 'Ready'}
        </span>
      </header>
      <div className="js-resume-preview-layout">
        <aside className="js-resume-preview-sidebar" aria-label="Resume review and actions">
          <Card title="Resume actions" className="js-resume-preview-controls">
            {working && <Button showArrow={false} disabled={saving} onClick={resume.id ? () => setConfirmUpdate(true) : confirmSave}>
              <span className="js-resume-preview-action">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M7 3v6h9V3 M7 21v-8h10v8" />
                </svg>
                {saving ? 'Saving…' : resume.id ? 'Update resume' : 'Save resume'}
              </span>
            </Button>}
            <Button variant="tint" showArrow={false} disabled={saving} onClick={() => navigate(editPath, { state: { working: working ? resume : null } })}>
              <span className="js-resume-preview-action">
                <span aria-hidden="true" className="js-resume-preview-action-icon" style={{ '--icon-url': `url("${editIcon}")` }} />
                Edit resume
              </span>
            </Button>
            <Button variant={working ? 'tint' : 'primary'} showArrow={false} disabled={saving || exporting || overflow}
              onClick={() => setExportOptions(true)}>
              <span className="js-resume-preview-action">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
                </svg>
                {exporting ? 'Preparing export…' : 'Export resume'}
              </span>
            </Button>
            {!working && resume.id && (
              <Button variant="resume-delete" showArrow={false} disabled={exporting} onClick={() => setDeleting(true)}>
                <span className="js-resume-preview-action">
                  <span aria-hidden="true" className="js-resume-preview-action-icon" style={{ '--icon-url': `url("${trashIcon}")` }} />
                  Delete resume
                </span>
              </Button>
            )}
            {error && <p className="js-error" role="alert">{error}</p>}
          </Card>
          <Card title="Review checklist">
            {overflow && (
              <p className="js-error" role="alert">
                Your resume exceeds two A4 pages. Edit the resume to shorten it before exporting.
              </p>
            )}
            {missing.length > 0 ? (
              <ul className="js-resume-preview-checklist">
                {missing.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : <p>All required details are complete.</p>}
          </Card>
        </aside>
        <ResumeStudioPagination document={resumeDocument} paperRef={paper} onOverflow={setOverflow} />
      </div>
      {deleting && <DeleteResumeDialog resume={resume} onCancel={() => setDeleting(false)} onDeleted={returnToResumes} />}
      {exportOptions && (
        <AuthMessage className="auth-message--jobseeker" label="Export" title="Export resume"
          message="For the two-page A4 layout, choose PDF and select Save as PDF in the print dialog. Word pagination may vary by device."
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
