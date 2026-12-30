import { useState } from 'react'
import { Link } from 'react-router-dom'
import useApiLoad from '../hooks/useApiLoad'
import { getNotifications, markAllNotificationsRead, setNotificationRead } from '../services/notifications'
import './NotificationsPage.css'

const filters = { all: 'All', unread: 'Unread', read: 'Read' }
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' })

function loadNotifications(key, signal) {
  const [filter, page] = key.split(':')
  return getNotifications({ page: Number(page), read: filter === 'all' ? undefined : filter === 'read' }, signal)
}

export default function NotificationsPage() {
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const result = useApiLoad(loadNotifications, `${filter}:${page}`, reload)
  const inbox = result.data

  async function changeReadStatus(update) {
    setSaving(true)
    setError('')
    try {
      await update()
      setReload(value => value + 1)
    } catch {
      setError('Could not update notifications. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="notifications-page">
      <header className="notifications-page-heading">
        <div>
          <h1>Notifications</h1>
          {inbox && <p role="status">{inbox.unreadCount} unread</p>}
        </div>
        <button type="button" onClick={() => changeReadStatus(markAllNotificationsRead)}
          disabled={saving || !inbox?.unreadCount}>Mark all read</button>
      </header>

      <section className="notifications-inbox" aria-label="Notification inbox">
        <div className="notifications-filters" role="group" aria-label="Filter notifications">
          {Object.entries(filters).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} disabled={saving}
              onClick={() => { setFilter(value); setPage(0); setError('') }}>{label}</button>
          ))}
        </div>
        {error && <p className="notifications-state" role="alert">{error}</p>}
        {result.status === 'loading' && <p className="notifications-state" role="status">Loading notifications…</p>}
        {result.status === 'error' && <div className="notifications-state">
          <p role="alert">Could not load notifications.</p>
          <button type="button" onClick={() => setReload(value => value + 1)}>Try again</button>
        </div>}
        {inbox && (inbox.items.length ? (
          <ul className="notifications-list">
            {inbox.items.map(item => (
              <li key={item.id} data-unread={!item.read}>
                <div className="notifications-item-copy">
                  <h2>{item.title}</h2>
                  <p>{item.message}</p>
                  <div className="notifications-item-meta">
                    <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
                    {!item.read && <span className="notifications-unread">Unread</span>}
                    {item.link && <Link className="notifications-row-action" to={item.link} onClick={() => {
                      if (!item.read && !saving) void changeReadStatus(() => setNotificationRead(item.id, true))
                    }}>View details</Link>}
                  </div>
                </div>
                {!item.link && !item.read && <button type="button" className="notifications-row-action notifications-row-hit-area"
                  disabled={saving} aria-label={`Mark ${item.title} as read`}
                  onClick={() => changeReadStatus(() => setNotificationRead(item.id, true))} />}
                {item.read && <button type="button" className="notifications-mark-unread" disabled={saving}
                  aria-label={`Mark ${item.title} as unread`}
                  onClick={() => changeReadStatus(() => setNotificationRead(item.id, false))}>
                  Mark as unread
                </button>}
              </li>
            ))}
          </ul>
        ) : <p className="notifications-state">{filter === 'all' ? 'No notifications to show.' : `No ${filter} notifications to show.`}</p>)}
        {(page > 0 || inbox?.hasMore) && (
          <nav className="notifications-pagination" aria-label="Notification pages">
            <button type="button" disabled={!page || saving} onClick={() => setPage(value => value - 1)}>Previous</button>
            <span>Page {page + 1}</span>
            <button type="button" disabled={!inbox?.hasMore || saving} onClick={() => setPage(value => value + 1)}>Next</button>
          </nav>
        )}
      </section>
    </div>
  )
}
