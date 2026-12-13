import { Button } from '../HrShared'

const sampleApplicants = [
  {
    name: 'Daniel Tan',
    role: 'Junior Software Developer',
    state: 'In review',
  },
  {
    name: 'Farah Lee',
    role: 'Junior Software Developer',
    state: 'Submitted',
  },
  {
    name: 'Aina Rahman',
    role: 'Junior Software Developer',
    state: 'In review',
  },
  {
    name: 'Aina Rahman',
    role: 'Graduate QA Analyst',
    state: 'Submitted',
  },
]

const allApplicantStages = [
  ['All', 4],
  ['Submitted', 2],
  ['In review', 2],
  ['Shortlisted', 0],
  ['Rejected', 0],
]

const vacancyApplicantStages = afterShortlist => [
  ['All', 3],
  ['Submitted', 1],
  ['In review', afterShortlist ? 1 : 2],
  ['Shortlisted', afterShortlist ? 1 : 0],
  ['Rejected', 0],
]

function StageFilters({ stages, selectedStage, onStageChange }) {
  return (
    <section className="hr-card hr-stage-card">
      <strong>Application stage · Counts for the sample records shown</strong>
      <div className="hr-stage-tabs">
        {stages.map(([stage, count]) => (
          <button
            className={selectedStage === stage ? 'selected' : ''}
            onClick={() => onStageChange(stage)}
            key={stage}
          >
            {stage} ({count})
          </button>
        ))}
      </div>
    </section>
  )
}

function ApplicantRow({ applicant, index, afterShortlist, onOpen }) {
  const isAina = applicant.name === 'Aina Rahman'
  const skills = isAina
    ? '3 met · 1 partial · 1 not evidenced'
    : applicant.skills.replaceAll(' · ', ', ')
  const education = isAina ? 'IT degree · Meets' : 'Review qualification'
  const experience = isAina ? (
    <>
      IT Intern<br />
      Not scored
    </>
  ) : 'Not scored'
  const stage = afterShortlist && isAina ? 'Shortlisted' : applicant.state

  return (
    <div className="hr-applicant-row" key={`${applicant.name}${applicant.role}${index}`}>
      <strong>{applicant.name}</strong>
      <span>{skills}</span>
      <span>{education}</span>
      <span>{experience}</span>
      <span>{applicant.score}% · {stage}</span>
      <button onClick={() => onOpen(applicant)}>
        View applicant details
      </button>
    </div>
  )
}

function ApplicantTable({ applicants, afterShortlist, onOpen }) {
  const columns = [
    'Applicant',
    'Skills evidence',
    'Education',
    'Experience',
    'Match / stage',
    'Action',
  ]

  return (
    <section className="hr-applicant-table">
      <div className="hr-applicant-table-head">
        {columns.map(column => <span key={column}>{column}</span>)}
      </div>

      {applicants.length > 0 ? (
        applicants.map((applicant, index) => (
          <ApplicantRow
            applicant={applicant}
            index={index}
            afterShortlist={afterShortlist}
            onOpen={onOpen}
            key={`${applicant.name}${applicant.role}${index}`}
          />
        ))
      ) : (
        <div className="hr-empty">No applicants in this stage.</div>
      )}
    </section>
  )
}

function openApplicantDetails(applicant, setSelected, setSelectedRole, go) {
  setSelected(applicant.name)
  setSelectedRole(applicant.role)
  go('applicants/review')
}

export function AllApplicantsPage({
  go,
  tab,
  setTab,
  search,
  setSelected,
  setSelectedRole,
  vacancyPicker,
}) {
  const visibleApplicants = sampleApplicants.filter(applicant => {
    const matchesStage = tab === 'All' || applicant.state === tab
    const searchText = `${applicant.name} ${applicant.role} ${applicant.state}`
      .toLowerCase()
    const matchesSearch = searchText.includes(search.toLowerCase())

    return matchesStage && matchesSearch
  })

  function handleApplicantOpen(applicant) {
    openApplicantDetails(applicant, setSelected, setSelectedRole, go)
  }

  return (
    <>
      <header className="hr-page-title hr-applicants-title hr-all-applicants-title">
        <h1>All applicants</h1>
        <p>18 applications across 2 vacancies · Showing 4 sample records</p>
      </header>

      <section className="hr-card hr-applicant-vacancy">
        <label>
          <span>Vacancy</span>
          {vacancyPicker('All vacancies')}
        </label>
      </section>

      <StageFilters
        stages={allApplicantStages}
        selectedStage={tab}
        onStageChange={setTab}
      />

      <section className="hr-card hr-all-applications">
        <div className="hr-all-applications-head">
          <strong>APPLICANT</strong>
          <strong>VACANCY</strong>
          <strong>APPLICATION STATUS</strong>
          <strong>ACTION</strong>
        </div>

        {visibleApplicants.map((applicant, index) => (
          <div
            className="hr-all-applications-row"
            key={`${applicant.name}${applicant.role}${index}`}
          >
            <strong>{applicant.name}</strong>
            <span>{applicant.role}</span>
            <span>{applicant.state}</span>
            <button onClick={() => handleApplicantOpen(applicant)}>
              View applicant details
            </button>
          </div>
        ))}

        {visibleApplicants.length === 0 && (
          <div className="hr-empty">No applicants in this stage.</div>
        )}
      </section>

      <aside className="hr-application-guidance">
        <h2>One row represents one application</h2>
        <p>
          A person can apply for more than one vacancy. Select a vacancy to
          compare candidates against the same requirements and match criteria.
        </p>
      </aside>
    </>
  )
}

export function ApplicantsPage({
  page,
  filtered,
  tab,
  setTab,
  go,
  setSelected,
  setSelectedRole,
  vacancyPicker,
}) {
  const graduate = page.includes('graduate')
  const all = page.includes('all')
  const afterShortlist = page.includes('after-shortlist')
  const role = graduate
    ? 'Graduate QA Analyst'
    : all
      ? 'All vacancies'
      : 'Junior Software Developer'

  const visibleApplicants = filtered
    .filter(applicant => all || applicant.role === role)
    .filter(applicant => {
      if (tab === 'All') return true

      const stage = afterShortlist && applicant.name === 'Aina Rahman'
        ? 'Shortlisted'
        : applicant.state

      return stage === tab
    })

  const vacancyName = all
    ? 'All vacancies'
    : graduate
      ? 'Graduate QA Analyst · Kuala Lumpur'
      : 'Junior Software Developer · Melaka'
  const applicantCount = graduate ? '6' : '12'
  const stages = vacancyApplicantStages(afterShortlist)

  function handleApplicantOpen(applicant) {
    openApplicantDetails(applicant, setSelected, setSelectedRole, go)
  }

  return (
    <>
      <header className="hr-page-title hr-applicants-title">
        <h1>Applicants · {role}</h1>
        <p>
          {role} · {applicantCount} applicants · Showing {visibleApplicants.length} sample records
        </p>
      </header>

      <section className="hr-card hr-applicant-vacancy">
        <label>
          <span>Vacancy</span>
          {vacancyPicker(vacancyName)}
        </label>
      </section>

      <StageFilters
        stages={stages}
        selectedStage={tab}
        onStageChange={setTab}
      />

      <section className="hr-card hr-screening-card">
        <h2>Screen against this vacancy</h2>
        <p>
          Skills: Java, SQL, Git, Docker and unit testing · Intermediate<br />
          Education: IT degree or equivalent · Experience: No experience
          required; internships accepted.
        </p>
      </section>

      <div className="hr-applicant-note">
        Documented match helps prioritise review. Unknown evidence needs
        checking; experience is not scored for this vacancy.
      </div>

      <ApplicantTable
        applicants={visibleApplicants}
        afterShortlist={afterShortlist}
        onOpen={handleApplicantOpen}
      />

      <p className="hr-applicant-disclaimer">
        Illustrative scores · Proposed v1. Compare the same vacancy and scoring
        version. The hiring team makes the decision.
      </p>
      <Button kind="secondary" onClick={() => go('applicants/all')}>
        All applicants
      </Button>
    </>
  )
}
