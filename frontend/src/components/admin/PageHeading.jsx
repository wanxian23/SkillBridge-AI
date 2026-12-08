import { useAdminProfile } from '../../hooks/useAdminProfile'

// Context strip + page title. Company verification pages use
// context="ADMINISTRATOR · Employer verification" and hide the user name, as in the design.
export default function PageHeading({
  title,
  subtitle,
  action,
  context = 'ADMINISTRATOR',
  showUser = true,
}) {
  const { profile } = useAdminProfile()

  return (
    <>
      <div className="adm-context">
        <span className={showUser ? 'adm-context-label' : 'adm-context-label adm-context-label--wide'}>
          {context}
        </span>
        {showUser && (
          <span className="adm-context-user">
            {profile ? `${profile.fullName} · ADMINISTRATOR` : 'ADMINISTRATOR'}
          </span>
        )}
      </div>
      <header className={action ? 'adm-heading adm-heading--with-action' : 'adm-heading'}>
        <div className="adm-heading-copy">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
    </>
  )
}
