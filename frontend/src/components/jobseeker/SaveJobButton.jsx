export default function SaveJobButton({ job, saved, disabled, onClick }) {
  const label = saved ? 'Remove from saved jobs' : 'Save job'
  return (
    <span className="js-job-icon-action">
      <button type="button" className="js-save-job" aria-pressed={saved} aria-label={`${label}: ${job.title}`}
        disabled={disabled} onClick={onClick}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" stroke="currentColor" strokeWidth="1.6"
          strokeLinejoin="round" fill={saved ? 'currentColor' : 'none'}>
          <path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4V4Z" />
        </svg>
      </button>
      <span className="js-job-icon-hint" aria-hidden="true">{label}</span>
    </span>
  )
}
