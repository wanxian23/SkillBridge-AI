import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import '../../styles/auth.css'

export default function AuthMessage({ label, title, message, detail, action, secondary, onDismiss }) {
  const dialog = useRef(null)
  const titleId = useId()
  const messageId = useId()
  const detailId = useId()

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  function finish(callback) {
    dialog.current.close()
    callback()
  }

  return createPortal(
    <dialog ref={dialog} className="auth-message" aria-labelledby={titleId}
      aria-describedby={`${messageId} ${detailId}`}
      onCancel={event => {
        event.preventDefault()
        if (onDismiss) finish(onDismiss)
      }}>
      <p className="auth-message-label">{label}</p>
      <h2 id={titleId}>{title}</h2>
      <p id={messageId}>{message}</p>
      <p id={detailId} className="auth-message-detail">{detail}</p>
      <div className="auth-message-actions">
        {secondary && <button type="button" onClick={() => finish(secondary.run)}>{secondary.label}</button>}
        <button type="button" autoFocus className="auth-message-primary" onClick={() => finish(action.run)}>{action.label}</button>
      </div>
    </dialog>,
    document.body,
  )
}
