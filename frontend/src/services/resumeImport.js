import api from './api'

async function postImport(path, body, multipart = false) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const { data } = await api.post(path, body, {
    withCredentials: true,
    headers: { ...(multipart ? { 'Content-Type': undefined } : {}), [csrf.headerName]: csrf.token },
  })
  return data
}

export function readResumeFile(file) {
  const form = new FormData()
  form.append('file', file)
  return postImport('/job-seekers/resume-drafts/import', form, true)
}

export function previewProfileImport(data) {
  return postImport('/job-seekers/profile/resume-import/preview', data)
}

export function approveProfileImport(data, fields) {
  return postImport('/job-seekers/profile/resume-import/apply', { data, fields })
}
