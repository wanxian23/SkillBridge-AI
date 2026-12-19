import api from './api'

const path = '/job-seekers/saved-jobs'

export async function listSavedJobs(_key, signal) {
  const { data } = await api.get(path, { withCredentials: true, signal })
  return data
}

export async function updateSavedJob(id, save) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const { data } = await api.request({
    method: save ? 'put' : 'delete', url: `${path}/${encodeURIComponent(id)}`, withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}
