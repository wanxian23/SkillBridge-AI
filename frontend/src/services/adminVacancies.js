import api from './api'

const path = '/admin/vacancies'

export async function listModeratedVacancies(_key, signal) {
  const { data } = await api.get(path, { withCredentials: true, signal })
  return data
}

export async function getVacancyReportTrend(_key, signal) {
  const { data } = await api.get(`${path}/report-trend`, { withCredentials: true, signal })
  return data
}

export async function getModeratedVacancy(id, signal) {
  const { data } = await api.get(`${path}/${encodeURIComponent(id)}`, { withCredentials: true, signal })
  return data
}

export async function getVacancyReportPage(id, page, scope, signal) {
  const { data } = await api.get(`${path}/${encodeURIComponent(id)}/reports`, {
    params: { page, scope }, withCredentials: true, signal,
  })
  return data
}

async function changeVacancyStatus(id, action, body = null) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  await api.post(`${path}/${encodeURIComponent(id)}/${action}`, body, {
    withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
  })
}

export function deactivateReportedVacancy(id) {
  return changeVacancyStatus(id, 'deactivate')
}

export function restoreReportedVacancy(id, expectedStatus) {
  return changeVacancyStatus(id, 'restore', { expectedStatus })
}
