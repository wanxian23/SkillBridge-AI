import api from './api'

export async function getJobSeekerDashboard(_key, signal) {
  const { data } = await api.get('/job-seekers/dashboard', { withCredentials: true, signal })
  return data
}
