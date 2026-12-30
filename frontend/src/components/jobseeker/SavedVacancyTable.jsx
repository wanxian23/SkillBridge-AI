import { useId } from 'react'
import { Link } from 'react-router-dom'
import '../../styles/jobseeker/SavedVacancyTable.css'

export default function SavedVacancyTable({ title, columns, rows, total }) {
  const headingId = useId()
  return (
    <section className="js-saved-register" aria-labelledby={headingId} data-columns={columns.length}>
      <header>
        <h2 id={headingId}>{title}</h2>
        <p>{rows.length} of {total} shown</p>
      </header>
      <div role="table" aria-labelledby={headingId}>
        <div className="js-saved-register-head js-saved-register-row" role="row">
          {columns.map(label => <span key={label} role="columnheader">{label}</span>)}
        </div>
        {rows.map(({ id, cells, to }) => (
          <div className="js-saved-register-row" role="row" key={id}>
            {cells.map((cell, index) => (
              <div className="js-saved-register-cell" role="cell" key={columns[index]}>
                {to && index === 0 ? (
                  <Link className="js-saved-register-link" to={to}>
                    {cell}
                    <svg className="js-saved-register-arrow" aria-hidden="true" viewBox="0 0 24 24"
                      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </Link>
                ) : cell}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
