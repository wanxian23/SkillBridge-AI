import api from './api'

const withCookies = { withCredentials: true }

async function read(url, signal, params) {
  const { data } = await api.get(url, { ...withCookies, signal, params })
  return data
}

async function write(method, url, body) {
  const { data: csrf } = await api.get('/users/csrf', withCookies)
  const { data } = await api.request({
    ...withCookies, method, url, data: body, headers: { [csrf.headerName]: csrf.token },
  })
  return data
}

export const feedbackCategories = {
  BUG: 'Bug report',
  IMPROVEMENT: 'Improvement suggestion',
  OTHER: 'Other feedback',
}

export function getPublishedFaqs(_key, signal) {
  return read('/support/faqs', signal)
}

export function submitFeedback(feedback) {
  return write('post', '/support/feedback', feedback)
}

export function getAdminFeedback(key, signal) {
  const [page, category, status] = key.split(':')
  return read('/admin/support/feedback', signal, {
    page,
    category: category || undefined,
    reviewed: status ? status === 'reviewed' : undefined,
  })
}

export function setFeedbackReviewed(id, reviewed) {
  return write('put', `/admin/support/feedback/${encodeURIComponent(id)}/review`, { reviewed })
}

export function getAdminFaqs(_key, signal) {
  return read('/admin/support/faqs', signal)
}

export function saveFaq({ id, ...faq }) {
  return id
    ? write('put', `/admin/support/faqs/${encodeURIComponent(id)}`, faq)
    : write('post', '/admin/support/faqs', faq)
}
