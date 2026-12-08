const labels = {
  PENDING: 'Awaiting review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CHANGES_REQUESTED: 'Changes requested',
}

export function companyVerificationLabel(status) {
  return labels[status] ?? status
}

export function companyVerificationDate(value) {
  return value ? new Date(value).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' }) : ''
}
