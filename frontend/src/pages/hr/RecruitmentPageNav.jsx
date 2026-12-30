import { NavLink, useLocation, useSearchParams } from 'react-router-dom'

export default function RecruitmentPageNav({ type, overview = false }) {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const applicants = type === 'applicants'
  const vacancyId = applicants ? params.get('vacancyId') : ''
  const search = vacancyId ? new URLSearchParams({ vacancyId }).toString() : ''
  const base = `/hr/${type}`
  const list = overview ? (applicants ? `${base}/all` : base) : pathname

  return (
    <nav className="adm-catalogue-views adm-management-page-nav hr-app-views"
      aria-label={applicants ? 'Applicant pages' : 'Vacancy pages'}>
      <NavLink to={{ pathname: `${base}/summary`, search }} end>Overview</NavLink>
      <NavLink to={{ pathname: list, search }} end>
        {applicants ? 'Applications' : 'Listings'}
      </NavLink>
    </nav>
  )
}
