// Mock data for the administrator UI.
// Replace these with API calls (services/api.js) once the backend endpoints exist.

export const ACCOUNT_ROLES = ['Job Seeker', 'Recruiter', 'Administrator']
export const ACCOUNT_STATUSES = ['Active', 'Under review', 'Suspended']

export const APPROVAL_NOTE =
  'Company identity and representative authority checked (prototype demonstration).'

export const initialUsers = [
  {
    id: 'u-aina',
    name: 'Aina Rahman',
    email: 'aina@example.com',
    role: 'Job Seeker',
    status: 'Active',
  },
  {
    id: 'u-maya',
    name: 'Maya Lim',
    email: 'maya@example.com',
    role: 'Recruiter',
    status: 'Active',
  },
  {
    id: 'u-sample',
    name: 'Sample account',
    email: 'sample@example.com',
    role: 'Job Seeker',
    status: 'Under review',
    reviewReason: 'Account activity was flagged for administrative review.',
  },
]

export const initialCompanies = [
  {
    id: 'EV-001',
    name: 'Straits Digital Sdn. Bhd.',
    recruiter: 'Maya Lim',
    recruiterTitle: 'Talent Acquisition Executive',
    email: 'maya@example.com',
    phone: '+60 12 345 6789',
    registration: '202601012345',
    address: 'Melaka, Malaysia',
    submitted: '6 Nov 2026',
    status: 'Awaiting review',
    reason: '',
    evidence: ['ssm-company-profile-demo.pdf', 'hr-authorisation-demo.pdf'],
    history: [],
  },
]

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
