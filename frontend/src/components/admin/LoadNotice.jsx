import Card from './Card'
import Button from './Button'

// Shown while a page is loading or when loading failed.
export default function LoadNotice({ status, onRetry, what = 'this page' }) {
  if (status === 'loading') {
    return (
      <Card tone="tint">
        <p role="status">Loading {what}…</p>
      </Card>
    )
  }
  return (
    <Card tone="rose">
      <p role="alert">We could not load {what}. Check that you are signed in as an administrator.</p>
      {onRetry && (
        <div>
          <Button onClick={onRetry}>Try again</Button>
        </div>
      )}
    </Card>
  )
}
