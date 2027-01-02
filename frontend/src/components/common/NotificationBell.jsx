import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getNotifications, markAllNotificationsRead, notificationsChanged, setNotificationRead } from '../../services/notifications'
import './NotificationBell.css'

export default function NotificationBell({ inboxPath }) {
  const [inbox, setInbox] = useState({ items: [], unreadCount: 0 })
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [error, setError] = useState('')
  const [bellPulse, setBellPulse] = useState(false)
  const lastUnreadCount = useRef(null)
  const pulseTimer = useRef(null)
  const closeTimer = useRef(null)

  function closePanel() {
    setClosing(true)
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      setOpen(false)
      setClosing(false)
    }, 160)
  }

  async function refresh() {
    try {
      const data = await getNotifications()
      if (lastUnreadCount.current !== null && data.unreadCount > lastUnreadCount.current) {
        setBellPulse(true)
        window.clearTimeout(pulseTimer.current)
        pulseTimer.current = window.setTimeout(() => setBellPulse(false), 700)
      }
      lastUnreadCount.current = data.unreadCount
      setInbox(data)
      setError('')
    } catch {
      setError('Notifications are unavailable right now.')
    }
  }

  useEffect(() => {
    refresh()
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener(notificationsChanged, refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener(notificationsChanged, refresh)
      window.clearTimeout(pulseTimer.current)
      window.clearTimeout(closeTimer.current)
    }
  }, [])

  async function markRead(notification) {
    if (!notification.read) {
      try {
        await setNotificationRead(notification.id, true)
      } catch {
        setError('Could not mark this notification as read.')
      }
    }
    closePanel()
  }

  async function markAllRead() {
    try {
      await markAllNotificationsRead()
    } catch {
      setError('Could not mark notifications as read.')
    }
  }

  return (
    <div className={`notification-bell${open ? ' is-open' : ''}`}>
      <button
        className={`notification-bell__trigger${bellPulse ? ' notification-bell__trigger--pulse' : ''}${open ? ' notification-bell__trigger--open' : ''}`}
        type="button"
        aria-label={`Notifications${inbox.unreadCount ? `, ${inbox.unreadCount} unread` : ''}`}
        aria-expanded={open}
        onClick={() => {
          if (open) {
            closePanel()
          } else {
            setOpen(true)
            setClosing(false)
            refresh()
          }
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        {inbox.unreadCount > 0 && <span className="notification-bell__count">{inbox.unreadCount >= 8 ? '8+' : inbox.unreadCount}</span>}
      </button>
      <span className="notification-bell__hint" aria-hidden="true">Notifications</span>

      {open && (
        <section className={`notification-bell__panel${closing ? ' notification-bell__panel--closing' : ''}`} aria-label="Notifications">
          <div className="notification-bell__heading">
            <h2>Notifications</h2>
            <button type="button" onClick={markAllRead} disabled={!inbox.unreadCount}>Mark all read</button>
          </div>
          {error && <p className="notification-bell__error" role="status">{error}</p>}
          {inbox.items.length === 0 ? (
            <p className="notification-bell__empty">You’re all caught up.</p>
          ) : (
            <ul>
              {inbox.items.map(item => {
                const content = <>
                  <strong>{item.title}</strong>
                  <span>{item.message}</span>
                  <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' })}</time>
                </>
                return (
                  <li key={item.id} className={item.read ? '' : 'is-unread'}>
                    {item.link
                      ? <Link to={item.link} onClick={() => markRead(item)}>{content}</Link>
                      : <button className="notification-bell__item" type="button" onClick={() => markRead(item)}>{content}</button>}
                  </li>
                )
              })}
            </ul>
          )}
          <div className="notification-bell__footer">
            <Link to={inboxPath} onClick={closePanel}>View All Notifications</Link>
          </div>
        </section>
      )}
    </div>
  )
}
