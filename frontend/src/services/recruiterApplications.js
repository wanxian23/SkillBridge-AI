import api from './api'

const path = '/recruiters/applications'

export const recruiterApplicationStatuses = {
  SUBMITTED: 'Submitted',
  IN_REVIEW: 'In review',
  SHORTLISTED: 'Shortlisted',
  ACCEPTED: 'Approved',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}

export function recruiterApplicantPhotoUrl(id) {
  return api.getUri({ url: `${path}/${encodeURIComponent(id)}/photo` })
}

export async function listRecruiterApplications(vacancyId, signal) {
  const { data } = await api.get(path, {
    params: vacancyId ? { vacancyId } : undefined,
    withCredentials: true,
    signal,
  })
  return data
}

export async function getRecruiterApplication(id, signal) {
  const { data } = await api.get(`${path}/${encodeURIComponent(id)}`, {
    withCredentials: true,
    signal,
  })
  return data
}

export async function updateRecruiterApplication(id, status, message) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  const { data } = await api.patch(`${path}/${encodeURIComponent(id)}/status`, { status, message }, {
    withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}

export async function askApplicantAssistant(id, question, previousQuestions, signal) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true, signal })
  const { data } = await api.post(`${path}/${encodeURIComponent(id)}/assistant`, { question, previousQuestions }, {
    withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
    signal,
  })
  return data
}
