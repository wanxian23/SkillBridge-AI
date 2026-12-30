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

function loadReportPage(key, signal) {
  if (!key) return Promise.resolve(null)
  const [id, page] = key.split(':')
  return getVacancyReportPage(id, page, signal)
}

function SubmittedReports({ id, initialReports, initialTotal }) {
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(loadReportPage, page === 1 ? null : `${id}:${page}`, attempt)
  const reports = page === 1 ? initialReports : result.data?.reports
  const currentPage = result.data?.page ?? page
  const total = result.data?.total ?? initialTotal
  const offset = (currentPage - 1) * initialReports.length
  const loading = page !== 1 && result.status === 'loading'
  const groups = [
    { title: 'Current review', reports: reports?.filter(report => report.currentRound) },
    { title: 'Previous reviews', reports: reports?.filter(report => !report.currentRound) },
  ]

  return (
    <Card className="adm-vacancy-report-card">
      <header className="adm-vacancy-report-heading">
        <h2 className="adm-review-card-title"><Icon name="flag" /> Submitted reports</h2>
        <p className="adm-vacancy-report-count" role="status">
          {loading ? 'Loading reports…' : reports?.length
            ? `Showing ${reportNumber.format(offset + 1)}–${reportNumber.format(offset + reports.length)} of ${reportNumber.format(total)} reports`
            : `${reportNumber.format(total)} reports`}
        </p>
      </header>
      {groups.map(group => group.reports?.length > 0 && (
        <div className="adm-vacancy-report-group" key={group.title}>
          <h3>{group.title}</h3>
          <ul>
            {group.reports.map((report, index) => (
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
        </div>
      ))}
      {result.status === 'error' && <p role="alert">Could not load this page of reports.</p>}
      {(total > initialReports.length || page > 1) && (
        <nav className="adm-vacancy-report-pagination" aria-label="Submitted report pages">
          <Button variant="outline" disabled={loading || page === 1} onClick={() => setPage(Math.max(1, currentPage - 1))}>Previous</Button>
          {result.status === 'error'
            ? <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button>
            : <Button variant="outline" disabled={loading || offset + (reports?.length ?? 0) >= total}
                onClick={() => setPage(currentPage + 1)}>Next</Button>}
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
            <SubmittedReports key={id} id={id} initialReports={reports} initialTotal={listing.reportCount} />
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
