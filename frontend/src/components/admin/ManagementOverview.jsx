import { useId } from 'react'
import { Link } from 'react-router-dom'
import './ManagementOverview.css'

const number = new Intl.NumberFormat('en-MY')

export default function ManagementOverview({ title, subtitle, metrics, chartTitle, bars, emptyMessage }) {
  const id = useId()
  const largest = bars.reduce((max, bar) => Math.max(max, bar.value ?? 0), 0)
  const showBars = largest > 0 || bars.some(bar => bar.to)

  return (
    <section className="adm-management-overview" aria-labelledby={id}>
      <div className="adm-management-overview-heading">
        <h2 id={id}>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <div className="adm-management-overview-body">
        <dl className="adm-overview-metrics">
          {metrics.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{typeof value === 'number' ? number.format(value) : value}</dd>
            </div>
          ))}
        </dl>
        <figure className="adm-overview-chart" aria-labelledby={`${id}-chart`}>
          <figcaption id={`${id}-chart`}>{chartTitle}</figcaption>
          {!showBars ? <p>{emptyMessage}</p> : (
            <ul>
              {bars.map(({ key, label, value, tone, to, unavailableLabel }) => {
                const row = (
                  <>
                    <span>{label}</span>
                    <strong>{value == null ? unavailableLabel : number.format(value)}</strong>
                    {value != null && (
                      <div className="adm-overview-bar" aria-hidden="true">
                        <div data-tone={tone} style={{ width: `${largest ? value / largest * 100 : 0}%` }} />
                      </div>
                    )}
                  </>
                )
                return (
                  <li key={key ?? label}>
                    {to ? (
                      <Link className="adm-overview-chart-row adm-overview-chart-link" to={to}>{row}</Link>
                    ) : <div className="adm-overview-chart-row">{row}</div>}
                  </li>
                )
              })}
            </ul>
          )}
        </figure>
      </div>
    </section>
  )
}
