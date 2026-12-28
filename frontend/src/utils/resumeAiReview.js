const fields = [
  ['objective', 'OBJECTIVE', 'Career objective'],
  ['extraWork', 'EXPERIENCE', 'Additional work experience'],
  ['certifications', 'CERTIFICATIONS', 'Certifications'],
  ['languages', 'LANGUAGES', 'Languages and proficiency'],
  ['activities', 'ACTIVITIES', 'Co-curricular activities'],
]

const entryFields = [
  ['education', 'additionalDetails', 'EDUCATION', 'Education honours and achievements', 'qualification'],
  ['experience', 'responsibilities', 'EXPERIENCE', 'Work responsibilities and achievements', 'jobTitle'],
  ['projects', 'details', 'PROJECT', 'Project details', 'name'],
]

export function collectResumeAiFields(resume) {
  const items = fields.map(([name, section, label]) => ({ name, section, label, source: resume[name] ?? '' }))
  for (const [list, name, section, label, title] of entryFields) {
    items.push(...resume[list].map((entry, index) => ({
      list, entry, index, title, name, section, source: entry[name] ?? '',
      label: `${label} (${entry[title]?.trim() || index + 1})`,
    })))
  }
  const skills = [resume.skills, ...resume.skillEntries.map(item => item.name)].filter(value => value?.trim()).join(', ')
  const hasFacts = skills || items.some(item => item.source.trim())
  const isReviewable = item => item.source.trim() || (hasFacts && item.name === 'objective')
  return {
    skills,
    items: items.filter(isReviewable).map((item, index) => ({ ...item, id: String(index) })),
    missing: [
      ...items.filter(item => !isReviewable(item) && item.name !== 'extraWork').map(item => item.label),
      ...entryFields.filter(([list]) => !resume[list].length).map(([, , , label]) => label),
    ],
  }
}

// Keep each response small enough for Gemini to return every requested field.
export function batchResumeAiFields(items) {
  const batches = []
  let batch = []
  let characters = 0
  for (const item of items) {
    if (batch.length && (batch.length >= 8 || characters + item.source.length > 12000)) {
      batches.push(batch)
      batch = []
      characters = 0
    }
    batch.push(item)
    characters += item.source.length
  }
  if (batch.length) batches.push(batch)
  return batches
}

export function formatRefereeSuggestion(value = '') {
  const suggestion = value.split(/\r?\n/).map(line => line.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return suggestion && suggestion !== value
    ? { id: 'referees', name: 'referees', label: 'Referee formatting', source: value, suggestion } : null
}

export function isCurrentSuggestion(resume, review) {
  return review.list ? Boolean(currentReviewEntry(resume, review)) : (resume[review.name] ?? '') === review.source
}

function currentReviewEntry(resume, review) {
  const entries = resume[review.list] ?? []
  const original = entries.find(entry => entry === review.entry)
  const candidate = original ?? entries[review.index]
  if (!candidate || (candidate[review.name] ?? '') !== review.source) return null
  if (!original && (candidate[review.title] ?? '') !== (review.entry[review.title] ?? '')) return null
  return candidate
}

export function applyResumeSuggestion(resume, review) {
  if (!isCurrentSuggestion(resume, review)) return resume
  const target = review.list ? currentReviewEntry(resume, review) : null
  const updated = review.list
    ? { [review.list]: resume[review.list].map(entry => entry === target
      ? { ...entry, [review.name]: review.suggestion } : entry) }
    : { [review.name]: review.suggestion }
  return { ...resume, ...updated, ...(review.section ? { generatedByAi: true } : {}) }
}
