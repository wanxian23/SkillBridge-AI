import api from './api'

const path = '/admin/vacancies'

export async function listModeratedVacancies(_key, signal) {
  const { data } = await api.get(path, { withCredentials: true, signal })
  return data
}

export async function getModeratedVacancy(id, signal) {
  const { data } = await api.get(`${path}/${encodeURIComponent(id)}`, { withCredentials: true, signal })
  return data
}

export async function deactivateReportedVacancy(id) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  await api.post(`${path}/${encodeURIComponent(id)}/deactivate`, null, {
    withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
  })
}
