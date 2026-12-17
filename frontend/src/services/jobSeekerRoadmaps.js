import api from './api'

const path = '/job-seekers/roadmaps'

export async function loadRoadmaps(_key, signal) {
  const { data } = await api.get(path, { withCredentials: true, signal })
  return data
}

export function refreshRoadmap(id, signal) {
  return write('post', `${path}/${encodeURIComponent(id)}/refresh`, null, signal)
}

export function generateRoadmap(vacancyId, signal) {
  return write('post', `${path}/vacancies/${encodeURIComponent(vacancyId)}`, null, signal)
}

export function updateRoadmapActivity(id, activityId, status) {
  return write('put', `${path}/${encodeURIComponent(id)}/activities/${encodeURIComponent(activityId)}`, { status })
}

async function write(method, url, body, signal) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true, signal })
  const { data } = await api.request({
    method, url, data: body, withCredentials: true, signal,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}
