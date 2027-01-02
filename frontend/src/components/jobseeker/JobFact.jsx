import '../../styles/jobseeker/JobFact.css'

const jobIcons = {
  book: 'M3 5h5a4 4 0 0 1 4 4v11a4 4 0 0 0-4-4H3zm18 0h-5a4 4 0 0 0-4 4v11a4 4 0 0 1 4-4h5z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  company: 'M3 21h18M5 21V7l8-4v18m0-12h6v12M8 10h2m-2 4h2m-2 4h2m6-5h1m-1 4h1',
  document: 'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
  eye: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  location: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  salary: 'M3 6h18v12H3zM7 9H6v1m11 5h1v-1m-3-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  employment: 'M3 7h18v13H3zM8 7V4h8v3m-13 6h18m-10 0v2h2v-2',
  calendar: 'M3 6h18v15H3zM8 3v6m8-6v6M3 11h18m-13 5h2m4 0h2',
  experience: 'M3 20h18M6 16v-4m6 4V8m6 8V4',
}

export default function JobFact({ icon, children }) {
  return (
    <span className="js-job-fact">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
        strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path d={jobIcons[icon]} />
      </svg>
      {children}
    </span>
  )
}
