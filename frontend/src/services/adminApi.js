import api from './api'

// Admin API calls. Every request sends the login cookie; changing requests
// also fetch a fresh CSRF token first (same flow as services/auth.js).
const withCookies = { withCredentials: true }

async function csrfHeaders() {
  const { data } = await api.get('/users/csrf', withCookies)
  return { [data.headerName]: data.token }
}

async function read(path, signal) {
  const { data } = await api.get(path, { ...withCookies, signal })
  return data
}

async function write(method, path, body) {
  const headers = await csrfHeaders()
  const { data } = await api.request({ method, url: path, data: body, headers, ...withCookies })
  return data
}

// ---- Profile ----
export const getAdminProfile = (_arg, signal) => read('/admin/profile', signal)
export const updateAdminProfile = (body) => write('put', '/admin/profile', body)

// ---- Learning resources ----
export const listResources = (_arg, signal) => read('/admin/learning-resources', signal)
export const listResourceDemand = (_arg, signal) => read('/admin/learning-resources/demand', signal)
export const getResource = (id, signal) =>
  read(`/admin/learning-resources/${encodeURIComponent(id)}`, signal)
export const createResource = (body) => write('post', '/admin/learning-resources', body)
export const updateResource = (id, body) =>
  write('put', `/admin/learning-resources/${encodeURIComponent(id)}`, body)

// ---- Skills ----
export const deleteResource = (id) =>
  write('delete', `/admin/learning-resources/${encodeURIComponent(id)}`)

export const listSkills = (_arg, signal) => read('/admin/skills', signal)
export const createSkill = (body) => write('post', '/admin/skills', body)
export const updateSkill = (id, body) => write('put', `/admin/skills/${encodeURIComponent(id)}`, body)
export const deleteSkill = (id) => write('delete', `/admin/skills/${encodeURIComponent(id)}`)
export const listSkillCategories = (_arg, signal) => read('/admin/skills/categories', signal)

// Shared error helpers
export const errorStatus = (error) => error.response?.status
export const errorMessage = (error) =>
  error.response?.data?.message || 'Could not complete the request. Please try again.'

// ---- User accounts ----
export const listUsers = (_arg, signal) => read('/admin/users', signal)
export const getUser = (id, signal) => read(`/admin/users/${encodeURIComponent(id)}`, signal)
export const adminUserPhotoUrl = (id) => api.getUri({ url: `/admin/users/${encodeURIComponent(id)}/photo` })
// status: 'SUSPENDED' or 'ACTIVE' (restore)
export const updateUserStatus = (id, status) =>
  write('put', `/admin/users/${encodeURIComponent(id)}/status`, { status })

const companyVerifications = '/admin/company-verifications'
export const listCompanyVerifications = (_arg, signal) => read(companyVerifications, signal)
export const getCompanyVerificationActivity = (_arg, signal) => read(`${companyVerifications}/activity`, signal)
export const getCompanyVerificationReview = (id, signal) =>
  read(`${companyVerifications}/${encodeURIComponent(id)}`, signal)
export const saveCompanyVerificationDecision = (id, body) =>
  write('put', `${companyVerifications}/${encodeURIComponent(id)}/decision`, body)
export const companyEvidenceUrl = (id, kind) =>
  api.getUri({ url: `${companyVerifications}/${encodeURIComponent(id)}/evidence/${kind}` })

const profileChanges = '/admin/company-profile-changes'
export const listCompanyProfileChanges = (_arg, signal) => read(profileChanges, signal)
export const getCompanyProfileChange = (id, signal) => read(`${profileChanges}/${encodeURIComponent(id)}`, signal)
export const saveCompanyProfileChangeDecision = (id, body) =>
  write('put', `${profileChanges}/${encodeURIComponent(id)}/decision`, body)
export const companyProfileChangeEvidenceUrl = (id, kind) =>
  api.getUri({ url: `${profileChanges}/${encodeURIComponent(id)}/evidence/${kind}` })
