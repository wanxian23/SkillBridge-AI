import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import '../../styles/auth.css'

export default function AuthMessage({ label, title, message, detail, action, secondary, onDismiss, tone, className, children }) {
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
    <dialog ref={dialog} className={['auth-message', className].filter(Boolean).join(' ')} aria-labelledby={titleId}
      aria-describedby={detail ? `${messageId} ${detailId}` : messageId}
      onCancel={event => {
        event.preventDefault()
        if (onDismiss) finish(onDismiss)
      }}>
      <p className={`auth-message-label${tone === 'error' || tone === 'warning' ? ' is-danger' : ''}`}>{label}</p>
      <h2 id={titleId}>{title}</h2>
      <p id={messageId}>{message}</p>
      {detail && <p id={detailId} className="auth-message-detail">{detail}</p>}
      {children}
      <div className="auth-message-actions">
        {secondary && (
          <button type="button" autoFocus={action.danger} onClick={() => finish(secondary.run)}>
            {secondary.label}
          </button>
        )}
        <button
          type="button"
          autoFocus={!action.danger}
          className={`auth-message-primary${action.danger ? ' is-danger' : ''}`}
          disabled={action.disabled}
          onClick={() => action.keepOpen ? action.run() : finish(action.run)}
        >
          {action.label}
        </button>
      </div>
    </dialog>,
    document.body,
  )
}
