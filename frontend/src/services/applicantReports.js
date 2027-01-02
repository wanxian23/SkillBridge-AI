import api from './api'

const path = '/recruiters/applicant-reports'
const batchSize = 50
const attachmentLimit = 100
const attachmentReportSizeLimit = 5 * 1024 * 1024

export const applicantReportFields = [
  { key: 'email', label: 'Email', group: 'Personal details' },
  { key: 'phone', label: 'Phone', group: 'Personal details' },
  { key: 'vacancy', label: 'Vacancy', group: 'Application and outcome' },
  { key: 'status', label: 'Current status', group: 'Application and outcome' },
  { key: 'appliedAt', label: 'Date applied', group: 'Application and outcome' },
  { key: 'updatedAt', label: 'Last updated', group: 'Application and outcome' },
  { key: 'expectedSalary', label: 'Expected salary', group: 'Application and outcome' },
  { key: 'decisionMessage', label: 'Decision message', group: 'Application and outcome' },
  { key: 'history', label: 'Recorded application timeline', group: 'Application and outcome' },
  { key: 'education', label: 'Education', group: 'Submitted resume details' },
  { key: 'experience', label: 'Work experience', group: 'Submitted resume details' },
  { key: 'skills', label: 'Skills', group: 'Submitted resume details' },
  { key: 'matchScore', label: 'Overall match', group: 'Matching' },
  { key: 'matchBreakdown', label: 'Match breakdown', group: 'Matching' },
]

export const defaultApplicantReportFields = ['vacancy', 'status', 'appliedAt', 'updatedAt', 'decisionMessage']

async function appendSubmittedResumes(blob, applicationIds) {
  if (blob.size > attachmentReportSizeLimit) {
    const message = 'The report PDF is larger than 5 MB. Select fewer applicants or omit resume attachments.'
    throw Object.assign(new Error(message), { userMessage: message })
  }
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const form = new FormData()
  form.append('report', blob, 'applicant-report.pdf')
  applicationIds.forEach(id => form.append('applicationIds', id))
  try {
    const { data } = await api.post(`${path}/append-resumes`, form, {
      withCredentials: true,
      headers: { [csrf.headerName]: csrf.token, 'Content-Type': undefined },
      responseType: 'blob',
    })
    return data
  } catch (error) {
    const body = error.response?.data
    if (body instanceof Blob) {
      const failure = await body.text().then(JSON.parse).catch(() => null)
      if (typeof failure?.message === 'string') error.userMessage = failure.message
    }
    throw error
  }
}

export async function generateApplicantReport({ applicationIds, fields, layout, title, note, includeResumes }) {
  const ids = [...new Set(applicationIds)]
  const sections = applicantReportFields.filter(field => fields.includes(field.key))
  if (!ids.length) throw Object.assign(new Error('Select at least one application.'), {
    userMessage: 'Select at least one application.',
  })
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const config = { withCredentials: true, headers: { [csrf.headerName]: csrf.token } }
  const applications = []
  for (let start = 0; start < ids.length; start += batchSize) {
    const { data } = await api.post(`${path}/data`, {
      applicationIds: ids.slice(start, start + batchSize),
      fields: sections.map(field => field.key),
    }, config)
    applications.push(...data.applications)
  }

  const attachments = includeResumes ? applications.filter(item => item.hasResumePdf) : []
  if (attachments.length > attachmentLimit) {
    const message = `Include up to ${attachmentLimit} submitted resumes in one PDF. Select fewer applications or turn off resume attachments.`
    throw Object.assign(new Error(message), { userMessage: message })
  }
  const { createApplicantReportPdf } = await import('../utils/exportApplicantReportPdf')
  const reportTitle = title.trim() || 'Applicant Report'
  const pdf = await createApplicantReportPdf({
    applications, fields: sections, layout, title: reportTitle, note: note.trim(), includeResumes,
  })
  const blob = attachments.length
    ? await appendSubmittedResumes(pdf, attachments.map(item => item.id))
    : pdf
  const fileBase = reportTitle.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '')
  return { blob, filename: `${fileBase || 'Applicant-Report'}.pdf` }
}
