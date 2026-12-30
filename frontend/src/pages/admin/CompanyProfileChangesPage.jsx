import { useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import Button from '../../components/admin/Button'
import Card from '../../components/admin/Card'
import { CompanyEvidenceCard } from '../../components/admin/CompanySubmissionEvidence'
import { CompanySubmissionSummary } from '../../components/admin/CompanyRepresentativeDetails'
import DetailCard from '../../components/admin/DetailCard'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import Field from '../../components/admin/Field'
import Icon from '../../components/admin/Icon'
import LoadNotice from '../../components/admin/LoadNotice'
import ManagementTable from '../../components/admin/ManagementTable'
import PageHeading from '../../components/admin/PageHeading'
import SearchFilterBar from '../../components/admin/SearchFilterBar'
import TableAction from '../../components/admin/TableAction'
import { companyVerificationDate, companyVerificationLabel } from '../../data/companyVerification'
import useApiLoad from '../../hooks/useApiLoad'
import {
  companyProfileChangeEvidenceUrl,
  errorMessage,
  getCompanyProfileChange,
  listCompanyProfileChanges,
  saveCompanyProfileChangeDecision,
} from '../../services/adminApi'

const listPath = '/admin/company-profile-changes'
const pageSize = 5
const views = [
  { value: 'pending', label: 'Pending', includes: request => request.status === 'PENDING' },
  { value: 'history', label: 'Reviewed', includes: request => request.status !== 'PENDING' },
  { value: 'all', label: 'All Requests', includes: () => true },
]
const columns = [
  { label: 'Company', width: 'minmax(0, 1.35fr)' },
  { label: 'Request', width: 'minmax(0, 1.15fr)' },
  { label: 'Last Activity', width: 'minmax(95px, 1fr)' },
  { label: 'Status', width: 'var(--adm-verification-status-width)' },
  { label: 'Actions', width: '64px' },
]

function requestType(request) {
  if (request.requestType !== 'SSM_DOCUMENT_UPDATE') return 'Profile detail update'
  if (request.currentRegisteredCompanyName && request.requestedRegisteredCompanyName
      && request.currentRegisteredCompanyName !== request.requestedRegisteredCompanyName) {
    return 'SSM company name update'
  }
  return 'SSM document update'
}

function RequestStatus({ status }) {
  return <span className="adm-verification-status" data-status={status}>{companyVerificationLabel(status)}</span>
}

export default function CompanyProfileChangesPage() {
  const [params, setParams] = useSearchParams()
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(listCompanyProfileChanges, undefined, attempt)
  const requests = result.data ?? []
  const view = views.find(option => option.value === params.get('view')) ?? views[0]
  const search = params.get('q') ?? ''
  const query = search.trim().toLowerCase()
  const visible = requests.filter(view.includes).filter(request =>
    !query || [request.companyName, request.id, request.registrationNumber, request.currentRepresentative, request.requestedRepresentative]
      .some(value => value?.toLowerCase().includes(query)))
    .sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING') || Date.parse(b.submittedAt) - Date.parse(a.submittedAt))
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize))
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(params.get('page'), 10) || 1))
  const start = (page - 1) * pageSize
  const rows = visible.slice(start, start + pageSize).map(request => {
    const pending = request.status === 'PENDING'
    return {
      key: request.id,
      cells: [
        <div className="adm-verification-company"><strong>{request.companyName}</strong><span>{request.id}</span></div>,
        <div className="adm-verification-company"><strong>{requestType(request)}</strong>
          {request.registrationNumber && <span>SSM {request.registrationNumber}</span>}
        </div>,
        <div className="adm-verification-activity">
          <strong>{companyVerificationDate(request.reviewedAt || request.submittedAt)}</strong>
          <span>{request.reviewedAt ? 'Reviewed' : 'Submitted'}</span>
        </div>,
        <RequestStatus status={request.status} />,
        <div className="adm-table-actions"><TableAction
          to={{ pathname: `${listPath}/${encodeURIComponent(request.id)}`, search: params.toString() }}
          label={pending ? 'Review request' : 'View decision'} icon={pending ? 'search' : 'view'}
          variant={pending ? 'account-review' : 'tint'} />
        </div>,
      ],
    }
  })

  function updateFilter(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  return (
    <>
      <PageHeading title="Company profile changes" subtitle="Review changes to verified company profiles and SSM documents." />
      {result.status !== 'ready' ? (
        <LoadNotice status={result.status} what="profile change requests" onRetry={() => setAttempt(value => value + 1)} />
      ) : (
        <section className="adm-verification-queue">
          <div className="adm-catalogue-views" role="group" aria-label="Profile change request views">
            {views.map(option => (
              <button key={option.value} type="button" aria-pressed={view === option}
                onClick={() => updateFilter('view', option.value === 'pending' ? '' : option.value)}>
                {option.label} <span>{requests.filter(option.includes).length}</span>
              </button>
            ))}
          </div>
          <SearchFilterBar query={search} onQueryChange={value => updateFilter('q', value)}
            searchPlaceholder="Search by company, reference, SSM number, or representative" />
          <ManagementTable className="adm-verification-table" title="Profile change requests"
            subtitle={rows.length ? `Showing ${start + 1}–${start + rows.length} of ${visible.length} requests` : '0 requests shown'}
            columns={columns} rows={rows} divided
            emptyMessage={!requests.length ? 'No company profile change requests yet.'
              : query ? 'No requests match your search.' : 'No requests in this view.'} />
          {pageCount > 1 && <nav className="adm-profile-change-pagination" aria-label="Request pages">
            <Button variant="outline" disabled={page === 1} onClick={() => updateFilter('page', page - 1)}>Previous</Button>
            <span>Page {page} of {pageCount}</span>
            <Button variant="outline" disabled={page === pageCount} onClick={() => updateFilter('page', page + 1)}>Next</Button>
          </nav>}
        </section>
      )}
    </>
  )
}

function RequestedDetails({ request }) {
  const ssmUpdate = request.requestType === 'SSM_DOCUMENT_UPDATE'
  return (
    <>
      <DetailCard className="adm-company-review-facts"
        title={<span className="adm-review-card-title"><Icon name="job" /> Company details</span>}
        items={[
          ...(ssmUpdate ? [
            { label: 'Current registered company name', value: request.currentRegisteredCompanyName || 'Not available' },
            { label: 'Requested registered company name', value: request.requestedRegisteredCompanyName || 'Not recorded' },
          ] : []),
          { label: 'Current address', value: request.currentAddress || 'Not available' },
          { label: ssmUpdate ? 'Address after update' : 'Requested address',
            value: (ssmUpdate ? request.currentAddress : request.requestedAddress) || 'Not recorded' },
          ...(request.registrationNumber ? [{ label: 'SSM registration number', value: request.registrationNumber }] : []),
        ]} />
      {ssmUpdate && !request.requestedRegisteredCompanyName && (
        <p className="adm-field-error" role="status">The requested registered name was not recorded. Ask the recruiter to resubmit before deciding on a name change.</p>
      )}
      <DetailCard className="adm-company-review-facts"
        title={<span className="adm-review-card-title"><Icon name="user" /> Company representative</span>}
        items={[
          { label: 'Current representative (PIC)', value: request.currentRepresentative || 'Not available' },
          { label: ssmUpdate ? 'Representative after update' : 'Requested representative (PIC)',
            value: (ssmUpdate ? request.currentRepresentative : request.requestedRepresentative) || 'Not recorded' },
        ]} />
    </>
  )
}

function ChangeEvidence({ request }) {
  const documents = [
    { kind: 'registration', title: request.requestType === 'SSM_DOCUMENT_UPDATE' ? 'Updated SSM document' : 'SSM or registered address evidence',
      filename: request.registrationEvidenceName },
    { kind: 'authority', title: 'Representative authorisation letter', filename: request.authorityEvidenceName },
  ].filter(document => document.filename)
    .map(document => ({ ...document, url: companyProfileChangeEvidenceUrl(request.id, document.kind) }))
  const statement = request.declarationConfirmed
    ? 'The recruiter confirmed that they are authorised to request these changes and that the information provided is accurate.'
    : 'The recruiter did not confirm the declaration.'

  return <CompanyEvidenceCard documents={documents} statement={statement} />
}

function ChangeDecision({ request, onDecided }) {
  const [reason, setReason] = useState('')
  const [decision, setDecision] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pending = request.status === 'PENDING'
  const actions = [
    { status: 'APPROVED', title: 'Approve changes', icon: 'checklist', variant: 'primary' },
    { status: 'CHANGES_REQUESTED', title: 'Request changes', icon: 'article', variant: 'tint' },
    { status: 'REJECTED', title: 'Reject request', icon: 'suspend', variant: 'danger' },
  ]
  const chosen = actions.find(action => action.status === decision)

  async function saveDecision() {
    setSaving(true)
    setError('')
    try {
      await saveCompanyProfileChangeDecision(request.id, { status: decision, reason })
      setReason('')
      onDecided()
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setDecision('')
      setSaving(false)
    }
  }

  if (!pending) {
    return (
      <Card title="Decision summary" className="adm-company-outcome">
        <div className="adm-company-outcome-status" data-status={request.status}>
          <strong>{companyVerificationLabel(request.status)}</strong>
          {request.reviewedAt && <p>Reviewed <time dateTime={request.reviewedAt}>{companyVerificationDate(request.reviewedAt)}</time></p>}
        </div>
        {request.reason && (
          <dl className="adm-detail adm-company-outcome-reason">
            <div><dt>Reason shared with the recruiter</dt><dd>{request.reason}</dd></div>
          </dl>
        )}
      </Card>
    )
  }

  return (
    <Card title={<span className="adm-review-card-title"><Icon name="search" /> Request decision</span>}
      className="adm-company-review-actions adm-profile-change-decision">
      <Field as="textarea" label="Decision note" placeholder="Required when requesting changes or rejecting"
        value={reason} maxLength={5000} rows={4} onChange={event => setReason(event.target.value)} />
      {actions.map(action => (
        <Button key={action.status} icon={action.icon} iconPosition="start" variant={action.variant}
          onClick={() => setDecision(action.status)} disabled={saving || (action.status !== 'APPROVED' && !reason.trim())}>
          {action.title}
        </Button>
      ))}
      {error && <p className="adm-field-error" role="alert">{error}</p>}
      {chosen && <FeedbackDialog status="Confirmation" title={`${chosen.title}?`}
        message={decision === 'APPROVED' ? 'The approved company profile will reflect the changes in this request.'
          : 'The current approved company profile will remain in use.'}
        primary={{ label: saving ? 'Saving…' : 'Confirm decision', onClick: saveDecision, disabled: saving, keepOpen: true }}
        secondary={saving ? undefined : { label: 'Cancel', onClick: () => setDecision('') }}
        onClose={saving ? undefined : () => setDecision('')} />}
    </Card>
  )
}

export function CompanyProfileChangeDetailPage() {
  const { requestId } = useParams()
  const { search } = useLocation()
  const [attempt, setAttempt] = useState(0)
  const result = useApiLoad(getCompanyProfileChange, requestId, attempt)
  const request = result.data
  const reload = () => setAttempt(value => value + 1)

  return (
    <>
      <PageHeading title={request?.status === 'PENDING' ? 'Review profile change request' : 'Profile change request'}
        subtitle={request && requestType(request)}
        action={<Button variant="outline" to={{ pathname: listPath, search }}>Back to requests</Button>} />
      {result.status !== 'ready' ? (
        <LoadNotice status={result.status} what="the profile change request" onRetry={reload} />
      ) : (
        <>
          <CompanySubmissionSummary company={request} />
          <div className="adm-company-review-layout adm-profile-change-review">
            <div className="adm-stack">
              <RequestedDetails request={request} />
              <ChangeEvidence key={request.id} request={request} />
            </div>
            <ChangeDecision key={request.id} request={request} onDecided={reload} />
          </div>
        </>
      )}
    </>
  )
}
