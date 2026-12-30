import Card from './Card'
import Button from './Button'

// Shown while a page is loading or when loading failed.
export default function LoadNotice({ status, onRetry, what = 'this page', error }) {
  if (status === 'loading') {
    return (
      <Card tone="tint">
        <p role="status">Loading {what}…</p>
      </Card>
    )
  }
  const httpStatus = error?.response?.status
  const detail = httpStatus === 401 ? 'Your session was not accepted. Sign in again.'
    : httpStatus === 403 ? 'Your account was denied access to this request.'
    : httpStatus === 404 ? 'The endpoint was not found on the running backend.'
    : httpStatus >= 500 ? 'The backend could not complete the request.'
    : !httpStatus && error?.request ? 'The browser did not receive a response from the backend.'
    : ''

  return (
    <Card tone="rose">
      <p role="alert">
        We could not load {what}{httpStatus ? ` (HTTP ${httpStatus})` : ''}. {detail}
      </p>
      {onRetry && (
        <div>
          <Button onClick={onRetry}>Try again</Button>
        </div>
      )}
    </Card>
  )
}
