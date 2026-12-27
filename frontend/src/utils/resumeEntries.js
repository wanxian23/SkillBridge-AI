export function resumeEntries(resume) {
  const { qualification, institution, startYear, endYear, position, company, workLocation, dates, description } = resume
  return {
    education: resume.education ?? ([qualification, institution, startYear, endYear].some(Boolean)
      ? [{ qualification, institution, startDate: startYear, endDate: endYear }] : []),
    experience: resume.experience ?? ([position, company, workLocation, dates, description].some(Boolean)
      ? [{ jobTitle: position, company, location: workLocation, dates, responsibilities: description, employmentType: 'Internship' }] : []),
    skillEntries: resume.skillEntries ?? [],
    projects: resume.projects ?? ([resume.project, resume.projectDescription].some(Boolean)
      ? [{ name: resume.project ?? '', details: resume.projectDescription ?? '' }] : []),
  }
}

export function missingResumeDetails(resume) {
  const missing = []
  if (!resume.email?.trim()) missing.push('Add an email address.')
  if (!resume.phone?.trim()) missing.push('Add a phone number.')
  const { education, experience, projects } = resumeEntries(resume)
  const hasEvidence = projects.some(entry => entry.name?.trim() && entry.details?.trim()) || resume.extraWork?.trim()
    || education.some(entry => entry.qualification?.trim() && entry.institution?.trim())
    || experience.some(entry => entry.jobTitle?.trim() && entry.responsibilities?.trim())
  if (!hasEvidence) missing.push('Add a qualification and institution, a role and its responsibilities, or a project and its details.')
  return missing
}

export function profileResumeFields(profile, account) {
  const extra = profile.additionalProfile ?? {}
  return {
    name: profile.name, location: profile.location, email: account?.email,
    objective: profile.summary, skills: profile.skills, skillEvidence: profile.evidence,
    linkedInUrl: extra.linkedInUrl, portfolioUrl: extra.portfolioUrl,
    noticePeriodDays: extra.noticePeriodDays,
    education: (profile.education ?? []).map(({ id, current, endDate, ...item }) => ({
      ...item, profileRecordId: id, endDate: current ? 'Present' : endDate,
    })),
    experience: (profile.experience ?? []).map(({ id, current, endDate, ...item }) => ({
      ...item, profileRecordId: id, endDate: current ? 'Present' : endDate,
    })),
    skillEntries: (profile.selectedSkills ?? []).map(({ skillId, skillName, proficiencyLevel }) => ({
      profileRecordId: skillId,
      name: skillName,
      proficiency: proficiencyLevel ? proficiencyLevel[0] + proficiencyLevel.slice(1).toLowerCase() : '',
    })),
  }
}

const identityFields = {
  education: ['qualification', 'institution'],
  experience: ['jobTitle', 'company'],
  skillEntries: ['name'],
  projects: ['name'],
}

export function importedResumeFields(data) {
  const strings = ['name', 'location', 'email', 'phone', 'objective', 'linkedInUrl', 'portfolioUrl',
    'certifications', 'languages', 'activities']
  const fields = Object.fromEntries(strings.map(key => [key, typeof data[key] === 'string' ? data[key] : '']))
  const entries = key => Array.isArray(data[key]) ? data[key].filter(item => item && typeof item === 'object') : []
  return {
    ...fields,
    education: entries('education'),
    experience: entries('experience'),
    skillEntries: entries('skills'),
    projects: entries('projects'),
  }
}

export function fillResumeFromProfile(resume, fields) {
  const filled = { ...resume }
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) {
      filled[key] = mergeEntries(resume[key] ?? [], value, identityFields[key])
    } else if (!filled[key]?.trim() && value?.trim()) {
      filled[key] = value
    }
  }
  return filled
}

function mergeEntries(existing, imported, keys) {
  const normalize = value => value?.trim().toLowerCase() ?? ''
  const matches = (stored, incoming) => {
    if (stored.profileRecordId) return stored.profileRecordId === incoming.profileRecordId
    const known = keys.filter(key => normalize(stored[key]))
    return known.length > 0 && known.every(key => normalize(stored[key]) === normalize(incoming[key]))
      && (!stored.startDate || !incoming.startDate || stored.startDate.slice(0, 4) === incoming.startDate.slice(0, 4))
  }

  const remaining = new Set(imported)
  const records = existing.filter(record => Object.values(record).some(value => value?.trim())).map(record => {
    const candidates = imported.filter(item => matches(record, item))
    if (candidates.length !== 1 || !remaining.has(candidates[0])) return record
    const match = candidates[0]
    if (!record.profileRecordId && existing.some(other => other !== record && other.profileRecordId
        && other.profileRecordId === match.profileRecordId)) return record
    remaining.delete(match)
    const merged = { ...record }
    for (const [key, value] of Object.entries(match)) {
      if (record.dates && (key === 'startDate' || key === 'endDate')) continue
      if (!merged[key]?.trim() && value?.trim()) merged[key] = value
    }
    return merged
  })
  return [...records, ...remaining]
}
