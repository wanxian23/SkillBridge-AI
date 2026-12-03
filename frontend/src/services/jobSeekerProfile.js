import api from './api'

const path = '/job-seekers/profile'
const withCookies = { withCredentials: true }

export async function getJobSeekerProfile(_arg, signal) {
  const { data } = await api.get(path, { ...withCookies, signal })
  return data
}

export async function updateJobSeekerProfile(profile) {
  const { data: csrf } = await api.get('/users/csrf', withCookies)
  const { data } = await api.put(path, profile, {
    ...withCookies,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}
