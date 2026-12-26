import { useParams } from 'react-router-dom'
import PageHeading from '../../components/admin/PageHeading'
import DetailCard from '../../components/admin/DetailCard'
import VacancyListingDetails from '../../components/admin/VacancyListingDetails'
import Button from '../../components/admin/Button'
import NotFoundNotice from '../../components/admin/NotFoundNotice'
import useApiLoad from '../../hooks/useApiLoad'
import { getModeratedVacancy } from '../../services/adminVacancies'

export default function VacancyOutcomePage() {
  const { id } = useParams()
  const result = useApiLoad(getModeratedVacancy, id)
  const vacancy = result.data?.listing

  if (result.status === 'loading') return <p role="status">Loading vacancy outcome…</p>
  if (result.status === 'error' && result.error.response?.status !== 404) {
    return <p role="alert">Could not load the vacancy outcome.</p>
  }
  if (vacancy?.status !== 'Inactive') {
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
      <DetailCard
        title="Deactivation confirmed"
        items={[
          { label: 'Vacancy', value: vacancy.title },
          { label: 'Employer', value: vacancy.employer },
          { label: 'New status', value: vacancy.status },
          {
            label: 'Effect',
            value: 'Job seekers will no longer find this listing in job discovery.',
          },
        ]}
      />
      <VacancyListingDetails listing={vacancy} vacancy={result.data.vacancy} />
      <div>
        <Button to="/admin/vacancies" style={{ width: 240 }}>
          Back to moderation
        </Button>
      </div>
    </>
  )
}
