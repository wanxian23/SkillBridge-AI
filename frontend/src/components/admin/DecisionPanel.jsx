import Button from './Button'

export default function DecisionPanel({
  title,
  description,
  confirmLabel,
  onConfirm,
  confirmDisabled = false,
  confirmVariant = 'primary',
  confirmIcon,
  cancelLabel = 'Cancel review',
  cancelTo,
  cancelVariant = 'tint',
  altLabel,
  onAlt,
  altDisabled = false,
  altVariant = 'outline',
  altIcon,
}) {
  return (
    <aside className="adm-card adm-decision" aria-label={title}>
      <h2>{title}</h2>
      <p>{description}</p>
      {confirmLabel && (
        <Button fullWidth variant={confirmVariant} icon={confirmIcon} iconPosition="start" onClick={onConfirm} disabled={confirmDisabled}>
          {confirmLabel}
        </Button>
      )}
      {altLabel && (
        <Button fullWidth variant={altVariant} icon={altIcon} iconPosition="start" onClick={onAlt} disabled={altDisabled}>
          {altLabel}
        </Button>
      )}
      {cancelTo && (
        <Button fullWidth variant={cancelVariant} to={cancelTo}>{cancelLabel}</Button>
      )}
    </aside>
  )
}
