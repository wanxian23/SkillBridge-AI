import api from './api'

export const notificationsChanged = 'skillbridge:notifications-changed'

export async function getNotifications({ page, read } = {}, signal) {
  const { data } = await api.get('/notifications', { withCredentials: true, params: { page, read }, signal })
  return data
}

async function updateNotifications(path) {
  const { data: csrf } = await api.get('/users/csrf', { withCredentials: true })
  await api.put(`/notifications/${path}`, {}, {
    withCredentials: true,
    headers: { [csrf.headerName]: csrf.token },
  })
  window.dispatchEvent(new Event(notificationsChanged))
}

export function setNotificationRead(id, read) {
  return updateNotifications(`${encodeURIComponent(id)}/${read ? 'read' : 'unread'}`)
}

export function markAllNotificationsRead() {
  return updateNotifications('read-all')
}
