import api from './api'

async function csrfHeaders() {
  const { data } = await api.get('/users/csrf', { withCredentials: true })
  return { [data.headerName]: data.token }
}

export async function getRecruiterProfile(signal) {
  const { data } = await api.get('/recruiters/profile', {
    withCredentials: true,
    signal,
  })
  return data
}

export async function updateRecruiterProfile(profile) {
  const headers = await csrfHeaders()
  const { data } = await api.put('/recruiters/profile', profile, {
    withCredentials: true,
    headers,
  })
  return data
}

export async function getLatestRecruiterProfileChangeRequest(signal) {
  const { data } = await api.get('/recruiters/profile-change-requests/latest', {
    withCredentials: true,
    signal,
  })
  return data
}

export async function submitRecruiterProfileChangeRequest(submission) {
  const headers = await csrfHeaders()
  const { data } = await api.post('/recruiters/profile-change-requests', submission, {
    withCredentials: true,
    headers,
  })
  return data
}

export function companyVerificationEvidenceUrl(kind) {
  return api.getUri({ url: `/recruiters/verification/evidence/${encodeURIComponent(kind)}` })
}

export async function getCompanyVerification(signal) {
  const { data } = await api.get('/recruiters/verification', {
    withCredentials: true,
    signal,
  })
  return data
}

export async function submitCompanyVerification(submission) {
  const headers = await csrfHeaders()
  const { data } = await api.put('/recruiters/verification', submission, {
    withCredentials: true,
    headers,
  })
  return data
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const value = String(reader.result || '')
      resolve(value.slice(value.indexOf(',') + 1))
    }
    reader.onerror = () => reject(new Error('Could not read the selected document.'))
    reader.readAsDataURL(file)
  })
}
