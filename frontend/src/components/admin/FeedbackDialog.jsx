import AuthMessage from '../auth/AuthMessage'

export default function FeedbackDialog({ tone, status, title, message, details, primary, secondary, onClose }) {
  return (
    <AuthMessage
      className="auth-message--admin"
      tone={tone}
      label={status}
      title={title}
      message={message}
      detail={details}
      action={{ ...primary, run: primary.onClick }}
      secondary={secondary && { label: secondary.label, run: secondary.onClick }}
      onDismiss={onClose}
    />
  )
}
