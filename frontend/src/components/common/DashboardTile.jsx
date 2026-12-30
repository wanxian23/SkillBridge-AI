import { Link } from 'react-router-dom'
import '../../styles/dashboard-overview.css'

export default function DashboardTile({ label, value, detail, to, icon, alert }) {
  return (
    <Link className="workspace-dashboard-tile" to={to}>
      <span className="workspace-dashboard-tile-icon" aria-hidden="true"
        style={{ '--tile-icon': `url("${icon}")` }} />
      <span className="workspace-dashboard-tile-content">
        <span>{label}</span>
        <strong className={alert ? 'workspace-dashboard-tile-alert' : undefined}>{value}</strong>
        <small>{detail}</small>
      </span>
      <span className="workspace-dashboard-tile-arrow" aria-hidden="true">→</span>
    </Link>
  )
}
