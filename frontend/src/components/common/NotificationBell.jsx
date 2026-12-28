import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/api'
import './NotificationBell.css'

async function csrfHeaders() {
  const { data } = await api.get('/users/csrf', { withCredentials: true })
  return { [data.headerName]: data.token }
}

export default function NotificationBell() {
  const [inbox, setInbox] = useState({ items: [], unreadCount: 0 })
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [error, setError] = useState('')
  const [bellPulse, setBellPulse] = useState(false)
  const [sendingDemo, setSendingDemo] = useState(false)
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
      const { data } = await api.get('/notifications', { withCredentials: true })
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
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(pulseTimer.current)
      window.clearTimeout(closeTimer.current)
    }
  }, [])

  async function markRead(notification) {
    if (!notification.read) {
      try {
        const headers = await csrfHeaders()
        const { data } = await api.put(`/notifications/${notification.id}/read`, {}, { withCredentials: true, headers })
        if (!data.updated) {
          await refresh()
          closePanel()
          return
        }
        setInbox(current => ({
          ...current,
          unreadCount: Math.max(0, current.unreadCount - 1),
          items: current.items.map(item => item.id === notification.id ? { ...item, read: true } : item),
        }))
        lastUnreadCount.current = Math.max(0, lastUnreadCount.current - 1)
      } catch {
        setError('Could not mark this notification as read.')
      }
    }
    closePanel()
  }

  async function markAllRead() {
    try {
      const headers = await csrfHeaders()
      await api.put('/notifications/read-all', {}, { withCredentials: true, headers })
      setInbox(current => ({
        ...current,
        unreadCount: 0,
        items: current.items.map(item => ({ ...item, read: true })),
      }))
      lastUnreadCount.current = 0
    } catch {
      setError('Could not mark notifications as read.')
    }
  }

  async function sendDemo() {
    setSendingDemo(true)
    setError('')
    try {
      const headers = await csrfHeaders()
      await api.post('/notifications/demo', {}, { withCredentials: true, headers })
      await refresh()
      setError('Test notification sent. Check the bell and Mailpit at localhost:8025.')
      setBellPulse(true)
      window.clearTimeout(pulseTimer.current)
      pulseTimer.current = window.setTimeout(() => setBellPulse(false), 700)
    } catch {
      setError('Could not send the test notification. Check that the backend is running.')
    } finally {
      setSendingDemo(false)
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
          {import.meta.env.DEV && (
            <button className="notification-bell__demo" type="button" onClick={sendDemo} disabled={sendingDemo}>
              {sendingDemo ? 'Sending test…' : 'Send test notification'}
            </button>
          )}
          {error && <p className="notification-bell__error" role="status">{error}</p>}
          {inbox.items.length === 0 ? (
            <p className="notification-bell__empty">You’re all caught up.</p>
          ) : (
            <ul>
              {inbox.items.map(item => (
                <li key={item.id} className={item.read ? '' : 'is-unread'}>
                  <Link to={item.link || '#'} onClick={() => markRead(item)}>
                    <strong>{item.title}</strong>
                    <span>{item.message}</span>
                    <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
