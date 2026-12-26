import { useEffect, useId, useRef, useState } from 'react'
import { askApplicantAssistant } from '../../../services/recruiterApplications'

const prompts = [
  'Summarise relevant experience',
  'Explain the vacancy match',
  'Suggest interview questions',
  'Review professional links',
]

function replyText(text) {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, index) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part)
}

function AssistantReply({ answer }) {
  const blocks = []
  for (const line of answer.trim().split(/\r?\n/)) {
    const text = line.trim()
    const previous = blocks.at(-1)
    const heading = text.match(/^#{1,6}\s+(.+)$/)
    const bullet = text.match(/^[-*•]\s+(.+)$/)
    const numbered = text.match(/^\d+[.)]\s+(.+)$/)
    if (!text) {
      if (previous) previous.closed = true
    } else if (heading || /^\*\*[^*]+\*\*:?$/.test(text)) {
      blocks.push({ type: 'heading', text: heading?.[1] ?? text })
    } else if (bullet || numbered) {
      const type = numbered ? 'ol' : 'ul'
      if (previous?.type === type) previous.items.push((numbered ?? bullet)[1])
      else blocks.push({ type, items: [(numbered ?? bullet)[1]] })
    } else if (previous?.type === 'paragraph' && !previous.closed) {
      previous.text += '\n' + text
    } else {
      blocks.push({ type: 'paragraph', text })
    }
  }

  return (
    <div className="hr-app-assistant-reply">
      <div className="hr-app-assistant-reply-label">
        <span className="hr-app-assistant-brand-mark" aria-hidden="true" />
        <span>Query</span>
      </div>
      {blocks.map((block, index) => {
        if (block.type === 'heading') return <h4 key={index}>{replyText(block.text)}</h4>
        if (block.type === 'paragraph') {
          return <p className={index === 0 ? 'hr-app-assistant-summary' : undefined} key={index}>{replyText(block.text)}</p>
        }
        const List = block.type
        return <List key={index}>{block.items.map((item, itemIndex) =>
          <li key={itemIndex}>{replyText(item)}</li>)}</List>
      })}
    </div>
  )
}

export default function ApplicantAssistant({ applicationId, applicant, vacancy }) {
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [hintDismissed, setHintDismissed] = useState(false)
  const [turns, setTurns] = useState([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)
  const body = useRef(null)
  const latestTurn = useRef(null)
  const launcher = useRef(null)
  const close = useRef(null)
  const input = useRef(null)
  const id = useId()

  useEffect(() => {
    if (open) close.current?.focus()
  }, [open])

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    if (open && turns.length && body.current && latestTurn.current) {
      const viewport = body.current
      viewport.scrollTop += latestTurn.current.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 18
    }
  }, [turns, open])

  async function send(event) {
    event.preventDefault()
    const message = question.trim()
    if (!message || request.current) return
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setError('')
    try {
      const { answer } = await askApplicantAssistant(applicationId, message,
        turns.slice(-4).map(turn => turn.question), controller.signal)
      setTurns(current => [...current, { question: message, answer }])
      setQuestion('')
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure.response?.data?.message || 'Could not get an answer. Try again in a moment.')
      }
    } finally {
      if (!controller.signal.aborted) setPending(false)
      request.current = null
    }
  }

  function dismiss() {
    setOpen(false)
    launcher.current?.focus()
  }

  return (
    <>
      <button ref={launcher} className="hr-app-assistant-launcher" type="button" aria-expanded={open}
        aria-label="Query, applicant AI assistant" data-hint-dismissed={hintDismissed}
        onPointerLeave={() => setHintDismissed(false)} onBlur={() => setHintDismissed(false)}
        onKeyDown={event => { if (event.key === 'Escape') setHintDismissed(true) }}
        aria-controls={open ? id : undefined} onClick={() => open ? dismiss() : setOpen(true)}>
        <span className="hr-app-assistant-tooltip" aria-hidden="true">Ask Query</span>
        <span className="hr-app-assistant-launcher-mark" aria-hidden="true">
          <span className="hr-app-assistant-brand-mark" />
        </span>
      </button>
      {open && (
        <aside id={id} className="hr-app-assistant" aria-labelledby={`${id}-title`} onKeyDown={event => {
          if (event.key === 'Escape') { event.stopPropagation(); dismiss() }
        }}>
          <header>
            <div className="hr-app-assistant-heading">
              <h2 id={`${id}-title`}>Query</h2>
              <p>AI assistant for reviewing applications and explaining job matches.</p>
            </div>
            <button ref={close} className="hr-app-assistant-close" type="button" aria-label="Close applicant assistant" onClick={dismiss}>×</button>
          </header>
          <div ref={body} className="hr-app-assistant-body">
            <div className="hr-app-assistant-context">
            <strong>{applicant}</strong>
            <p>{vacancy}</p>
            </div>
            <div className="hr-app-assistant-prompts">
              <h3>Suggested questions</h3>
              <p>Choose a prompt or write your own question about this application.</p>
              <div className="hr-app-assistant-prompt-grid">
                {prompts.map(prompt => <button type="button" key={prompt} disabled={pending} onClick={() => {
                  setQuestion(prompt)
                  input.current?.focus()
                }}>{prompt}</button>)}
              </div>
            </div>
            <div className="hr-app-assistant-thread" role="log" aria-label="Conversation">
              {turns.map((turn, index) => (
                <div className="hr-app-assistant-turn" key={index} ref={index === turns.length - 1 ? latestTurn : undefined}>
                  <p className="hr-app-assistant-question">{turn.question}</p>
                  <AssistantReply answer={turn.answer} />
                </div>
              ))}
            </div>
          </div>
          <form className="hr-app-assistant-compose" onSubmit={send}>
            <label htmlFor={`${id}-question`}>Ask about this application</label>
            <div>
              <input id={`${id}-question`} ref={input} value={question} readOnly={pending} maxLength={1000} onChange={event => setQuestion(event.target.value)}
                placeholder="Type a job-related question…" aria-describedby={`${id}-availability`} />
              <button type="submit" disabled={pending || !question.trim()}>Send</button>
            </div>
            <p id={`${id}-availability`} className="hr-app-assistant-note" role="status">
              {pending ? 'Reviewing the application…' : 'Answers use application details, the submitted resume, and vacancy-match evidence.'}
            </p>
            {error && <p role="alert" className="hr-app-assistant-error">{error}</p>}
          </form>
        </aside>
      )}
    </>
  )
}
