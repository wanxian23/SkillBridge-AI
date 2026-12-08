import Button from './Button'

export default function DecisionPanel({
  title,
  description,
  confirmLabel,
  onConfirm,
  confirmDisabled = false,
  cancelLabel = 'Cancel review',
  cancelTo,
  altLabel,
  onAlt,
  altDisabled = false,
}) {
  return (
    <aside className="adm-card adm-decision" aria-label={title}>
      <h2>{title}</h2>
      <p>{description}</p>
      {confirmLabel && (
        <Button fullWidth onClick={onConfirm} disabled={confirmDisabled}>
          {confirmLabel}
        </Button>
      )}
      {altLabel && (
        <Button fullWidth variant="outline" onClick={onAlt} disabled={altDisabled}>
          {altLabel}
        </Button>
      )}
      <Button fullWidth variant="tint" to={cancelTo}>
        {cancelLabel}
      </Button>
    </aside>
  )
}
