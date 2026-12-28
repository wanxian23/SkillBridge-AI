import { resumeEntries } from './resumeEntries.js'

export function buildResumeDocument(resume) {
  const sections = []
  const { education, experience, skillEntries, projects } = resumeEntries(resume)

  function add(title, blocks) {
    const filled = blocks.filter(block => [block.text, block.title, block.date, block.subtitle].some(value => value?.trim()))
    if (filled.length) sections.push({ title, blocks: filled })
  }

  add('Career objective', [{ text: resume.objective }])
  add('Personal details', [
    { label: 'Location', text: resume.location },
    { label: 'LinkedIn', text: resume.linkedInUrl },
    { label: 'Portfolio', text: resume.portfolioUrl },
    { label: 'Notice period', text: resume.noticePeriodDays?.trim() ? `${resume.noticePeriodDays} days` : '' },
  ])
  add('Education', education.map(entry => ({
    title: joined([entry.qualification, entry.result], ' – '),
    date: joined([entry.startDate, entry.endDate], ' – '),
    subtitle: joined([entry.institution, entry.location]),
    text: joined([joined([entry.qualificationLevel, entry.fieldOfStudy]), entry.additionalDetails], '\n'),
  })))
  const internships = experience.filter(entry => /intern|latihan industri/i.test(entry.employmentType ?? ''))
  const work = experience.filter(entry => !internships.includes(entry))
  add('Work experience', [...work.map(workBlock), { text: resume.extraWork }])
  add('Internship (Latihan Industri)', internships.map(workBlock))
  add('Projects', projects.map(project => ({ title: project.name, text: project.details })))
  add('Co-curricular activities', [{ text: resume.activities }])
  add('Skills', [
    ...skillEntries.map(item => ({ title: joined([item.name, item.proficiency], ' – '), text: item.description })),
    { text: resume.skills }, { text: resume.skillEvidence },
  ])
  add('Certifications', [{ text: resume.certifications }])
  add('Languages', [{ text: resume.languages }])
  add('Referees', [{ text: resume.referees }])

  return {
    name: resume.name,
    filename: (resume.title?.trim().replace(/[<>:"/\\|?*\p{Cc}]/gu, '-').replace(/[. ]+$/, '') || 'Resume').slice(0, 120),
    contact: [resume.location, resume.phone, resume.email].filter(value => value?.trim()).join(' · '),
    photo: resume.includePhoto ? resume.photo : '',
    sections,
  }
}

function joined(values, separator = ' · ') {
  return values.filter(value => value?.trim()).join(separator)
}

function workBlock(entry) {
  return {
    title: entry.jobTitle,
    date: joined([entry.startDate, entry.endDate], ' – ') || entry.dates,
    subtitle: joined([entry.company, entry.location, entry.employmentType]),
    text: entry.responsibilities,
  }
}
