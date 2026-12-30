export const jobCategories = [
  'Accounting and Finance',
  'Administration',
  'Customer Service',
  'Data and Analytics',
  'Design',
  'Education and Training',
  'Engineering',
  'Human Resources',
  'Information Technology',
  'Marketing',
  'Sales',
  'Software Development',
  'Software Testing',
]

export const employmentTypes = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Hybrid']

export const educationRequirements = {
  NONE: 'No minimum',
  SPM: 'Secondary school (SPM or equivalent)',
  STPM: 'Pre-university (STPM, Matriculation or Foundation)',
  CERTIFICATE: 'Certificate',
  DIPLOMA: 'Diploma',
  ADVANCED_DIPLOMA: 'Advanced diploma',
  DEGREE: 'Bachelor’s degree',
  POSTGRADUATE: 'Postgraduate certificate or diploma',
  MASTERS: 'Master’s degree',
  DOCTORATE: 'Doctorate',
  UNSPECIFIED: 'Not specified',
}

export const salaryRanges = [
  { label: 'Below RM 2,000', min: 0, max: 2000 },
  { label: 'RM 2,000 to under RM 3,000', min: 2000, max: 3000 },
  { label: 'RM 3,000 to under RM 4,000', min: 3000, max: 4000 },
  { label: 'RM 4,000 to under RM 6,000', min: 4000, max: 6000 },
  { label: 'RM 6,000 and above', min: 6000, max: Infinity },
]

export function filterValue(value) {
  return value?.trim().toLowerCase() || ''
}

export function filterOptions(defaults, available) {
  const options = new Map()
  for (const label of [...defaults, ...available]) {
    const value = filterValue(label)
    if (value && !options.has(value)) options.set(value, label.trim())
  }
  return options
}

export function qualificationFilterValue(value) {
  const key = value?.trim().toUpperCase()
  if (!key) return 'UNSPECIFIED'
  if (Object.hasOwn(educationRequirements, key)) return key
  const normalized = filterValue(value).replaceAll('’', "'")
  const aliases = {
    'foundation': 'STPM',
    'bachelor': 'DEGREE',
    'bachelors degree': 'DEGREE',
    'masters degree': 'MASTERS',
    'phd': 'DOCTORATE',
  }
  return Object.entries(educationRequirements)
    .find(([, label]) => filterValue(label).replaceAll('’', "'") === normalized)?.[0]
    ?? (Object.hasOwn(aliases, normalized) ? aliases[normalized] : normalized)
}

export function matchesSalaryRange(job, range) {
  if (!range) return true
  return job.salaryMin != null && job.salaryMax != null
    && Number(job.salaryMax) > 0
    && Number(job.salaryMax) >= range.min
    && Number(job.salaryMin) < range.max
}
