import api from './api'

export async function generateResumeDraft(facts) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const { data } = await api.post('/job-seekers/resume-drafts/generate', facts, {
    withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}
