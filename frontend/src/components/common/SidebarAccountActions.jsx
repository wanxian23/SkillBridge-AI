import SignOutButton from '../auth/SignOutButton'
import '../../styles/sidebar-account-card.css'

export default function SidebarAccountActions({ messageClassName, allowGoogleLink }) {
  return (
    <div className="sidebar-account-actions">
      <SignOutButton className="sidebar-account-actions__button"
        messageClassName={messageClassName} allowGoogleLink={allowGoogleLink} />
    </div>
  )
}
