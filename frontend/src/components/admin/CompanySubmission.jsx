import { useState } from 'react'
import { useParams } from 'react-router-dom'
import useApiLoad from '../../hooks/useApiLoad'
import { errorStatus, getCompanyVerificationReview } from '../../services/adminApi'
import PageHeading from './PageHeading'
import LoadNotice from './LoadNotice'
import NotFoundNotice from './NotFoundNotice'

export default function CompanySubmission({ title, children }) {
  const { id } = useParams()
  const [reload, setReload] = useState(0)
  const result = useApiLoad(getCompanyVerificationReview, id, reload)
  if (result.status === 'ready') return children(result.data)
  if (errorStatus(result.error ?? {}) === 404) {
    return <NotFoundNotice title={title} backTo="/admin/companies/submissions" backLabel="Back to verification queue" />
  }
  return (
    <>
      <PageHeading title={title} context="ADMINISTRATOR · Employer verification" showUser={false} />
      <LoadNotice status={result.status} onRetry={() => setReload(value => value + 1)} what="the submission" />
    </>
  )
}
