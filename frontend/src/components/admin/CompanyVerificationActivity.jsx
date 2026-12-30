import { useState } from 'react'
import Card from './Card'
import Button from './Button'
import useApiLoad from '../../hooks/useApiLoad'
import { getCompanyVerificationActivity } from '../../services/adminApi'
import './MonthlyActivityChart.css'

const shortMonth = new Intl.DateTimeFormat('en-MY', { month: 'short', timeZone: 'UTC' })
const fullMonth = new Intl.DateTimeFormat('en-MY', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const number = new Intl.NumberFormat('en-MY')
const series = [
  { key: 'submissions', label: 'Submissions received' },
  { key: 'decisions', label: 'Decisions made' },
]

function ActivityBars({ months }) {
  const largest = Math.max(...months.map(({ submissions, decisions }) => Math.max(submissions, decisions)))
  const step = Math.max(1, Math.ceil(largest / 4))
  const ticks = [4 * step, 3 * step, 2 * step, step, 0]

  return (
    <figure className="adm-report-trend" aria-label="Monthly company verification activity"
      style={{ '--report-months': months.length }}>
      <div className="adm-report-trend-plot" aria-hidden="true">
        {ticks.map((tick, index) => (
          <div className="adm-report-trend-guide" key={tick} style={{ top: `${index * 25}%` }}>
            <span>{number.format(tick)}</span>
          </div>
        ))}
        <div className="adm-verification-activity-bars">
          {months.map(month => (
            <div key={month.month}>
              {series.map(({ key }) => (
                <span key={key} data-verification-series={key} style={{ height: `${month[key] / ticks[0] * 100}%` }} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <ol className="adm-report-trend-labels">
        {months.map(month => {
          const date = new Date(`${month.month}-01T00:00:00Z`)
          return (
            <li key={month.month}>
              <time dateTime={month.month} title={fullMonth.format(date)} aria-label={fullMonth.format(date)}>
                {shortMonth.format(date)}
              </time>
              <span className="adm-verification-activity-counts">
                {series.map(({ key, label }) => (
                  <strong key={key} data-verification-series={key} title={label}>
                    <span className="adm-chart-sr-only">{label}: </span>{number.format(month[key])}
                  </strong>
                ))}
              </span>
            </li>
          )
        })}
      </ol>
    </figure>
  )
}

export default function CompanyVerificationActivity() {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(getCompanyVerificationActivity, undefined, attempt)

  return (
    <Card title="Company verification over time" className="adm-report-trend-card">
      <p>Last six months, including the current month to date.</p>
      {result.status === 'loading' && <p role="status">Loading company verification activity…</p>}
      {result.status === 'error' && (
        <div className="adm-report-trend-error">
          <p role="alert">Could not load company verification activity.</p>
          <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Try again</Button>
        </div>
      )}
      {result.status === 'ready' && (result.data.length ? (
        <>
          <ul className="adm-verification-activity-legend">
            {series.map(({ key, label }) => <li key={key} data-verification-series={key}>{label}</li>)}
          </ul>
          <ActivityBars months={result.data} />
          <p className="adm-verification-chart-note">Previous submission dates overwritten by resubmissions are missing from the historical totals.</p>
        </>
      ) : <p>No monthly verification activity is available.</p>)}
    </Card>
  )
}
