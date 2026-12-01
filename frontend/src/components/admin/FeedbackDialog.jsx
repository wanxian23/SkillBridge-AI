import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

// Modal message used for save results (success / validation error / save failed).
// tone: success | error. `primary` and `secondary` are { label, onClick }.
// The dialog is rendered in a portal, so it is wrapped in .admin-shell to keep the admin tokens.
export default function FeedbackDialog({
  tone = 'success',
  status,
  title,
  message,
  details,
  primary,
  secondary,
  onClose,
}) {
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return createPortal(
    <div className="admin-shell adm-dialog-host">
      <dialog
        ref={dialog}
        className="adm-dialog"
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault()
          onClose?.()
        }}
      >
        <p className={tone === 'error' ? 'adm-dialog-status is-danger' : 'adm-dialog-status'}>
          {status}
        </p>
        <h2 id={titleId}>{title}</h2>
        <p className="adm-dialog-message">{message}</p>
        {details && <p className="adm-dialog-details">{details}</p>}
        <div className="adm-dialog-actions">
          {secondary && (
            <button type="button" className="adm-dialog-secondary" onClick={secondary.onClick}>
              {secondary.label}
            </button>
          )}
          <button type="button" className="adm-dialog-primary" autoFocus onClick={primary.onClick}>
            {primary.label}
          </button>
        </div>
      </dialog>
    </div>,
    document.body,
  )
}
