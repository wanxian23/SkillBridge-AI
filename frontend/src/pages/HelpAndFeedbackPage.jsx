import { useState } from 'react'
import AuthMessage from '../components/auth/AuthMessage'
import FaqPages from '../components/common/FaqPages'
import useApiLoad from '../hooks/useApiLoad'
import { feedbackCategories, getPublishedFaqs, submitFeedback } from '../services/support'
import '../styles/support.css'

const emptyFeedback = { category: '', subject: '', message: '' }

export default function HelpAndFeedbackPage({ recruiter = false }) {
  const [query, setQuery] = useState('')
  const [retry, setRetry] = useState(0)
  const [feedback, setFeedback] = useState(emptyFeedback)
  const [saving, setSaving] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const faqs = useApiLoad(getPublishedFaqs, null, retry)
  const keyword = query.trim().toLowerCase()
  const matchingFaqs = faqs.data?.filter(faq => `${faq.question} ${faq.answer}`.toLowerCase().includes(keyword))

  function changeFeedback(event) {
    const { name, value } = event.target
    setFeedback(current => ({ ...current, [name]: value }))
  }

  async function sendFeedback(event) {
    event.preventDefault()
    if (saving) return
    const subject = feedback.subject.trim()
    const message = feedback.message.trim()
    if (!subject || !message) {
      setError('Enter a subject and describe your feedback.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await submitFeedback({ category: feedback.category, subject, message })
      setFeedback(emptyFeedback)
      setSubmitted(true)
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not send your feedback. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="support-page">
      <header className="support-heading">
        <h1>Help &amp; Feedback</h1>
        <p>Find answers, report a bug, or suggest an improvement to SkillBridge AI.</p>
      </header>
      <div className="support-layout">
        <section className="support-card" aria-labelledby="support-faqs">
          <h2 id="support-faqs">Frequently asked questions</h2>
          {faqs.status === 'loading' && <p className="support-muted" role="status">Loading FAQs…</p>}
          {faqs.status === 'error' && <div className="support-grid">
            <p role="alert">Could not load the FAQs.</p>
            <button type="button" className="support-button" onClick={() => setRetry(value => value + 1)}>Try again</button>
          </div>}
          {faqs.data?.length > 0 && (
            <label className="support-field">
              Search FAQs
              <input type="search" placeholder="Search questions or answers" value={query}
                onChange={event => setQuery(event.target.value)} />
            </label>
          )}
          <FaqPages key={keyword} items={matchingFaqs ?? []}>
            {visibleFaqs => (
              <div className="support-entries">
                {visibleFaqs.map(faq => (
                  <details key={faq.id}>
                    <summary>{faq.question}</summary>
                    <p className="support-prose">{faq.answer}</p>
                  </details>
                ))}
              </div>
            )}
          </FaqPages>
          {matchingFaqs?.length === 0 && <p className="support-muted">
            {keyword ? 'No FAQs match your search.' : 'No FAQs have been published yet.'}
          </p>}
        </section>
        <section className="support-card" aria-labelledby="support-feedback">
          <h2 id="support-feedback">Send feedback</h2>
          <form className="support-grid" onSubmit={sendFeedback}>
            <label className="support-field">
              Feedback type
              <select name="category" value={feedback.category} onChange={changeFeedback} disabled={saving} required>
                <option value="">Choose a type</option>
                {Object.entries(feedbackCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="support-field">
              Subject
              <input name="subject" value={feedback.subject} onChange={changeFeedback} disabled={saving}
                maxLength={120} placeholder="Summarise your feedback" required />
            </label>
            <label className="support-field">
              Details
              <textarea name="message" value={feedback.message} onChange={changeFeedback} disabled={saving}
                rows={5} maxLength={4000} placeholder={feedback.category === 'BUG'
                  ? 'Which page were you on, what did you do, and what happened?'
                  : 'Tell us what you would like us to know.'} required />
            </label>
            <p className="support-muted">Please leave out passwords, verification codes, and other sensitive information.</p>
            {error && <p className="support-error" role="alert">{error}</p>}
            <button className="support-button support-button--primary" type="submit" disabled={saving}>
              {saving ? 'Sending…' : 'Send feedback'}
            </button>
          </form>
        </section>
      </div>
      {submitted && <AuthMessage className={recruiter ? undefined : 'auth-message--jobseeker'}
        label="Success" title="Feedback submitted"
        message="Thank you. Your feedback is now available for an administrator to review."
        action={{ label: 'Done', run: () => setSubmitted(false) }} onDismiss={() => setSubmitted(false)} />}
    </div>
  )
}
