import api from './api'

const withCookies = { withCredentials: true }

export const recruiterVacancyStatuses = {
  PUBLISHED: 'Published',
  CLOSED: 'Closed',
  DRAFT: 'Draft',
  UNDER_REVIEW: 'Under review',
  INACTIVE: 'Inactive',
}

export async function listVacancySkills(_arg, signal) {
  const { data } = await api.get('/recruiters/vacancies/skills', { ...withCookies, signal })
  return data
}

async function csrfHeaders() {
  const { data } = await api.get('/users/csrf', withCookies)
  return { [data.headerName]: data.token }
}

export async function getRecruiterVacancies(signal) {
  const { data } = await api.get('/recruiters/vacancies', {
    ...withCookies,
    signal,
  })
  return data
}

export async function getRecruiterVacancy(id, signal) {
  const { data } = await api.get(`/recruiters/vacancies/${id}`, {
    ...withCookies,
    signal,
  })
  return data
}

export async function saveRecruiterVacancy(vacancy, id) {
  const headers = await csrfHeaders()
  const options = { ...withCookies, headers }
  const { data } = id
    ? await api.put(`/recruiters/vacancies/${id}`, vacancy, options)
    : await api.post('/recruiters/vacancies', vacancy, options)
  return data
}

const kualaLumpurDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'short' })

export function recruiterVacancyStatus(vacancy) {
  return vacancy.status === 'PUBLISHED' && vacancy.closingDate && vacancy.closingDate < kualaLumpurDate.format(new Date())
    ? 'CLOSED'
    : vacancy.status
}

export async function deleteRecruiterVacancy(id) {
  const headers = await csrfHeaders()
  await api.delete(`/recruiters/vacancies/${id}`, {
    ...withCookies,
    headers,
  })
}

export function vacancyApiError(error) {
  return error.response?.data?.message || 'Could not save the vacancy. Please try again.'
}
