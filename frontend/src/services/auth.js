import api from './api'

const dashboards = {
  J: '/jobseeker/dashboard',
  R: '/hr/dashboard',
  A: '/admin/dashboard',
}

export function dashboardFor(role) {
  return Object.hasOwn(dashboards, role) ? dashboards[role] : null
}

export function authError(error) {
  return error.response?.data?.message || 'Could not complete the request. Please try again.'
}

export async function authPost(action, body = {}) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const { data } = await api.post(`/users/${action}`, body, {
    withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}

export async function getCurrentUser(signal) {
  const { data } = await api.get('/users/me', { withCredentials: true, signal })
  return data
}

export async function getEmailVerification(signal) {
  const { data } = await api.get('/users/email-verification', { withCredentials: true, signal })
  return data
}
