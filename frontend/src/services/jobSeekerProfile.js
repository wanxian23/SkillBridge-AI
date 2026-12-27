import api from './api'
import { fileToBase64 } from './recruiter'
import { photoBlobToDataUrl } from '../utils/photoCrop'

const path = '/job-seekers/profile'
const withCookies = { withCredentials: true }

export async function getJobSeekerProfile(_arg, signal) {
  const { data } = await api.get(path, { ...withCookies, signal })
  return data
}

export async function listJobSeekerSkills(_arg, signal) {
  const { data } = await api.get(`${path}/skills`, { ...withCookies, signal })
  return data
}

export function jobSeekerPhotoUrl(savedPath) {
  return savedPath === '/api/job-seekers/profile/photo' ? api.getUri({ url: `${path}/photo` }) : ''
}

export async function getJobSeekerPhotoData(signal) {
  const { data } = await api.get(`${path}/photo`, { ...withCookies, responseType: 'blob', signal })
  return photoBlobToDataUrl(data)
}

export async function updateJobSeekerProfile(profile, photoFile) {
  const { data: csrf } = await api.get('/users/csrf', withCookies)
  const body = photoFile ? { ...profile, photoData: await fileToBase64(photoFile) } : profile
  const { data } = await api.put(path, body, {
    ...withCookies,
    headers: { [csrf.headerName]: csrf.token },
  })
  return data
}
