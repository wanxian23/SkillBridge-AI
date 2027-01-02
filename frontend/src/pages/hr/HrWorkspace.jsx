import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Footer from '../../components/common/Footer'
import NotificationBell from '../../components/common/NotificationBell'
import NotificationsPage from '../NotificationsPage'
import HelpAndFeedbackPage from '../HelpAndFeedbackPage'
import ThemeToggle from '../../components/common/ThemeToggle'
import SidebarAccountActions from '../../components/common/SidebarAccountActions'
import WorkspaceSidebar from '../../components/common/WorkspaceSidebar'
import WorkspaceContent from '../../components/common/WorkspaceContent'
import '../../styles/hr.css'
import { SideIcon } from './HrShared'
import { candidates, nav } from './HrData'
import { DashboardPage } from './screens/DashboardPage'
import { VacancyDetailsPage, VacancyEditorPage, VacancyListPage } from './screens/VacanciesPage'
import { RecruiterApplicationDetails, RecruiterApplicationsPage } from './screens/RecruiterApplicationsPage'
import { CompanyProfilePage } from './screens/CompanyProfilePage'
import { VerificationPage } from './screens/VerificationPage'
import RecruitmentSummaryPage from './screens/RecruitmentSummaryPage'
import ApplicantReportsPage from './screens/ApplicantReportsPage'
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

function getInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2)
    .map(part => part[0]?.toUpperCase()).join('') || 'HR'
}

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
    if (page === 'applicants/reports') return route === page
    return route === page
      || (route === 'vacancies/summary' && (page === 'vacancies' || page.startsWith('vacancy/')))
      || (route === 'applicants/summary' && (page.startsWith('applicants') || page === 'shortlisted'))
      || (route === 'vacancy/new' && page.startsWith('vacancy'))
      || (route === 'verification/1' && page.startsWith('verification'))
  }

  const sidebarItems = nav.map(item => item[0] === 'verification/1' && page.startsWith('verification')
    ? [item[0], 'Company Verification', 'building']
    : item)

  const sidebar = (
    <WorkspaceSidebar className="hr-sidebar" brand={
      <Link className="hr-brand" to="/hr/dashboard">
        <img src="/admin-icons/logo-mark.svg" alt="" />
        <span>SkillBridge AI</span>
      </Link>
    }>

      <div className="hr-nav-label">HR / RECRUITER</div>

      <nav aria-label="Recruiter">
        {[...sidebarItems, ['support', 'Help & Feedback', 'document']].map(([route, label, icon]) => (
          <button
            key={route}
            type="button"
            title={label}
            aria-label={label}
            aria-current={isActive(route) ? 'page' : undefined}
            className={`hr-nav-item ${isActive(route) ? 'active' : ''}`}
            disabled={!isVerified && route !== 'verification/1' && route !== 'support'}
            onClick={() => go(route)}
          >
            <span className={`hr-nav-icon ${icon}`} aria-hidden="true">
              <SideIcon type={icon} />
            </span>
            <span className="workspace-sidebar__label">{label}</span>
          </button>
        ))}
      </nav>

      <section className="hr-demo">
        <SidebarAccountActions />
      </section>
    </WorkspaceSidebar>
  )

  const ctx = {
    page,
    recruiterProfile,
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
  else if (page === 'notifications') content = <NotificationsPage />
  else if (page === 'support') content = <HelpAndFeedbackPage recruiter />
  else if (page === 'vacancies') content = <VacancyListPage {...ctx} />
  else if (page === 'vacancies/summary') content = <RecruitmentSummaryPage key="vacancies" type="vacancies" />
  else if (page.startsWith('vacancy/view/')) {
    content = <VacancyDetailsPage id={page.slice('vacancy/view/'.length)} go={go} />
  }
  else if (page.startsWith('vacancy/new') || page.startsWith('vacancy/edit')) {
    content = <VacancyEditorPage key={page} {...ctx} />
  } else if (page.startsWith('applicants/detail/')) {
    const id = page.slice('applicants/detail/'.length)
    content = <RecruiterApplicationDetails key={id} id={id} />
  } else if (page === 'applicants/summary') {
    content = <RecruitmentSummaryPage key="applicants" type="applicants" />
  } else if (page === 'applicants/reports') {
    content = <ApplicantReportsPage />
  } else if (page.startsWith('applicants') || page === 'shortlisted' || page === 'evidence') {
    content = <RecruiterApplicationsPage />
  }
  else if (page === 'company' || page === 'company/edit') {
    content = <CompanyProfilePage key={page} go={go} editing={page === 'company/edit'} onSaved={setRecruiterProfile} />
  }
  else if (page.startsWith('verification')) {
    content = <VerificationPage {...ctx} onVerificationChange={onVerificationChange}
      editingAfterReview={location.state?.editingVerification === true} />
  }
  else content = <DashboardPage {...ctx} />

  const recruiterName = recruiterProfile?.name || 'HR / RECRUITER'
  const companyName = recruiterProfile?.companyDisplayName

  return (
    <div className="hr-shell workspace-frame">
      {sidebar}
      <main className="hr-main workspace-column">
        <header className="hr-shell-header">
          <div className="hr-shell-header__workspace">
            <span className="hr-shell-header__status" aria-hidden="true" />
            <span>HR / Recruiter workspace</span>
          </div>
          <div className="hr-shell-header__account">
            <NotificationBell inboxPath="/hr/notifications" />
            <ThemeToggle />
            <Link className="workspace-profile-link" to="/hr/company" aria-label={`Open company profile for ${recruiterName}`}>
              <span className="hr-shell-header__identity">
                <span>{recruiterName}</span>
                {companyName && <small>{companyName}</small>}
              </span>
              <span className="hr-shell-header__avatar" aria-hidden="true">{getInitials(recruiterName)}</span>
            </Link>
          </div>
        </header>
        <WorkspaceContent>
          <div className={`hr-content ${page === 'dashboard' ? 'hr-dashboard-content' : ''}`}>
            {content}
          </div>
          <Footer />
        </WorkspaceContent>
      </main>
      {notice && <div className="hr-toast">✓ {notice}</div>}
    </div>
  )
}
