import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Footer from '../../components/common/Footer'
import SignOutButton from '../../components/auth/SignOutButton'
import '../../styles/hr.css'
import { SideIcon } from './HrShared'
import { candidates, nav } from './HrData'
import { DashboardPage } from './screens/DashboardPage'
import { VacancyEditorPage, VacancyListPage } from './screens/VacanciesPage'
import { AllApplicantsPage, ApplicantsPage } from './screens/ApplicantsPage'
import {
  ApplicantDecisionPage,
  ApplicantEvidencePage,
  CandidateReviewPage,
  ShortlistedPage,
} from './screens/CandidatePages'
import { CompanyProfilePage } from './screens/CompanyProfilePage'
import { VerificationPage } from './screens/VerificationPage'
import { getRecruiterProfile } from '../../services/recruiter'

const vacancyOptions = [
  {
    name: 'All vacancies',
    detail: 'Applications across every vacancy',
    route: 'applicants/all',
  },
  {
    name: 'Junior Software Developer',
    detail: 'Melaka · Published · 12 applications',
    route: 'applicants',
  },
  {
    name: 'Graduate QA Analyst',
    detail: 'Kuala Lumpur · Published · 6 applications',
    route: 'applicants/graduate',
  },
]

function VacancyPicker({
  value,
  search,
  setSearch,
  open,
  setOpen,
  go,
}) {
  const matches = vacancyOptions.filter(option =>
    `${option.name} ${option.detail}`.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <>
      <button
        type="button"
        className="hr-vacancy-picker-trigger"
        onClick={() => {
          setSearch('')
          setOpen(true)
        }}
      >
        {value}
        <span aria-hidden="true">⌄</span>
      </button>

      {open && (
        <div className="hr-vacancy-picker-overlay" onClick={() => setOpen(false)}>
          <section
            className="hr-vacancy-picker-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Choose vacancy"
            onClick={event => event.stopPropagation()}
          >
            <h2>Choose vacancy</h2>
            <input
              autoFocus
              className="hr-vacancy-picker-search"
              placeholder="Search by job title or location"
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
            <div className="hr-vacancy-picker-results">
              {matches.length > 0 ? (
                matches.map(option => (
                  <button
                    key={option.name}
                    onClick={() => {
                      setOpen(false)
                      go(option.route)
                    }}
                  >
                    <strong>{option.name}</strong>
                    <span>{option.detail}</span>
                  </button>
                ))
              ) : (
                <div className="hr-vacancy-picker-empty">
                  <strong>No vacancies found</strong>
                  <span>Try another job title or location, or clear your search.</span>
                </div>
              )}
            </div>
            <button className="hr-vacancy-picker-action" onClick={() => setOpen(false)}>
              Cancel
            </button>
            {search && (
              <button className="hr-vacancy-picker-action" onClick={() => setSearch('')}>
                Clear search
              </button>
            )}
          </section>
        </div>
      )}
    </>
  )
}

export default function HrWorkspace({ isVerified, onVerificationChange }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [recruiterProfile, setRecruiterProfile] = useState(null)
  const [tab, setTab] = useState('All')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState('Aina Rahman')
  const [selectedRole, setSelectedRole] = useState('Junior Software Developer')
  const [experience, setExperience] = useState('Not required')
  const [assistant, setAssistant] = useState('Home')
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [companyFile, setCompanyFile] = useState('')
  const [authorityFile, setAuthorityFile] = useState('')
  const [shortlistedNames, setShortlistedNames] = useState(['Daniel Tan', 'Farah Lee'])
  const [vacancyFilter, setVacancyFilter] = useState('All statuses')
  const [vacancySelectorOpen, setVacancySelectorOpen] = useState(false)
  const [vacancySearch, setVacancySearch] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    getRecruiterProfile(controller.signal).then(
      profile => {
        if (!controller.signal.aborted) setRecruiterProfile(profile)
      },
      () => {
        if (!controller.signal.aborted) setRecruiterProfile(null)
      },
    )

    return () => controller.abort()
  }, [])

  const page = location.pathname.replace(/^\/hr\/?/, '') || 'dashboard'
  const candidate = candidates.find(item => item.name === selected && item.role === selectedRole)
    || candidates.find(item => item.name === selected)
    || candidates[2]
  const filtered = useMemo(() => candidates.filter(item => {
    const matchesTab = tab === 'All' || item.state === tab
    const matchesSearch = `${item.name} ${item.role} ${item.skills}`
      .toLowerCase()
      .includes(search.toLowerCase())
    return matchesTab && matchesSearch
  }), [tab, search])

  function go(route, options) {
    navigate(`/hr/${route}`, options)
  }

  function flash(message) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2600)
  }

  function isActive(route) {
    return route === page
      || (route === 'company' && page === 'company/edit')
      || (route === 'applicants/all' && page.startsWith('applicants'))
      || (route === 'applicants' && (page.startsWith('applicants') || page === 'shortlisted'))
      || (route === 'vacancy/new' && page.startsWith('vacancy'))
      || (route === 'verification/1' && page.startsWith('verification'))
  }

  const sidebarItems = page.startsWith('verification')
    ? [
        ['dashboard', 'Recruiter dashboard', 'home'],
        ['vacancies', 'Vacancies', 'briefcase'],
        ['applicants', 'Applicants', 'person'],
        ['company', 'Company profile', 'building'],
        ['verification/1', 'Company verification', 'building'],
      ]
    : nav

  const sidebar = (
    <aside className="hr-sidebar">
      <Link className="hr-brand" to="/hr/dashboard">
        <img src="/admin-icons/logo-mark.svg" alt="" />
        <span>SkillBridge AI</span>
      </Link>

      <div className="hr-nav-label">HR / RECRUITER</div>

      <nav>
        {sidebarItems.map(([route, label, icon]) => (
          <button
            key={route}
            type="button"
            className={`hr-nav-item ${isActive(route) ? 'active' : ''}`}
            disabled={!isVerified && route !== 'company' && route !== 'verification/1'}
            onClick={() => go(route)}
          >
            <span className={`hr-nav-icon ${icon}`} aria-hidden="true">
              <SideIcon type={icon} />
            </span>
            {label}
          </button>
        ))}
      </nav>

      <section className="hr-demo">
        <div className="hr-nav-label">CURRENT LOGIN</div>
        <div className="hr-demo-name">{recruiterProfile?.name || 'Recruiter'}</div>
        <SignOutButton className="hr-signout" />
      </section>
    </aside>
  )

  const ctx = {
    page,
    candidate,
    filtered,
    tab,
    setTab,
    search,
    setSearch,
    selected,
    setSelected,
    selectedRole,
    setSelectedRole,
    experience,
    setExperience,
    assistant,
    setAssistant,
    assistantOpen,
    setAssistantOpen,
    companyFile,
    setCompanyFile,
    authorityFile,
    setAuthorityFile,
    shortlistedNames,
    setShortlistedNames,
    vacancyFilter,
    setVacancyFilter,
    go,
    flash,
    vacancyPicker: value => (
      <VacancyPicker
        value={value}
        search={vacancySearch}
        setSearch={setVacancySearch}
        open={vacancySelectorOpen}
        setOpen={setVacancySelectorOpen}
        go={go}
      />
    ),
  }

  let content
  if (page === 'dashboard') content = <DashboardPage {...ctx} />
  else if (page === 'vacancies') content = <VacancyListPage {...ctx} />
  else if (page.startsWith('vacancy/new') || page.startsWith('vacancy/edit')) {
    content = <VacancyEditorPage {...ctx} />
  } else if (page === 'applicants/all') content = <AllApplicantsPage {...ctx} />
  else if (['applicants', 'applicants/graduate', 'applicants/after-shortlist'].includes(page)) {
    content = <ApplicantsPage {...ctx} />
  } else if (['applicants/review', 'applicants/shortlisted-review'].includes(page)) {
    content = <CandidateReviewPage {...ctx} />
  } else if (page === 'applicants/shortlist') content = <ApplicantDecisionPage {...ctx} />
  else if (page === 'applicants/reject') content = <ApplicantDecisionPage {...ctx} reject />
  else if (page === 'shortlisted') content = <ShortlistedPage {...ctx} />
  else if (page === 'company' || page === 'company/edit') {
    content = <CompanyProfilePage key={page} go={go} editing={page === 'company/edit'} onSaved={setRecruiterProfile} />
  }
  else if (page.startsWith('verification')) {
    content = <VerificationPage {...ctx} onVerificationChange={onVerificationChange}
      editingAfterReview={location.state?.editingVerification === true} />
  }
  else if (page === 'evidence') content = <ApplicantEvidencePage {...ctx} />
  else content = <DashboardPage {...ctx} />

  const verificationPage = page.startsWith('verification')
  const applicantPage = page.startsWith('applicants') || page === 'evidence'
  const recruiterName = recruiterProfile?.name || 'HR / RECRUITER'
  const companyName = recruiterProfile?.companyDisplayName

  return (
    <div className="hr-shell">
      {sidebar}
      <main className="hr-main">
        <div className={`hr-content ${page === 'dashboard' ? 'hr-dashboard-content' : ''}`}>
          {page !== 'dashboard' && (
            <div className="hr-dashboard-context">
              <span>{verificationPage ? `HR / RECRUITER · ${recruiterName}` : 'HR / RECRUITER'}</span>
              <span>
                {verificationPage
                  ? ''
                  : applicantPage
                    ? [recruiterName, companyName].filter(Boolean).join(' · ')
                    : `${recruiterName} · HR / RECRUITER`}
              </span>
            </div>
          )}
          {content}
        </div>
        <Footer />
      </main>
      {notice && <div className="hr-toast">✓ {notice}</div>}
    </div>
  )
}
