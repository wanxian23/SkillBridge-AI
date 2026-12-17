import Button from './Button'
import Card from './Card'

export default function VacancyEmptyState({ title, children }) {
  return (
    <Card className="js-vacancy-empty">
      <div className="js-vacancy-empty__copy">
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
      <Button to="/jobseeker/jobs">Browse jobs</Button>
    </Card>
  )
}
