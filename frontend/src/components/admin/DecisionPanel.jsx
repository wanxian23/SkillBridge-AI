import Button from './Button'

export default function DecisionPanel({
  title,
  description,
  confirmLabel,
  onConfirm,
  confirmDisabled = false,
  confirmVariant = 'primary',
  cancelLabel = 'Cancel review',
  cancelTo,
  cancelVariant = 'tint',
  altLabel,
  onAlt,
  altDisabled = false,
  altVariant = 'outline',
}) {
  return (
    <aside className="adm-card adm-decision" aria-label={title}>
      <h2>{title}</h2>
      <p>{description}</p>
      {confirmLabel && (
        <Button fullWidth variant={confirmVariant} onClick={onConfirm} disabled={confirmDisabled}>
          {confirmLabel}
        </Button>
      )}
      {altLabel && (
        <Button fullWidth variant={altVariant} onClick={onAlt} disabled={altDisabled}>
          {altLabel}
        </Button>
      )}
      <Button fullWidth variant={cancelVariant} to={cancelTo}>
        {cancelLabel}
      </Button>
    </aside>
  )
}
