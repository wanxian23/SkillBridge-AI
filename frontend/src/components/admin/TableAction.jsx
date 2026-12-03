import { Link } from 'react-router-dom'
import pencil from '../../assets/icons/pencil-square.svg'
import trash from '../../assets/icons/trash.svg'

export default function TableAction({ label, to, onClick, disabled, destructive = false }) {
  const className = `adm-btn adm-btn--${destructive ? 'danger' : 'tint'} adm-table-action-button`
  const icon = (
    <span
      aria-hidden="true"
      className="adm-icon"
      style={{ '--icon-url': `url("${destructive ? trash : pencil}")` }}
    />
  )

  return (
    <span className="adm-table-action">
      {to ? (
        <Link to={to} className={className} aria-label={label}>{icon}</Link>
      ) : (
        <button type="button" className={className} aria-label={label} onClick={onClick} disabled={disabled}>
          {icon}
        </button>
      )}
      <span className="adm-table-action-hint" aria-hidden="true">{label}</span>
    </span>
  )
}
