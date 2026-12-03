// Codes match the USER table (Role: J/R/A, Account_Status); labels are for display.
export const ROLE_LABELS = { J: 'Job Seeker', R: 'Recruiter', A: 'Administrator' }
export const STATUS_LABELS = {
  ACTIVE: 'Active',
  UNDER_REVIEW: 'Under review',
  SUSPENDED: 'Suspended',
  BANNED: 'Banned',
}

export const roleLabel = (code) => ROLE_LABELS[code] ?? code
export const userStatusLabel = (code) => STATUS_LABELS[code] ?? code
