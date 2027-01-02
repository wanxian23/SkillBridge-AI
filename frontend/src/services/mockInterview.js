import api from './api'

const path = '/job-seekers/mock-interview'

export async function getMockInterviewQuestion(request, signal) {
  const { data } = await postWithCsrf(`${path}/question`, request, signal)
  return data
}

export async function getMockInterviewFeedback(request, signal) {
  const { data } = await postWithCsrf(`${path}/feedback`, request, signal)
  return data
}

export function mockInterviewError(error, language = 'en') {
  const status = error?.response?.status
  const ms = language === 'ms'
  if (status === 401) return ms
    ? 'Sesi anda telah tamat. Log masuk semula dan buka Mock Interview.'
    : 'Your session expired. Sign in again, then reopen Mock Interview.'
  if (status === 403 || status === 404) {
    return ms
      ? 'Backend yang sedang berjalan belum mempunyai fungsi Mock Interview. Bina semula dan mulakan semula backend, kemudian cuba lagi.'
      : 'The running backend does not have the Mock Interview endpoint yet. Rebuild and restart the backend, then try again.'
  }
  if (status === 503) {
    return ms
      ? 'Perkhidmatan AI tidak tersedia. Semak GEMINI_API_KEY dan GEMINI_MODEL dalam fail .env projek, kemudian mulakan semula backend.'
      : 'The AI service is unavailable. Check GEMINI_API_KEY and GEMINI_MODEL in the project .env, then restart the backend.'
  }
  if (!status) return ms ? 'Backend tidak dapat dicapai. Hidupkan servis backend dan cuba lagi.'
    : 'Cannot reach the backend. Start the backend service and try again.'
  return error.response?.data?.detail || error.response?.data?.message
    || (ms ? `Permintaan temu duga gagal (HTTP ${status}). Sila cuba lagi.`
      : `The interview request failed (HTTP ${status}). Please try again.`)
}

async function postWithCsrf(url, body, signal) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true, signal })
  return api.post(url, body, {
    withCredentials: true,
    signal,
    headers: { [csrf.headerName]: csrf.token },
  })
}
