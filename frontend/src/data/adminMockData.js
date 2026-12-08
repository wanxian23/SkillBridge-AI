// Mock data for the administrator UI.
// Replace these with API calls (services/api.js) once the backend endpoints exist.

export const ACCOUNT_ROLES = ['Job Seeker', 'Recruiter', 'Administrator']

export const initialVacancies = [
  {
    id: 'v-junior-dev',
    title: 'Junior Software Developer',
    employer: 'Straits Digital',
    status: 'Published',
    reason: '',
  },
  {
    id: 'v-it-support',
    title: 'IT Support Trainee',
    employer: 'Sample employer',
    status: 'Flagged',
    reason: 'Upfront fee reported',
    summary: 'The listing asks applicants to pay an upfront fee.',
  },
]
