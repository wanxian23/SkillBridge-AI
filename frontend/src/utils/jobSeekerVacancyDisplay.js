const money = new Intl.NumberFormat('en-MY', {
  style: 'currency',
  currency: 'MYR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})

export const experienceLabels = {
  NONE: 'No experience required',
  PREFERRED: 'Experience preferred',
  REQUIRED: 'Experience required',
  UNSPECIFIED: 'Not specified',
}

export function vacancyMatchTone(score) {
  if (score == null) return 'unavailable'
  if (score === 100) return 'full'
  if (score > 50) return 'high'
  if (score < 50) return 'low'
  return 'mid'
}

export function vacancyModerationNotice(status) {
  if (status === 'UNDER_REVIEW') return 'This vacancy was reported and is under review. Your application is still available to view.'
  if (status === 'INACTIVE') return 'An administrator deactivated this vacancy. Your application is still available to view.'
  return null
}

export function vacancySalary({ salaryMin, salaryMax }) {
  if (salaryMin === 0 && salaryMax === 0) return 'Salary not disclosed'
  if (salaryMin === salaryMax) return `${money.format(salaryMin)} per month`
  return `${money.format(salaryMin)} – ${money.format(salaryMax)} per month`
}

export function vacancyClosingDate(date) {
  return new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'UTC' })
    .format(new Date(date))
}
