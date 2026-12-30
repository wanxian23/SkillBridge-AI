import { useState } from 'react'
import FeedbackDialog from '../../components/admin/FeedbackDialog'
import Icon from '../../components/admin/Icon'
import FaqPages from '../../components/common/FaqPages'
import SupportPageArrows from '../../components/common/SupportPageArrows'
import useApiLoad from '../../hooks/useApiLoad'
import { feedbackCategories, getAdminFaqs, getAdminFeedback, saveFaq, setFeedbackReviewed } from '../../services/support'
import '../../styles/support.css'

const submittedDate = new Intl.DateTimeFormat('en-MY', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur',
})
const roles = { R: 'Recruiter', J: 'Job seeker' }
const faqAudiences = {
  BOTH: 'Job seekers and recruiters',
  JOB_SEEKER: 'Job seekers only',
  RECRUITER: 'Recruiters only',
}
const blankFaq = { question: '', answer: '', audience: 'BOTH', published: false }

function LoadState({ result, label, onRetry }) {
  if (result.status === 'loading') return <p className="support-muted" role="status">Loading {label}…</p>
  if (result.status !== 'error') return null
  return (
    <div className="support-grid">
      <p className="support-error" role="alert">Could not load {label}.</p>
      <button className="support-button" type="button" onClick={onRetry}>Try again</button>
    </div>
  )
}

function FeedbackInbox() {
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('new')
  const [page, setPage] = useState(0)
  const [retry, setRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const result = useApiLoad(getAdminFeedback, `${page}:${category}:${status}`, retry)
  const inbox = result.data

  async function changeReview(feedback) {
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await setFeedbackReviewed(feedback.id, !feedback.reviewed)
      setNotice(feedback.reviewed ? 'Feedback reopened.' : 'Feedback marked as reviewed.')
      setRetry(value => value + 1)
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not update the feedback status. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="support-card" aria-labelledby="support-inbox">
      <h2 id="support-inbox">Feedback inbox</h2>
      <div className="support-filters">
        <label className="support-field">
          Category
          <select value={category} disabled={saving} onChange={event => { setCategory(event.target.value); setPage(0) }}>
            <option value="">All categories</option>
            {Object.entries(feedbackCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="support-field">
          Review status
          <select value={status} disabled={saving} onChange={event => { setStatus(event.target.value); setPage(0) }}>
            <option value="new">Awaiting review</option>
            <option value="reviewed">Reviewed</option>
            <option value="">All statuses</option>
          </select>
        </label>
      </div>
      {notice && <p role="status" className="support-notice">{notice}</p>}
      {error && <p role="alert" className="support-error">{error}</p>}
      <LoadState result={result} label="feedback" onRetry={() => setRetry(value => value + 1)} />
      {inbox?.items.length > 0 && (
        <ul className="feedback-register" aria-label="Feedback submissions">
          {inbox.items.map(item => (
            <li key={item.id}>
              <details className="feedback-register__record">
                <summary>
                  <span className="feedback-register__subject">
                    <strong>{item.subject}</strong>
                    <span className="feedback-register__byline">
                      <span className="feedback-register__category">{feedbackCategories[item.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.submittedBy
                        ? [item.submittedBy, roles[item.role]].filter(Boolean).join(' · ')
                        : 'Account no longer available'}</span>
                    </span>
                  </span>
                  <time dateTime={item.createdAt}>{submittedDate.format(new Date(item.createdAt))}</time>
                  <span className="feedback-register__status" data-reviewed={item.reviewed}>
                    {item.reviewed ? 'Reviewed' : 'Awaiting review'}
                  </span>
                  <span className="feedback-register__chevron" aria-hidden="true" />
                </summary>
                <div className="feedback-register__message">
                  <p className="support-prose">{item.message}</p>
                  <button className="support-button" type="button" disabled={saving} onClick={() => changeReview(item)}>
                    <Icon name={item.reviewed ? 'restore' : 'checklist'} size={16} />
                    {item.reviewed ? 'Reopen feedback' : 'Mark as reviewed'}
                  </button>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      {inbox?.items.length === 0 && <p className="support-muted">No feedback matches these filters.</p>}
      {inbox && (
        <SupportPageArrows label="Feedback" page={inbox.page + 1} totalPages={inbox.totalPages}
          onPageChange={nextPage => setPage(nextPage - 1)} disabled={saving} />
      )}
    </section>
  )
}

function FaqManagement() {
  const [faq, setFaq] = useState(blankFaq)
  const [dialog, setDialog] = useState(null)
  const [reload, setReload] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const result = useApiLoad(getAdminFaqs, null, reload)

  function editFaq(next) {
    setFaq(next)
    setError('')
    setNotice('')
    document.getElementById('support-faq-question')?.focus()
  }

  function submitFaq(event) {
    event.preventDefault()
    if (saving) return
    const question = faq.question.trim()
    const answer = faq.answer.trim()
    setNotice('')
    if (!question || !answer) {
      setError('Enter a question and an answer.')
      return
    }
    const draft = { ...faq, question, answer }
    setError('')
    if (draft.id) {
      setDialog({ type: 'confirm', faq: draft })
    } else {
      void saveFaqChanges(draft)
    }
  }

  function dismissDialog() {
    setDialog(null)
    setError('')
  }

  async function saveFaqChanges(draft) {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      const saved = await saveFaq(draft)
      if (draft.id) {
        setDialog({ type: 'success', faq: saved })
      } else {
        setNotice(saved.published ? 'FAQ published.' : 'FAQ saved as a draft.')
      }
      setFaq(blankFaq)
      setReload(value => value + 1)
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not save the FAQ. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="support-layout">
      <section className="support-card" aria-labelledby="support-faq-list">
        <h2 id="support-faq-list">FAQ questions</h2>
        <LoadState result={result} label="FAQs" onRetry={() => setReload(value => value + 1)} />
        {result.data?.length === 0 && <p className="support-muted">No FAQs have been created yet.</p>}
        <FaqPages items={result.data ?? []}>
          {visibleFaqs => (
            <ul className="support-faq-list">
              {visibleFaqs.map(item => (
                <li key={item.id}>
                  <div>
                    <strong>{item.question}</strong>
                    <span className="support-meta">
                      <span className="support-status" data-active={item.published}>{item.published ? 'Published' : 'Draft'}</span>
                      <span>{faqAudiences[item.audience]}</span>
                    </span>
                  </div>
                  <button type="button" className="support-button" disabled={saving}
                    aria-label={`Edit FAQ: ${item.question}`} onClick={() => editFaq(item)}>Edit</button>
                </li>
              ))}
            </ul>
          )}
        </FaqPages>
      </section>
      <section className="support-card" aria-labelledby="support-faq-editor">
        <h2 id="support-faq-editor">{faq.id ? 'Edit FAQ' : 'Add FAQ'}</h2>
        <form className="support-grid" onSubmit={submitFaq}>
          <label className="support-field">
            Question
            <input id="support-faq-question" value={faq.question} required maxLength={180} disabled={saving}
              onChange={event => setFaq({ ...faq, question: event.target.value })} />
          </label>
          <label className="support-field">
            Answer
            <textarea value={faq.answer} required maxLength={4000} rows={6} disabled={saving}
              onChange={event => setFaq({ ...faq, answer: event.target.value })} />
          </label>
          <label className="support-field">
            Visible to
            <select value={faq.audience} disabled={saving}
              onChange={event => setFaq({ ...faq, audience: event.target.value })}>
              {Object.entries(faqAudiences).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="support-checkbox">
            <input type="checkbox" checked={faq.published} disabled={saving}
              onChange={event => setFaq({ ...faq, published: event.target.checked })} />
            Publish FAQ
          </label>
          {error && !dialog && <p className="support-error" role="alert">{error}</p>}
          {notice && <p className="support-notice" role="status">{notice}</p>}
          <div className="support-actions">
            <button type="submit" className="support-button support-button--primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save FAQ'}
            </button>
            {faq.id && <button type="button" className="support-button" disabled={saving}
              onClick={() => editFaq(blankFaq)}>Cancel edit</button>}
          </div>
        </form>
      </section>
      {dialog?.type === 'confirm' && (
        <FeedbackDialog status="Confirmation" title="Update this FAQ?"
          message={dialog.faq.published
            ? `The updated FAQ will be visible to ${faqAudiences[dialog.faq.audience].toLowerCase()}.`
            : 'The updated FAQ will be saved as a draft.'}
          details={error || undefined}
          primary={{ label: saving ? 'Saving…' : 'Update FAQ', disabled: saving, keepOpen: true,
            onClick: () => saveFaqChanges(dialog.faq) }}
          secondary={saving ? undefined : { label: 'Cancel', onClick: dismissDialog }}
          onClose={saving ? undefined : dismissDialog} />
      )}
      {dialog?.type === 'success' && (
        <FeedbackDialog status="Success" title="FAQ updated"
          message={dialog.faq.published ? 'Your changes have been saved and published.' : 'Your changes have been saved as a draft.'}
          primary={{ label: 'Done', onClick: dismissDialog }} onClose={dismissDialog} />
      )}
    </div>
  )
}

export default function SupportManagementPage() {
  const [view, setView] = useState('feedback')
  return (
    <div className="support-page">
      <header className="support-heading">
        <h1>Support Management</h1>
        <p>Review feedback and manage FAQs for job seekers and recruiters.</p>
      </header>
      <div className="adm-catalogue-views support-views" role="group" aria-label="Support management views">
        <button type="button" aria-pressed={view === 'feedback'} onClick={() => setView('feedback')}>Feedback inbox</button>
        <button type="button" aria-pressed={view === 'faqs'} onClick={() => setView('faqs')}>Manage FAQs</button>
      </div>
      {view === 'feedback' ? <FeedbackInbox /> : <FaqManagement />}
    </div>
  )
}
