import '../styles/vacancyDeactivationNotice.css'

export default function VacancyDeactivationNotice({ children }) {
  return (
    <div className="vacancy-deactivation-notice" role="status">
      <strong>Vacancy deactivated</strong>
      <p>{children}</p>
    </div>
  )
}
