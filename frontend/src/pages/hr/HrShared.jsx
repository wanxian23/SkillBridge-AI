const iconPaths = {
  document: <path d="M4 1.5h5.5l3 3v10h-8.5zM9.5 1.5v3h3M6 7.5h4m-4 3h4" />,
  education: <path d="m1.5 6 6.5-3 6.5 3L8 9 1.5 6Zm2.75 1.4v3.2c2.4 2 5.1 2 7.5 0V7.4M14.5 6v4" />,
  checklist: <path d="M7 4h7M7 8h7m-7 4h7M2 4l1 1 2-2M2 8l1 1 2-2m-3 5 1 1 2-2" />,
  home: <path d="m2.5 7 5.5-4.5L13.5 7v6.5h-4v-4h-3v4h-4z" />,
  briefcase: (
    <>
      <rect x="2" y="5" width="12" height="8.5" rx="1.5" />
      <path d="M5.5 5V3.5h5V5M2 8.5h12M6.5 8.5v1.5h3V8.5" />
    </>
  ),
  person: (
    <>
      <circle cx="8" cy="5" r="2.5" />
      <path d="M3 13c.4-2.4 2.1-3.5 5-3.5s4.6 1.1 5 3.5" />
    </>
  ),
  building: (
    <>
      <rect x="2.5" y="2" width="11" height="12" rx="1" />
      <path d="M5 5h1m3 0h1M5 8h1m3 0h1M6 14v-3h4v3" />
    </>
  ),
  shield: (
    <>
      <path d="M8 1.8 13 4v3.8c0 3.1-2 5.1-5 6.4-3-1.3-5-3.3-5-6.4V4z" />
      <path d="m5.5 7.5 1.6 1.6 3.4-3.4" />
    </>
  ),
}

export function SideIcon({ type }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths[type]}
    </svg>
  )
}

export function Badge({ children, type = '' }) {
  return <span className={`hr-badge ${type}`}>{children}</span>
}

export function Button({ children, kind = '', ...props }) {
  return (
    <button className={`hr-button ${kind}`} {...props}>
      {children}
    </button>
  )
}

export function Field({ label, value, placeholder, type = 'text' }) {
  return (
    <label className="hr-field">
      <span>{label}</span>
      <input type={type} defaultValue={value} placeholder={placeholder} />
    </label>
  )
}

export function Header({ eyebrow, title, subtitle, action }) {
  return (
    <header className="hr-header">
      <div>
        <div className="hr-eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action && <div className="hr-header-action">{action}</div>}
    </header>
  )
}

const assistantStates = ['Home', 'Summary', 'Match', 'Questions', 'Links', 'Sources', 'Draft']

function assistantCopy(candidate) {
  return {
    Home: 'Ask about a candidate, compare requirements, or prepare your next step.',
    Summary: `${candidate.name} shows a 74% documented match. Java and SQL are evidenced; Docker needs review.`,
    Match: 'The score uses documented skills and education. Experience is excluded because this vacancy does not require it.',
    Questions: '1. Tell us about your Java project. 2. How did you test your application? 3. What have you used Docker for?',
    Links: 'Open the vacancy criteria or candidate supporting evidence to review the original details.',
    Sources: (
      'Source: candidate profile, project description, education and experience '
      + 'entries. Unknown evidence is not treated as a mismatch.'
    ),
    Draft: `Hi ${candidate.name.split(' ')[0]}, thanks for applying. Could you share more about your experience with Docker?`,
  }
}

export function AiCard({ assistant, setAssistant, candidate }) {
  const content = assistantCopy(candidate)
  const titles = {
    Home: 'How can I help?',
    Summary: `${candidate.name} at a glance`,
    Match: 'Explain this match',
    Questions: 'Suggested interview questions',
    Links: 'Helpful links',
    Sources: 'Evidence sources',
    Draft: 'Draft a candidate message',
  }

  return (
    <section className="hr-card hr-ai-card">
      <div className="hr-ai-head">
        <span>✳</span>
        <div>
          <strong>SkillBridge AI</strong>
          <small>Recruiter assistant</small>
        </div>
        <Badge type="success">BETA</Badge>
      </div>
      <div className="hr-ai-tabs">
        {assistantStates.map(state => (
          <button
            className={state === assistant ? 'active' : ''}
            onClick={() => setAssistant(state)}
            key={state}
          >
            {state}
          </button>
        ))}
      </div>
      <div className="hr-ai-body">
        <strong>{titles[assistant]}</strong>
        <p>{content[assistant]}</p>
        {assistant === 'Draft' && <textarea defaultValue={content.Draft} />}
      </div>
      <div className="hr-ai-prompt">
        <span>✧</span>
        <input placeholder="Ask about this candidate..." />
        <button>↑</button>
      </div>
      <small className="hr-ai-foot">AI suggestions can be inaccurate. Review before use.</small>
    </section>
  )
}

export function Upload({ label, detail, file, setFile }) {
  return (
    <label className="hr-upload">
      <span className="hr-upload-icon">⇧</span>
      <span>
        <strong>{label}</strong>
        <small>{file || detail}</small>
      </span>
      <span className="hr-button secondary">{file ? 'Change file' : 'Choose file'}</span>
      <input
        type="file"
        accept=".pdf,.png,.jpg,.jpeg"
        onChange={event => setFile(event.target.files?.[0]?.name || '')}
      />
    </label>
  )
}
