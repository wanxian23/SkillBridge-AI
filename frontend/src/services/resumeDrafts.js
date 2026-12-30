import api from './api'

const resumesPath = '/job-seekers/resumes'

export function reviewResumeDraft(facts) {
  return write('post', '/job-seekers/resume-drafts/polish', facts)
}

export async function listResumes(_key, signal) {
  const { data } = await api.get(resumesPath, { withCredentials: true, signal })
  return data
}

export async function getResume(id, signal) {
  const { data } = await api.get(`${resumesPath}/${encodeURIComponent(id)}`, { withCredentials: true, signal })
  return data
}

export function saveResume(id, content) {
  return id ? write('put', `${resumesPath}/${encodeURIComponent(id)}`, content) : write('post', resumesPath, content)
}

export function deleteResume(id) {
  return write('delete', `${resumesPath}/${encodeURIComponent(id)}`)
}

async function write(method, url, body) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const { data } = await api.request({
    method, url, data: body,
    withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}
