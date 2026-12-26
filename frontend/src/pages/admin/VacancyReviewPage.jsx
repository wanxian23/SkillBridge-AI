import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import Button from '../../components/admin/Button'
import VacancyListingDetails from '../../components/admin/VacancyListingDetails'
import DecisionPanel from '../../components/admin/DecisionPanel'
import NotFoundNotice from '../../components/admin/NotFoundNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { deactivateReportedVacancy, getModeratedVacancy } from '../../services/adminVacancies'

const reportDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })

export default function VacancyReviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const result = useApiLoad(getModeratedVacancy, id)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (result.status === 'loading') return <p role="status">Loading vacancy reports…</p>
  if (result.status === 'error' && result.error.response?.status !== 404) {
    return <p role="alert">Could not load vacancy reports.</p>
  }
  if (!result.data) {
    return (
      <NotFoundNotice
        title="Review flagged vacancy"
        backTo="/admin/vacancies"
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
        subtitle={listing.title}
      />
      <div className={canDeactivate ? 'adm-columns adm-vacancy-review' : 'adm-vacancy-review'}>
        <div className="adm-vacancy-review-content">
          {reports.length > 0 && (
            <Card title={reports.length === 1 ? 'Submitted report' : 'Submitted reports'} className="adm-vacancy-report-card">
              <ul>
                {reports.map((report, index) => (
                  <li key={index}>
                    <div className="adm-vacancy-report-meta">
                      <span>{reports.length === 1 ? 'Reason for reporting' : `Report ${index + 1}`}</span>
                      {report.reportedAt && (
                        <time dateTime={report.reportedAt}>{reportDate.format(new Date(report.reportedAt))}</time>
                      )}
                    </div>
                    <p>{report.reason}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {reports.length > 0 && <hr className="adm-vacancy-review-divider" />}
          <VacancyListingDetails listing={listing} vacancy={vacancy} />
        </div>
        {canDeactivate && (
          <div>
            <DecisionPanel
              title="Deactivate this listing?"
              description="The listing will remain hidden from job discovery. Existing applicants can still view their applications."
              confirmLabel={saving ? 'Deactivating…' : 'Deactivate vacancy'}
              confirmVariant="danger-solid"
              onConfirm={confirmDeactivation}
              confirmDisabled={saving}
              cancelLabel="Cancel review"
              cancelTo="/admin/vacancies"
              cancelVariant="outline"
            />
            {error && <p className="adm-field-error" role="alert">{error}</p>}
          </div>
        )}
      </div>
      {!canDeactivate && <div><Button to="/admin/vacancies" variant="outline">Back to moderation</Button></div>}
    </>
  )
}
