import { useId, useState } from 'react'
import { useLocation } from 'react-router-dom'
import '../../styles/workspace-sidebar.css'

export default function WorkspaceSidebar({ className, brand, children }) {
  const { key } = useLocation()
  const menuId = useId()
  const [expandedAt, setExpandedAt] = useState(null)
  const expanded = expandedAt === key

  return (
    <aside className={`${className} workspace-sidebar`} data-expanded={expanded}
      onKeyDown={event => {
        if (event.key === 'Escape' && expanded && !event.defaultPrevented) {
          const toggle = event.currentTarget.querySelector('.workspace-sidebar__toggle')
          if (toggle?.getClientRects().length) {
            setExpandedAt(null)
            toggle.focus()
          }
        }
      }}>
      <div className="workspace-sidebar__top">
        {brand}
        <button className="workspace-sidebar__toggle" type="button"
          aria-label={expanded ? 'Collapse navigation' : 'Expand navigation'}
          aria-controls={menuId} aria-expanded={expanded}
          onClick={() => setExpandedAt(expanded ? null : key)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round">
            <path d={expanded ? 'm6 6 12 12M18 6 6 18' : 'M4 6h16M4 12h16M4 18h16'} />
          </svg>
        </button>
      </div>
      <div id={menuId} className="workspace-sidebar__menu">{children}</div>
    </aside>
  )
}
