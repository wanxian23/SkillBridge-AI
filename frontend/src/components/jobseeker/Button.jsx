import { Link } from 'react-router-dom'
import arrowWhite from '../../assets/jobseeker/arrow-white.svg'
import arrowGreen from '../../assets/jobseeker/arrow-green.svg'

// Use `to` for navigation, or `onClick` for an action on the current page.
export default function Button({
  children,
  to,
  state,
  onClick,
  variant = 'primary',
  disabled = false,
  type = 'button',
  showArrow = true,
}) {
  const className = `js-button js-button--${variant}`
  const content = (
    <>
      <span>{children}</span>
      {showArrow && <img src={variant === 'primary' ? arrowWhite : arrowGreen} alt="" />}
    </>
  )
  if (to && !disabled)
    return (
      <Link className={className} to={to} state={state}>
        {content}
      </Link>
    )
  return (
    <button
      className={className}
      type={type}
      disabled={disabled}
      onClick={onClick}
    >
      {content}
    </button>
  )
}
