// Values match the database CHECK constraints on LEARNING_RESOURCE; labels are for display.
export const RESOURCE_TYPES = [
  { value: 'ARTICLE', label: 'Article' },
  { value: 'VIDEO', label: 'Video' },
  { value: 'COURSE', label: 'Course' },
  { value: 'DOCUMENTATION', label: 'Documentation' },
]
export const DIFFICULTY_LEVELS = [
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
]
export const RESOURCE_STATUSES = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
]

const labelOf = (options) => (value) => options.find((o) => o.value === value)?.label ?? value
export const typeLabel = labelOf(RESOURCE_TYPES)
export const levelLabel = labelOf(DIFFICULTY_LEVELS)
export const statusLabel = labelOf(RESOURCE_STATUSES)
