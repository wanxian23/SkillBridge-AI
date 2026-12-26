import { useMemo, useState } from 'react'
import Button from '../../components/admin/Button'
import Card from '../../components/admin/Card'
import DetailCard from '../../components/admin/DetailCard'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import LoadNotice from '../../components/admin/LoadNotice'
import PageHeading from '../../components/admin/PageHeading'
import useApiLoad from '../../hooks/useApiLoad'
import {
  companyProfileChangeEvidenceUrl,
  errorMessage,
  listCompanyProfileChanges,
  saveCompanyProfileChangeDecision,
} from '../../services/adminApi'

const REQUESTS_PER_PAGE = 5
const REQUEST_VIEWS = {
  PENDING: 'PENDING',
  HISTORY: 'HISTORY',
  ALL: 'ALL',
}

function matchesSearch(request, query) {
  if (!query) return true

  const searchableValues = [
    request.companyName,
    request.id,
    request.registrationNumber,
    request.currentRepresentative,
    request.requestedRepresentative,
  ]

  return searchableValues.some(value =>
    value?.toLocaleLowerCase().includes(query),
  )
}

function getVisibleRequests(requests, view, search) {
  const query = search.trim().toLocaleLowerCase()
  const matchesView = request => {
    if (view === REQUEST_VIEWS.ALL) return true
    if (view === REQUEST_VIEWS.PENDING) return request.status === 'PENDING'
    return request.status !== 'PENDING'
  }

  return requests
    .filter(matchesView)
    .filter(request => matchesSearch(request, query))
    .sort((left, right) => {
      const leftIsPending = left.status === 'PENDING'
      const rightIsPending = right.status === 'PENDING'

      if (leftIsPending !== rightIsPending) {
        return Number(rightIsPending) - Number(leftIsPending)
      }

      return new Date(right.submittedAt) - new Date(left.submittedAt)
    })
}

function getDecisionTitle(decision) {
  if (decision === 'APPROVED') return 'Approve profile update?'
  if (decision === 'REJECTED') return 'Reject profile update?'
  return 'Request changes to profile update?'
}

function getDecisionMessage(decision, documentOnly) {
  if (decision !== 'APPROVED') {
    return 'The approved company profile will remain unchanged.'
  }

  if (documentOnly) {
    return 'This document will replace the current approved SSM evidence. Verified company details will stay the same.'
  }

  return 'The approved company profile will be updated with the requested address or representative.'
}

function RequestStatusFilters({ view, counts, onChange }) {
  const filters = [
    { value: REQUEST_VIEWS.PENDING, label: 'Pending', count: counts.pending },
    { value: REQUEST_VIEWS.HISTORY, label: 'History', count: counts.history },
    { value: REQUEST_VIEWS.ALL, label: 'All', count: counts.all },
  ]

  return (
    <div className="adm-profile-change-filters" role="group" aria-label="Filter by request status">
      {filters.map(filter => (
        <button
          key={filter.value}
          type="button"
          aria-pressed={view === filter.value}
          className={view === filter.value ? 'is-active' : ''}
          onClick={() => onChange(filter.value)}
        >
          {filter.label} <span>{filter.count}</span>
        </button>
      ))}
    </div>
  )
}

function RequestPagination({ page, pageCount, onChange }) {
  if (pageCount <= 1) return null

  return (
    <nav className="adm-profile-change-pagination" aria-label="Request pages">
      <Button
        variant="outline"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
      >
        Previous
      </Button>
      <span>Page {page} of {pageCount}</span>
      <Button
        variant="outline"
        onClick={() => onChange(page + 1)}
        disabled={page === pageCount}
      >
        Next
      </Button>
    </nav>
  )
}

function ChangeRequestCard({ request, onDecided, expanded, onToggle }) {
  const [reason, setReason] = useState('')
  const [decision, setDecision] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const pending = request.status === 'PENDING'
  const documentOnly = request.requestType === 'SSM_DOCUMENT_UPDATE'
  const detailsId = `profile-change-${request.id}`
  const registeredNameChanged = request.currentRegisteredCompanyName
    && request.requestedRegisteredCompanyName
    && request.currentRegisteredCompanyName !== request.requestedRegisteredCompanyName
  const requestTypeLabel = registeredNameChanged
    ? 'SSM company name update'
    : documentOnly
      ? 'SSM document update'
      : 'Profile detail update'
  const statusLabel = request.status.replaceAll('_', ' ')

  async function saveDecision() {
    setSaving(true)
    setError('')

    try {
      await saveCompanyProfileChangeDecision(request.id, { status: decision, reason })
      setDecision(null)
      onDecided()
    } catch (failure) {
      setError(errorMessage(failure))
      setDecision(null)
    } finally {
      setSaving(false)
    }
  }

  function renderCompanyDetails() {
    const details = [
      { label: 'Representative (PIC)', value: request.currentRepresentative },
      { label: 'Company address', value: request.currentAddress },
    ]

    if (documentOnly) {
      return (
        <>
          <DetailCard
            title="Registered SSM details"
            items={[
              {
                label: 'Registered company name · Current',
                value: request.currentRegisteredCompanyName || 'Not available',
              },
              {
                label: 'Registered company name · Requested',
                value: request.requestedRegisteredCompanyName
                  || 'Not recorded in this request',
              },
              { label: 'Company representative (PIC) · Unchanged', value: request.currentRepresentative },
              { label: 'Company address · Unchanged', value: request.currentAddress },
            ]}
          />
          {!request.requestedRegisteredCompanyName && (
            <p className="adm-field-error" role="status">
              The requested registered name was not saved with this request. Ask HR to resubmit before deciding on a name change.
            </p>
          )}
        </>
      )
    }

    return (
      <div className="adm-columns">
        <DetailCard
          title="Representative (PIC)"
          items={[
            { label: 'Current', value: request.currentRepresentative },
            { label: 'Requested', value: request.requestedRepresentative },
          ]}
        />
        <DetailCard
          title="Company address"
          items={[
            { label: 'Current', value: request.currentAddress },
            { label: 'Requested', value: request.requestedAddress },
          ]}
        />
      </div>
    )
  }

  function renderSupportingDocuments() {
    return (
      <div className="adm-profile-change-evidence">
        <strong>Supporting documents</strong>
        <div>
          {request.registrationEvidenceName ? (
            <a href={companyProfileChangeEvidenceUrl(request.id, 'registration')}>
              {documentOnly ? 'New SSM document' : 'SSM/address proof'}
              {' · '}{request.registrationEvidenceName}
            </a>
          ) : (
            <span>No SSM/address proof required</span>
          )}
        </div>
        <div>
          {request.authorityEvidenceName ? (
            <a href={companyProfileChangeEvidenceUrl(request.id, 'authority')}>
              PIC authority letter · {request.authorityEvidenceName}
            </a>
          ) : (
            <span>No PIC change requested</span>
          )}
        </div>
        <span>
          Declaration: {request.declarationConfirmed ? 'Confirmed' : 'Not confirmed'}
        </span>
      </div>
    )
  }

  function renderDecisionActions() {
    if (!pending) {
      const reviewedTime = request.reviewedAt
        ? new Date(request.reviewedAt).toLocaleString()
        : ''

      return <p>Reviewed {reviewedTime}</p>
    }

    return (
      <>
        <label className="adm-profile-change-reason">
          Decision note <span>(required when requesting changes or rejecting)</span>
          <textarea
            value={reason}
            onChange={event => setReason(event.target.value)}
            maxLength={5000}
            rows={3}
          />
        </label>
        <div className="adm-actions">
          <Button onClick={() => setDecision('APPROVED')} disabled={saving}>
            Approve changes
          </Button>
          <Button
            variant="tint"
            onClick={() => setDecision('CHANGES_REQUESTED')}
            disabled={saving || !reason.trim()}
          >
            Request changes
          </Button>
          <Button
            variant="danger"
            onClick={() => setDecision('REJECTED')}
            disabled={saving || !reason.trim()}
          >
            Reject request
          </Button>
        </div>
      </>
    )
  }

  return (
    <Card
      compact
      className="adm-profile-change-card"
    >
      <button
        type="button"
        className="adm-profile-change-summary"
        aria-expanded={expanded}
        aria-controls={expanded ? detailsId : undefined}
        onClick={onToggle}
      >
        <span className="adm-profile-change-summary-copy">
          <strong>{request.companyName}</strong>
          <span>
            {request.id} · {requestTypeLabel} · SSM {request.registrationNumber}
          </span>
          <small>
            Submitted {new Date(request.submittedAt).toLocaleString()}
          </small>
        </span>
        <span className="adm-profile-change-summary-status" data-status={request.status}>
          {statusLabel}
        </span>
        <span className="adm-profile-change-summary-toggle">
          {expanded ? 'Hide details' : 'View details'}
          <span aria-hidden="true">{expanded ? '⌃' : '⌄'}</span>
        </span>
      </button>

      {expanded && (
        <div className="adm-profile-change-details" id={detailsId}>
          {renderCompanyDetails()}
          {renderSupportingDocuments()}

          {request.reason && (
            <p className="adm-field-error">Admin note: {request.reason}</p>
          )}
          {error && (
            <p role="alert" className="adm-field-error">{error}</p>
          )}

          {renderDecisionActions()}

          {decision && (
            <FeedbackDialog
              status="Confirmation"
              title={getDecisionTitle(decision)}
              message={getDecisionMessage(decision, documentOnly)}
              primary={{
                label: saving ? 'Saving…' : 'Confirm decision',
                onClick: saveDecision,
                disabled: saving,
                keepOpen: true,
              }}
              secondary={saving ? undefined : {
                label: 'Cancel',
                onClick: () => setDecision(null),
              }}
              onClose={saving ? undefined : () => setDecision(null)}
            />
          )}
        </div>
      )}
    </Card>
  )
}

export default function CompanyProfileChangesPage() {
  const [reload, setReload] = useState(0)
  const [view, setView] = useState(REQUEST_VIEWS.PENDING)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [expandedRequestId, setExpandedRequestId] = useState(null)

  const result = useApiLoad(listCompanyProfileChanges, undefined, reload)
  const requests = result.data ?? []

  const pendingCount = requests.filter(
    request => request.status === 'PENDING',
  ).length
  const counts = {
    pending: pendingCount,
    history: requests.length - pendingCount,
    all: requests.length,
  }

  const visibleRequests = useMemo(
    () => getVisibleRequests(requests, view, search),
    [requests, view, search],
  )

  const pageCount = Math.max(
    1,
    Math.ceil(visibleRequests.length / REQUESTS_PER_PAGE),
  )
  const currentPage = Math.min(page, pageCount)
  const firstRequestIndex = (currentPage - 1) * REQUESTS_PER_PAGE
  const pageRequests = visibleRequests.slice(
    firstRequestIndex,
    firstRequestIndex + REQUESTS_PER_PAGE,
  )

  function handleViewChange(nextView) {
    setView(nextView)
    setPage(1)
    setExpandedRequestId(null)
  }

  function handleSearchChange(event) {
    setSearch(event.target.value)
    setPage(1)
    setExpandedRequestId(null)
  }

  function reloadRequests() {
    setReload(value => value + 1)
    setExpandedRequestId(null)
  }

  function toggleRequest(requestId) {
    setExpandedRequestId(currentId => currentId === requestId ? null : requestId)
  }

  function handlePageChange(nextPage) {
    setPage(nextPage)
    setExpandedRequestId(null)
  }

  function renderRequestList() {
    if (result.status !== 'ready') {
      return (
        <LoadNotice
          status={result.status}
          what="company profile change requests"
          onRetry={reloadRequests}
        />
      )
    }

    if (requests.length === 0) {
      return (
        <Card title="No profile change requests" className="adm-profile-change-empty">
          <p>
            Requests to change verified company details or replace SSM evidence
            will appear here.
          </p>
        </Card>
      )
    }

    if (visibleRequests.length === 0) {
      return (
        <Card title="No matching requests" className="adm-profile-change-empty">
          <p>Try another search term or choose a different status filter.</p>
        </Card>
      )
    }

    const lastRequestIndex = Math.min(
      currentPage * REQUESTS_PER_PAGE,
      visibleRequests.length,
    )

    return (
      <Card title="Profile change requests">
        <p className="adm-profile-change-result-count" aria-live="polite">
          Showing {firstRequestIndex + 1}–{lastRequestIndex} of{' '}
          {visibleRequests.length} requests
        </p>
        <div className="adm-profile-change-list">
          {pageRequests.map(request => (
            <ChangeRequestCard
              key={request.id}
              request={request}
              onDecided={reloadRequests}
              expanded={expandedRequestId === request.id}
              onToggle={() => toggleRequest(request.id)}
            />
          ))}
        </div>
        <RequestPagination
          page={currentPage}
          pageCount={pageCount}
          onChange={handlePageChange}
        />
      </Card>
    )
  }

  return (
    <>
      <PageHeading
        title="Company profile changes"
        subtitle="Review verified company detail changes and updated SSM documents."
        context="ADMINISTRATOR · Employer verification"
        showUser={false}
        action={(
          <Button to="/admin/companies">
            Initial verification queue
          </Button>
        )}
      />

      {result.status === 'ready' && requests.length > 0 && (
        <section className="adm-profile-change-tools adm-list-filter-panel" aria-label="Request filters">
          <RequestStatusFilters
            view={view}
            counts={counts}
            onChange={handleViewChange}
          />
          <label className="adm-profile-change-search">
            <span>Search requests</span>
            <input
              type="search"
              value={search}
              onChange={handleSearchChange}
              placeholder="Company, reference, SSM number or PIC"
            />
          </label>
        </section>
      )}

      {renderRequestList()}
    </>
  )
}
