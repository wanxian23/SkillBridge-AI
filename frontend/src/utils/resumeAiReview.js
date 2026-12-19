const fields = [
  ['objective', 'OBJECTIVE', 'Career objective'],
  ['extraWork', 'EXPERIENCE', 'Additional work experience'],
  ['skillEvidence', 'SKILL', 'Skill evidence'],
  ['projectDescription', 'PROJECT', 'Project details'],
  ['certifications', 'CERTIFICATIONS', 'Certifications'],
  ['languages', 'LANGUAGES', 'Languages and proficiency'],
  ['activities', 'ACTIVITIES', 'Co-curricular activities'],
]

const entryFields = [
  ['education', 'additionalDetails', 'EDUCATION', 'Education honours and achievements', 'qualification'],
  ['experience', 'responsibilities', 'EXPERIENCE', 'Work responsibilities and achievements', 'jobTitle'],
  ['skillEntries', 'description', 'SKILL', 'How you applied this skill', 'name'],
]

export function collectResumeAiFields(resume) {
  const items = fields.map(([name, section, label]) => ({ name, section, label, source: resume[name] ?? '' }))
  for (const [list, name, section, label, title] of entryFields) {
    items.push(...resume[list].map((entry, index) => ({
      list, entry, name, section, source: entry[name] ?? '',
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

export function formatRefereeSuggestion(value = '') {
  const suggestion = value.split(/\r?\n/).map(line => line.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return suggestion && suggestion !== value
    ? { id: 'referees', name: 'referees', label: 'Referee formatting', source: value, suggestion } : null
}

export function isCurrentSuggestion(resume, review) {
  return review.list ? resume[review.list].includes(review.entry) : (resume[review.name] ?? '') === review.source
}

export function applyResumeSuggestion(resume, review) {
  if (!isCurrentSuggestion(resume, review)) return resume
  const updated = review.list
    ? { [review.list]: resume[review.list].map(entry => entry === review.entry
      ? { ...entry, [review.name]: review.suggestion } : entry) }
    : { [review.name]: review.suggestion }
  return { ...resume, ...updated, ...(review.section ? { generatedByAi: true } : {}) }
}
