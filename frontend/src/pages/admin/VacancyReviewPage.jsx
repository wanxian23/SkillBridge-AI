import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Icon from '../../components/admin/Icon'
import Button from '../../components/admin/Button'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import VacancyListingDetails, { VacancyReviewSummary } from '../../components/admin/VacancyListingDetails'
import DecisionPanel from '../../components/admin/DecisionPanel'
import RestoreVacancyDialog from '../../components/admin/RestoreVacancyDialog'
import NotFoundNotice from '../../components/admin/NotFoundNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { deactivateReportedVacancy, getModeratedVacancy, getVacancyReportPage } from '../../services/adminVacancies'

const reportDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })
const reportNumber = new Intl.NumberFormat('en-MY')
const reportViews = [
  { value: 'CURRENT', label: 'Current review' },
  { value: 'PREVIOUS', label: 'Previous reviews' },
]

function loadReportPage(key, signal) {
  const [id, scope, page] = key.split(':')
  return getVacancyReportPage(id, page, scope, signal)
}

function SubmittedReports({ id, initialReports }) {
  const [scope, setScope] = useState(initialReports.some(report => report.currentRound) ? 'CURRENT' : 'PREVIOUS')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(loadReportPage, `${id}:${scope}:${page}`, attempt)
  const { reports = [], page: currentPage = page, total = 0, pageSize = 1 } = result.data ?? {}
  const lastPage = Math.max(1, Math.ceil(total / pageSize))
  const offset = (currentPage - 1) * pageSize

  function jumpToPage(event) {
    event.preventDefault()
    setPage(Number(new FormData(event.currentTarget).get('page')))
  }

  return (
    <Card className="adm-vacancy-report-card">
      <header className="adm-vacancy-report-heading">
        <h2 className="adm-review-card-title"><Icon name="flag" /> Submitted reports</h2>
        <p className="adm-vacancy-report-count" role="status">
          {result.status === 'loading' && 'Loading reports…'}
          {result.status === 'ready' && `${reportNumber.format(total)} ${total === 1 ? 'report' : 'reports'}`}
        </p>
      </header>
      <div className="adm-catalogue-views adm-vacancy-report-views" role="group" aria-label="Report views">
        {reportViews.map(view => (
          <button key={view.value} type="button" aria-pressed={scope === view.value}
            onClick={() => {
              if (scope === view.value) return
              setScope(view.value)
              setPage(1)
            }}>
            {view.label}
          </button>
        ))}
      </div>
      {reports.length > 0 && (
        <ul aria-label="Reports in selected review view">
          {reports.map((report, index) => (
            <li key={offset + index}>
              {report.reportedAt && (
                <time className="adm-vacancy-report-date" dateTime={report.reportedAt}>
                  {reportDate.format(new Date(report.reportedAt))}
                </time>
              )}
              <p>{report.reason}</p>
            </li>
          ))}
        </ul>
      )}
      {result.status === 'ready' && !reports.length && (
        <p>{scope === 'CURRENT' ? 'No reports in the current review.' : 'No reports from previous reviews.'}</p>
      )}
      {result.status === 'error' && (
        <div className="adm-vacancy-report-pagination">
          <p role="alert">Could not load this page of reports.</p>
          <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button>
        </div>
      )}
      {lastPage > 1 && (
        <nav className="adm-vacancy-report-pagination" aria-label="Submitted report pages">
          <form key={`${scope}:${currentPage}`} className="adm-vacancy-report-page-jump" onSubmit={jumpToPage}>
            <label>Page <input type="number" name="page" min={1} max={lastPage} defaultValue={currentPage} required /></label>
            <span>of {reportNumber.format(lastPage)}</span>
            <Button variant="outline" type="submit">Go</Button>
          </form>
          <div className="adm-vacancy-report-page-buttons">
            <Button variant="outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</Button>
            <Button variant="outline" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>Next</Button>
          </div>
        </nav>
      )}
    </Card>
  )
}

export default function VacancyReviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const result = useApiLoad(getModeratedVacancy, id)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showDeactivate, setShowDeactivate] = useState(false)
  const [confirmRestore, setConfirmRestore] = useState(false)

  if (result.status === 'loading') return <p role="status">Loading vacancy reports…</p>
  if (result.status === 'error' && result.error.response?.status !== 404) {
    return <p role="alert">Could not load vacancy reports.</p>
  }
  if (!result.data) {
    return (
      <NotFoundNotice
        title="Review flagged vacancy"
        backTo="/admin/vacancies/listings"
        backLabel="Back to moderation"
      />
    )
  }

  const { listing, vacancy, reports } = result.data
  const canDeactivate = listing.status === 'Flagged'

  async function confirmDeactivation() {
    if (saving || !canDeactivate) return
    setSaving(true)
    setError('')
    try {
      await deactivateReportedVacancy(id)
      navigate(`/admin/vacancies/${id}/outcome`)
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not deactivate this vacancy.')
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeading
        title={canDeactivate ? 'Review flagged vacancy' : 'Vacancy details'}
      />
      <VacancyReviewSummary listing={listing} />
      <div className={canDeactivate ? 'adm-columns adm-vacancy-review' : 'adm-vacancy-review'}>
        <div className="adm-vacancy-review-content">
          {listing.reportCount > 0 && (
            <SubmittedReports key={id} id={id} initialReports={reports} />
          )}
          <VacancyListingDetails listing={listing} vacancy={vacancy} />
        </div>
        {canDeactivate && (
          <div>
            <DecisionPanel
              title="Review decision"
              description="Restore the vacancy if the report is unfounded, or deactivate it to remove it from job discovery."
              confirmLabel="Deactivate vacancy"
              confirmIcon="suspend"
              confirmVariant="danger-solid"
              onConfirm={() => { setError(''); setShowDeactivate(true) }}
              confirmDisabled={saving}
              altLabel="Restore vacancy"
              altIcon="restore"
              onAlt={() => setConfirmRestore(true)}
              altDisabled={saving}
              altVariant="primary"
              cancelLabel="Cancel review"
              cancelTo="/admin/vacancies/listings"
              cancelVariant="outline"
            />
          </div>
        )}
      </div>
      {showDeactivate && <FeedbackDialog tone="warning" status="Confirm status change"
        title="Deactivate this vacancy?"
        message={`“${listing.title}” will be hidden from job seekers and stop accepting new applications. Existing applicants can still view their applications.`}
        details={error || undefined}
        primary={{ label: saving ? 'Deactivating…' : 'Confirm deactivation', danger: true, disabled: saving, keepOpen: true, onClick: confirmDeactivation }}
        secondary={saving ? undefined : { label: 'Cancel', onClick: () => setShowDeactivate(false) }}
        onClose={saving ? undefined : () => setShowDeactivate(false)} />}
      {confirmRestore && <RestoreVacancyDialog id={id} expectedStatus="UNDER_REVIEW"
        onClose={() => setConfirmRestore(false)} onRestored={() => navigate(`/admin/vacancies/${id}/outcome`)} />}
    </>
  )
}
