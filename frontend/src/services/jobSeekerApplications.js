import api from './api'

const path = '/job-seekers/applications'

export async function listApplications(_key, signal) {
  const { data } = await api.get(path, { withCredentials: true, signal })
  return data
}

export async function getApplication(id, signal) {
  const { data } = await api.get(`${path}/${encodeURIComponent(id)}`, { withCredentials: true, signal })
  return data
}

export async function withdrawApplication(id) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const { data } = await api.post(`${path}/${encodeURIComponent(id)}/withdraw`, null, {
    withCredentials: true, headers: { [csrf.headerName]: csrf.token },
  })
  return data
}

export async function getApplicationResume(id, signal) {
  const { data } = await api.get(`${path}/resumes/${encodeURIComponent(id)}`, { withCredentials: true, signal })
  return data
}

export async function getSubmittedResume(id, signal) {
  const { data } = await api.get(`${path}/${encodeURIComponent(id)}/submitted-resume`, { withCredentials: true, signal })
  return data
}

export async function submitApplication(submission) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const { data } = await api.post(path, submission, {
    withCredentials: true, headers: { [csrf.headerName]: csrf.token },
  })
  return data
}
