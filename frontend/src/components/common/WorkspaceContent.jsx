import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import '../../styles/workspace-content.css'

export default function WorkspaceContent({ children }) {
  const content = useRef(null)
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    if (content.current) content.current.scrollTop = 0
  }, [pathname])

  return (
    <div ref={content} className="workspace-content-scroll" role="region" aria-label="Workspace content" tabIndex={0}>
      {children}
    </div>
  )
}
