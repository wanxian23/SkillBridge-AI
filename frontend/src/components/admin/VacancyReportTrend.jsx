import { useState } from 'react'
import Card from './Card'
import Button from './Button'
import useApiLoad from '../../hooks/useApiLoad'
import { getVacancyReportTrend } from '../../services/adminVacancies'
import './MonthlyActivityChart.css'

const shortMonth = new Intl.DateTimeFormat('en-MY', { month: 'short', timeZone: 'UTC' })
const fullMonth = new Intl.DateTimeFormat('en-MY', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const number = new Intl.NumberFormat('en-MY')

function TrendPlot({ months }) {
  const step = Math.max(1, Math.ceil(Math.max(...months.map(month => month.count)) / 4))
  const ticks = [step * 4, step * 3, step * 2, step, 0]
  const points = months.map((month, index) => ({
    ...month,
    date: new Date(`${month.month}-01T00:00:00Z`),
    x: (index + 0.5) / months.length * 100,
    y: (1 - month.count / ticks[0]) * 100,
  }))
  const lineTop = points.map(({ x, y }) => `${x}% calc(${y}% - 1px)`)
  const lineBottom = points.slice().reverse().map(({ x, y }) => `${x}% calc(${y}% + 1px)`)

  return (
    <figure className="adm-report-trend" aria-label="Monthly vacancy report counts"
      style={{ '--report-months': months.length }}>
      <div className="adm-report-trend-plot" aria-hidden="true">
        {ticks.map((tick, index) => (
          <div className="adm-report-trend-guide" key={tick} style={{ top: `${index * 25}%` }}>
            <span>{number.format(tick)}</span>
          </div>
        ))}
        <div className="adm-report-trend-line" style={{ clipPath: `polygon(${[...lineTop, ...lineBottom].join(', ')})` }} />
        {points.map(({ month, x, y }) => (
          <span className="adm-report-trend-point" key={month} style={{ left: `${x}%`, top: `${y}%` }} />
        ))}
      </div>
      <ol className="adm-report-trend-labels">
        {points.map(({ month, date, count }) => (
          <li key={month}>
            <time dateTime={month} title={fullMonth.format(date)} aria-label={fullMonth.format(date)}>
              {shortMonth.format(date)}
            </time>
            <strong aria-label={`${number.format(count)} reports`}>{number.format(count)}</strong>
          </li>
        ))}
      </ol>
    </figure>
  )
}

export default function VacancyReportTrend() {
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(getVacancyReportTrend, undefined, attempt)

  return (
    <Card title="Vacancy reports over time" className="adm-report-trend-card">
      <p>Reports submitted each month. The current month is counted to date.</p>
      {result.status === 'loading' && <p role="status">Loading monthly reports…</p>}
      {result.status === 'error' && (
        <div className="adm-report-trend-error">
          <p role="alert">Could not load monthly vacancy reports.</p>
          <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Try again</Button>
        </div>
      )}
      {result.status === 'ready' && (result.data.length
        ? <TrendPlot months={result.data} />
        : <p>No monthly report data is available.</p>)}
    </Card>
  )
}
