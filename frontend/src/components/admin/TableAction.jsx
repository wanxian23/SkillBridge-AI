import { Link } from 'react-router-dom'
import pencil from '../../assets/icons/pencil-square.svg'
import trash from '../../assets/icons/trash.svg'
import eye from '../../assets/icons/eye.svg'
import Icon from './Icon'

export default function TableAction({ label, to, onClick, disabled, destructive = false, icon, variant }) {
  const className = `adm-btn adm-btn--${variant ?? (destructive ? 'danger' : 'tint')} adm-table-action-button`
  const symbol = icon && icon !== 'view' ? <Icon name={icon} /> : (
    <span
      aria-hidden="true"
      className="adm-icon"
      style={{ '--icon-url': `url("${icon === 'view' ? eye : destructive ? trash : pencil}")` }}
    />
  )

  return (
    <span className="adm-table-action">
      {to && !disabled ? (
        <Link to={to} className={className} aria-label={label}>{symbol}</Link>
      ) : (
        <button type="button" className={className} aria-label={label} onClick={onClick} disabled={disabled}>
          {symbol}
        </button>
      )}
      <span className="adm-table-action-hint" aria-hidden="true">{label}</span>
    </span>
  )
}
