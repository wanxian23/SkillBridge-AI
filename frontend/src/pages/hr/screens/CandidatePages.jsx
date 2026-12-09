import { AiCard, Badge, Button } from '../HrShared'

function CandidateSummary({ candidate }) {
  return (
    <section className="hr-card hr-applied-card">
      <div>
        <small>Applied vacancy</small>
        <h2>{candidate.role} · Straits Digital</h2>
        <p>Melaka · Full-time · RM 3,200–4,200/month</p>
        <span>IT degree or equivalent · No experience required</span>
      </div>
      <div>
        <strong>Submitted resume &amp; profile</strong>
        <p>Education and skills evidence available below.</p>
        <span>Resume file: unavailable in sample</span>
      </div>
    </section>
  )
}

function MatchSummary({ score }) {
  return (
    <section className="hr-card hr-match-summary">
      <div className="hr-eyebrow">DOCUMENTED MATCH</div>
      <strong className="hr-big-score">{score}%</strong>
      <b>Provisional · Proposed v1</b>
      <p>55.5 / 75 scored points</p>
      <small>Experience excluded: no experience required.</small>
      <div className="hr-match-missing">
        <strong>Docker evidence is missing</strong>
        <span>17% of scored weight unknown. Possible range: 74–91%.</span>
      </div>
      <small>
        Requirement coverage, not hiring probability. The recruiter makes the
        decision.
      </small>
    </section>
  )
}

function MatchComparison() {
  return (
    <section className="hr-card hr-compare-card">
      <h2>How the applicant compares</h2>

      <div className="hr-compare-section">
        <div>
          <h3>Skills &amp; proficiency</h3>
          <p>Required: Java, SQL, Git, Docker and unit testing · Intermediate</p>
          <span>Profile: Java, SQL and Git · Unit testing partial</span>
          <small>3 met · 1 partial · 1 not evidenced</small>
        </div>
        <b>45.5 / 65 points</b>
      </div>

      <div className="hr-compare-section">
        <div>
          <h3>Education &amp; credentials</h3>
          <p>Required: IT degree or equivalent</p>
          <span>Bachelor of Information Technology · UTeM</span>
          <small>Meets the stated requirement</small>
        </div>
        <b>10 / 10 points</b>
      </div>

      <div className="hr-compare-section">
        <div>
          <h3>Relevant experience</h3>
          <p>No experience required · Internships accepted</p>
          <span>IT Intern · Feb–Jul 2026</span>
          <small>Experience does not reduce this vacancy’s match score</small>
        </div>
        <b>Not scored</b>
      </div>
    </section>
  )
}

function SupportingEvidence({ go }) {
  return (
    <section className="hr-card hr-review-evidence">
      <h2>Supporting evidence</h2>
      <p>Evidence from the applicant’s profile and submitted links.</p>

      <div className="hr-evidence-item">
        <span>▧</span>
        <div>
          <strong>Campus equipment booking portal</strong>
          <small>Academic project · Java, MySQL</small>
          <p>Built a booking portal with authentication and an equipment inventory.</p>
        </div>
        <Badge type="success">PROJECT</Badge>
      </div>

      <div className="hr-evidence-item">
        <span>▧</span>
        <div>
          <strong>IT Intern</strong>
          <small>Melaka Tech Solutions · Feb–Jul 2026</small>
          <p>Testing and internal application updates.</p>
        </div>
        <Badge>EXPERIENCE</Badge>
      </div>

      <div className="hr-review-actions">
        <Button onClick={() => go('applicants/shortlist')}>
          Shortlist applicant
        </Button>
        <Button kind="secondary" onClick={() => go('applicants/reject')}>
          Reject applicant
        </Button>
        <button className="hr-text-link" onClick={() => go('evidence')}>
          View supporting evidence →
        </button>
      </div>
    </section>
  )
}

export function CandidateReviewPage({
  candidate,
  page,
  assistantOpen,
  setAssistantOpen,
  assistant,
  setAssistant,
  go,
}) {
  const applicationStage = page.includes('shortlisted-review')
    ? 'Shortlisted'
    : 'In review'

  return (
    <>
      <header className="hr-page-title hr-candidate-title">
        <h1>{candidate.name}</h1>
        <p>{candidate.role} · {applicationStage} · Applied 12 Oct 2026</p>
      </header>

      <CandidateSummary candidate={candidate} />

      <div className="hr-candidate-compare">
        <MatchSummary score={candidate.score} />
        <MatchComparison />
      </div>

      <SupportingEvidence go={go} />

      <button
        className="hr-ai-launcher"
        onClick={() => setAssistantOpen(!assistantOpen)}
      >
        <span>Applicant AI Assistant</span>
        <i>☏</i>
      </button>

      {assistantOpen && (
        <div className="hr-ai-drawer">
          <button
            className="hr-ai-close"
            onClick={() => setAssistantOpen(false)}
          >
            ×
          </button>
          <AiCard
            assistant={assistant}
            setAssistant={setAssistant}
            candidate={candidate}
          />
        </div>
      )}
    </>
  )
}

function DecisionPerson({ candidate }) {
  return (
    <div className="hr-decision-person">
      <span className={`hr-candidate-avatar ${candidate.color}`}>
        {candidate.initials}
      </span>
      <span>
        <strong>{candidate.name}</strong>
        <small>{candidate.role} · {candidate.score}% match</small>
      </span>
    </div>
  )
}

export function ApplicantDecisionPage({
  candidate,
  go,
  setShortlistedNames,
  flash,
  reject = false,
}) {
  const title = reject
    ? `Are you sure you want to decline ${candidate.name}?`
    : `Move ${candidate.name} to your shortlist?`
  const message = reject
    ? 'This action updates the application status. Add an optional reason for your records.'
    : 'This candidate will be marked as shortlisted for Junior Software Developer. You can update your decision later.'
  const actionLabel = reject ? 'Confirm decline' : 'Confirm shortlist →'

  function confirmDecision() {
    if (reject) {
      go('applicants')
      flash('Application declined.')
      return
    }

    setShortlistedNames(names => (
      names.includes(candidate.name) ? names : [...names, candidate.name]
    ))
    go('shortlisted')
    flash(`${candidate.name} added to shortlist.`)
  }

  return (
    <div className="hr-centered-wrap">
      <section className="hr-card hr-decision-card">
        <div className={`hr-decision-icon ${reject ? 'red' : 'green'}`}>
          {reject ? '×' : '✓'}
        </div>
        <Badge type={reject ? 'rejected' : 'success'}>
          {reject ? 'DECLINE APPLICATION' : 'SHORTLIST CANDIDATE'}
        </Badge>
        <h1>{title}</h1>
        <p>{message}</p>

        <DecisionPerson candidate={candidate} />

        {reject && (
          <label className="hr-field">
            <span>Reason <small>Optional</small></span>
            <textarea placeholder="Add a private note..." />
          </label>
        )}

        <Button kind={reject ? 'danger' : ''} onClick={confirmDecision}>
          {actionLabel}
        </Button>
        <button className="hr-text-link" onClick={() => go('applicants/review')}>
          Cancel and return to review
        </button>
      </section>
    </div>
  )
}

export function ShortlistedPage({ candidate, go }) {
  return (
    <>
      <header className="hr-page-title hr-status-page-title">
        <h1>Application status updated</h1>
        <p>{candidate.role} · Straits Digital</p>
      </header>

      <section className="hr-card hr-status-updated">
        <span className="hr-status-check">✓</span>
        <strong>Candidate shortlisted</strong>
        <p>
          {candidate.name}’s application is now shortlisted for {candidate.role}.
        </p>
      </section>

      <Button onClick={() => go('applicants/after-shortlist')}>
        Back to applicants <span>→</span>
      </Button>
    </>
  )
}

export function ApplicantEvidencePage({ candidate, go }) {
  return (
    <>
      <header className="hr-page-title hr-evidence-page-title">
        <h1>Applicant evidence</h1>
        <p>{candidate.name} · Application for {candidate.role}</p>
      </header>

      <section className="hr-card hr-evidence-section">
        <h2>Education &amp; credentials</h2>
        <p>
          Vacancy requirement: IT degree or equivalent<br />
          Applicant record: Bachelor of Information Technology · UTeM<br />
          Assessment: Meets the stated requirement based on the supplied profile.
        </p>
      </section>

      <section className="hr-card hr-evidence-section">
        <h2>Relevant experience</h2>
        <p>
          Vacancy requirement: No experience required; internships accepted<br />
          Applicant record: IT Intern · Feb–Jul 2026<br />
          Experience is excluded from the score. Confirm the internship duties
          during screening.
        </p>
      </section>

      <section className="hr-card hr-evidence-section">
        <h2>Project and skills evidence</h2>
        <p>
          Campus equipment booking portal · Java and MySQL<br />
          Profile skills: Java, SQL and Git; unit testing is partial. Docker
          evidence is not provided.<br />
          Ask for examples where evidence is incomplete; do not assume an
          unlisted skill is absent.
        </p>
      </section>

      <section className="hr-evidence-practical">
        <h2>Practical fit · Not included in the score</h2>
        <p>
          Location: Melaka · Same city<br />
          Salary preference: Not provided · Vacancy: RM 3,200–4,200/month<br />
          Employment: Full-time · Work mode: Not stated by employer
        </p>
      </section>

      <Button onClick={() => go('applicants/review')}>
        Back to candidate review
      </Button>
    </>
  )
}
