export default function SupportPageArrows({ label, page, totalPages, onPageChange, disabled = false }) {
  if (totalPages <= 1) return null

  return (
    <nav className="support-pagination" aria-label={`${label} pages`}>
      <button className="support-button" type="button" aria-label={`Previous ${label} page`}
        disabled={disabled || page === 1} onClick={() => onPageChange(page - 1)}>
        <span aria-hidden="true">‹</span>
      </button>
      <span role="status">Page {page} of {totalPages}</span>
      <button className="support-button" type="button" aria-label={`Next ${label} page`}
        disabled={disabled || page === totalPages} onClick={() => onPageChange(page + 1)}>
        <span aria-hidden="true">›</span>
      </button>
    </nav>
  )
}
