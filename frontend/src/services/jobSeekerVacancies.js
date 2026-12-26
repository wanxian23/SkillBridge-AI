import api from './api'

const path = '/job-seekers/vacancies'

export async function listJobSeekerVacancies(signal) {
  const { data } = await api.get(path, { withCredentials: true, signal })
  return data
}

export async function getJobSeekerVacancy(id, signal) {
  const { data } = await api.get(`${path}/${encodeURIComponent(id)}`, { withCredentials: true, signal })
  return data
}

export function saveSkillGapAnalysis(id, signal) {
  return postVacancyAction(id, 'skill-gap-analysis', signal)
}

export async function listSkillGapAnalyses(_key, signal) {
  const { data } = await api.get(`${path}/skill-gap-analyses`, { withCredentials: true, signal })
  return data
}

export async function getSkillGapAnalysis(id, signal) {
  const { data } = await api.get(`${path}/skill-gap-analyses/${encodeURIComponent(id)}`, {
    withCredentials: true, signal,
  })
  return data
}

export function generateVacancyAdvice(id, signal) {
  return postVacancyAction(id, 'ai-advice', signal)
}

export function reportVacancy(id, reason) {
  return postVacancyAction(id, 'reports', undefined, { reason })
}

async function postVacancyAction(id, action, signal, body = null) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true, signal })
  const { data } = await api.post(`${path}/${encodeURIComponent(id)}/${action}`, body, {
    withCredentials: true,
    signal,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}
