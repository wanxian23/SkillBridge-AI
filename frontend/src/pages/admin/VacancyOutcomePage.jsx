import { useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import Card from '../../components/admin/Card'
import VacancyListingDetails from '../../components/admin/VacancyListingDetails'
import DecisionPanel from '../../components/admin/DecisionPanel'
import NotFoundNotice from '../../components/admin/NotFoundNotice'
import RestoreVacancyDialog from '../../components/admin/RestoreVacancyDialog'
import useApiLoad from '../../hooks/useApiLoad'
import { getModeratedVacancy } from '../../services/adminVacancies'

export default function VacancyOutcomePage() {
  const { id } = useParams()
  const [attempt, setAttempt] = useState(0)
  const [confirmRestore, setConfirmRestore] = useState(false)
  const result = useApiLoad(getModeratedVacancy, id, attempt)
  const vacancy = result.data?.listing
  const restored = vacancy?.status === 'Published' && vacancy.reportCount > 0

  if (result.status === 'loading') return <p role="status">Loading vacancy outcome…</p>
  if (result.status === 'error' && result.error.response?.status !== 404) {
    return <p role="alert">Could not load the vacancy outcome.</p>
  }
  if (vacancy?.status !== 'Inactive' && !restored) {
    return (
      <NotFoundNotice
        title="Listing status updated"
        backTo="/admin/vacancies"
        backLabel="Back to moderation"
      />
    )
  }

  return (
    <>
      <PageHeading
        title="Listing status updated"
        subtitle={vacancy.title}
      />
      <div className="adm-columns adm-vacancy-review">
        <div className="adm-vacancy-review-content">
          <Card title="Decision summary">
            <div className="adm-company-outcome-status" data-status={restored ? 'APPROVED' : 'REJECTED'}>
              <strong>{restored ? 'Vacancy restored' : 'Vacancy deactivated'}</strong>
              <p>{restored
                ? 'The vacancy is visible to job seekers if the closing date has not passed.'
                : 'The vacancy is hidden from job discovery. Existing applicants can still view their applications.'}</p>
            </div>
          </Card>
          <VacancyListingDetails listing={vacancy} vacancy={result.data.vacancy} />
        </div>
        <DecisionPanel
          title={restored ? 'Vacancy restored' : 'Restore this vacancy?'}
          description={restored
            ? 'The listing is back in Published status. You can return to the moderation queue.'
            : 'Restore the vacancy if it should be available to job seekers again.'}
          confirmLabel={restored ? undefined : 'Restore vacancy'}
          onConfirm={() => setConfirmRestore(true)}
          cancelLabel="Back to moderation"
          cancelTo="/admin/vacancies"
          cancelVariant="outline"
        />
      </div>
      {confirmRestore && <RestoreVacancyDialog id={id} expectedStatus="INACTIVE"
        onClose={() => setConfirmRestore(false)} onRestored={() => {
          setConfirmRestore(false)
          setAttempt(value => value + 1)
        }} />}
    </>
  )
}
