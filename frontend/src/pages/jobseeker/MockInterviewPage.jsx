import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Button from '../../components/jobseeker/Button'
import Card from '../../components/jobseeker/Card'
import JobFact from '../../components/jobseeker/JobFact'
import { getMockInterviewFeedback, getMockInterviewQuestion, mockInterviewError } from '../../services/mockInterview'
import { listJobSeekerVacancies } from '../../services/jobSeekerVacancies'
import '../../styles/jobseeker/MockInterview.css'

const MAX_QUESTIONS = 5
const ANSWER_TIME_LIMIT_SECONDS = 90

function speechRecognitionConstructor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition
}

function voiceGender(voice) {
  const name = voice.name.toLowerCase()
  if (/\b(female|zira|hazel|susan|jenny|aria|samantha|victoria|karen|sara|libby|sonia|natasha|eva|joanna)\b/.test(name)) return 'female'
  if (/\b(male|david|mark|guy|daniel|alex|fred|george|ryan|thomas|james|christopher|matthew|richard)\b/.test(name)) return 'male'
  return ''
}

function TargetVacancyPicker({ vacancies, status, selected, onSelect }) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = open ? vacancies.filter(({ vacancy }) => {
    const searchable = [vacancy.title, vacancy.company, vacancy.location].join(' ').toLowerCase()
    return terms.every(term => searchable.includes(term))
  }) : []
  const visible = matches.slice(0, 50)
  const enabled = status === 'ready' && vacancies.length > 0

  function close() {
    setOpen(false)
    setQuery('')
    setActiveIndex(-1)
  }

  function select(vacancyId) {
    onSelect(vacancyId)
    close()
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      close()
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      if (!open) setActiveIndex(event.key === 'ArrowDown' ? 0 : Math.min(vacancies.length, 50) - 1)
      else if (visible.length) {
        setActiveIndex(event.key === 'ArrowDown'
          ? Math.min(activeIndex + 1, visible.length - 1)
          : activeIndex < 0 ? visible.length - 1 : Math.max(0, activeIndex - 1))
      }
    }
    if (event.key === 'Enter' && open && visible[activeIndex]) {
      event.preventDefault()
      select(visible[activeIndex].vacancy.id)
    }
  }

  return (
    <div className="js-interview-field js-interview-vacancy-picker">
      <label htmlFor={id}>Target vacancy</label>
      <input id={id} role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-activedescendant={open && visible[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
        disabled={!enabled} value={open ? query : selected?.title ?? ''}
        placeholder={status === 'loading' ? 'Loading open vacancies…'
          : status === 'error' ? 'Could not load vacancies'
            : enabled ? 'Search by title, company, or location' : 'No open vacancies available'}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={close}
        onChange={event => { setQuery(event.target.value); setActiveIndex(-1); setOpen(true) }}
        onKeyDown={handleKeyDown}
      />
      <div className="js-interview-vacancy-menu" hidden={!open}>
        <ul id={`${id}-options`} role="listbox" aria-label="Open vacancies">
          {visible.map(({ vacancy }, index) => (
            <li key={vacancy.id} id={`${id}-option-${index}`} role="option"
              aria-selected={vacancy.id === selected?.id} data-active={index === activeIndex}
              ref={index === activeIndex ? option => option?.scrollIntoView({ block: 'nearest' }) : undefined}
              onMouseDown={event => event.preventDefault()} onClick={() => select(vacancy.id)}>
              <strong>{vacancy.title}</strong>
              <span>{[vacancy.company, vacancy.location].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ul>
        {open && !matches.length && <p role="status">No matching vacancies.</p>}
        {matches.length > visible.length && <p role="status">Showing {visible.length} of {matches.length}. Narrow your search to see more.</p>}
      </div>
    </div>
  )
}

export default function MockInterviewPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedVacancyId = searchParams.get('vacancyId') || ''
  const { fullName = '', profilePhoto = '' } = useOutletContext() || {}
  const [screen, setScreen] = useState('setup')
  const [vacancies, setVacancies] = useState([])
  const [vacanciesStatus, setVacanciesStatus] = useState('loading')
  const [vacanciesAttempt, setVacanciesAttempt] = useState(0)
  const [selectedVacancyId, setSelectedVacancyId] = useState(requestedVacancyId)
  const [micReady, setMicReady] = useState(false)
  const [micError, setMicError] = useState('')
  const [availableVoices, setAvailableVoices] = useState([])
  const [voicePreference, setVoicePreference] = useState('default')
  const [cameraEnabled, setCameraEnabled] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [question, setQuestion] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(ANSWER_TIME_LIMIT_SECONDS)
  const [answerTimerActive, setAnswerTimerActive] = useState(false)
  const [answers, setAnswers] = useState([])
  const [completedAnswers, setCompletedAnswers] = useState([])
  const [draft, setDraft] = useState('')
  const [recording, setRecording] = useState(false)
  const [interviewerState, setInterviewerState] = useState('Preparing')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState(null)
  const selectedVacancy = vacancies.find(({ vacancy }) => vacancy.id === selectedVacancyId)
  const genderVoices = {
    female: availableVoices.find(voice => voiceGender(voice) === 'female'),
    male: availableVoices.find(voice => voiceGender(voice) === 'male'),
  }
  const role = selectedVacancy?.vacancy.title || ''
  const vacancyContext = selectedVacancy ? {
    title: selectedVacancy.vacancy.title,
    company: selectedVacancy.vacancy.company,
    location: selectedVacancy.vacancy.location,
    employmentType: selectedVacancy.vacancy.employmentType,
    experienceType: selectedVacancy.vacancy.experienceType,
    requiredSkills: selectedVacancy.skillNames || [],
  } : null
  const videoRef = useRef(null)
  const cameraStreamRef = useRef(null)
  const recognitionRef = useRef(null)
  const secondsLeftRef = useRef(ANSWER_TIME_LIMIT_SECONDS)
  const submitAnswerRef = useRef(null)

  useEffect(() => {
    const synthesis = window.speechSynthesis
    if (!synthesis) return undefined
    const updateVoices = () => {
      setAvailableVoices(synthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith('en')))
    }
    updateVoices()
    synthesis.addEventListener?.('voiceschanged', updateVoices)
    return () => synthesis.removeEventListener?.('voiceschanged', updateVoices)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setVacanciesStatus('loading')
    listJobSeekerVacancies(controller.signal).then((jobs) => {
      if (controller.signal.aborted) return
      setVacancies(jobs)
      setSelectedVacancyId(current => jobs.some(({ vacancy }) => vacancy.id === current) ? current
        : jobs.some(({ vacancy }) => vacancy.id === requestedVacancyId) ? requestedVacancyId
          : jobs[0]?.vacancy.id || '')
      setVacanciesStatus('ready')
    }, () => {
      if (!controller.signal.aborted) setVacanciesStatus('error')
    })
    return () => controller.abort()
  }, [vacanciesAttempt, requestedVacancyId])

  useEffect(() => {
    if (cameraEnabled && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current
    }
  }, [cameraEnabled, screen])

  useEffect(() => {
    if (screen !== 'interview' || !question || busy || !answerTimerActive) return undefined
    const interval = window.setInterval(() => {
      const next = Math.max(0, secondsLeftRef.current - 1)
      secondsLeftRef.current = next
      setSecondsLeft(next)
      if (next === 0) {
        window.clearInterval(interval)
        setAnswerTimerActive(false)
        submitAnswerRef.current?.(null, { timeExpired: true })
      }
    }, 1000)
    return () => window.clearInterval(interval)
  }, [screen, question, busy, answerTimerActive])

  useEffect(() => () => {
    recognitionRef.current?.stop()
    window.speechSynthesis?.cancel()
    cameraStreamRef.current?.getTracks().forEach(track => track.stop())
  }, [])

  async function toggleCamera() {
    setCameraError('')
    if (cameraEnabled) {
      cameraStreamRef.current?.getTracks().forEach(track => track.stop())
      cameraStreamRef.current = null
      setCameraEnabled(false)
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera preview is not available in this browser.')
      return
    }
    try {
      cameraStreamRef.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      setCameraEnabled(true)
    } catch {
      setCameraError('Camera access was not allowed. You can continue the interview without video.')
    }
  }

  async function checkMicrophone() {
    setMicError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone access is unavailable in this browser. Use a browser with microphone support to continue.')
      return false
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      stream.getTracks().forEach(track => track.stop())
      setMicReady(true)
      return true
    } catch {
      setMicReady(false)
      setMicError('Microphone access was not allowed. Check browser permissions, then try again.')
      return false
    }
  }

  function speakQuestion(text) {
    window.speechSynthesis?.cancel()
    if (!window.SpeechSynthesisUtterance || !window.speechSynthesis) {
      setInterviewerState('Question ready')
      setAnswerTimerActive(true)
      return
    }
    setInterviewerState('AI speaking')
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    const chosenVoice = genderVoices[voicePreference]
    if (chosenVoice) utterance.voice = chosenVoice
    utterance.rate = 0.96
    utterance.onend = () => {
      setInterviewerState('Listening to you')
      setAnswerTimerActive(true)
      startRecording()
    }
    utterance.onerror = () => {
      setInterviewerState('Question ready')
      setAnswerTimerActive(true)
    }
    window.speechSynthesis.speak(utterance)
  }

  async function loadQuestion(questionNumber, history) {
    setBusy(true)
    setError('')
    setQuestion('')
    setAnswerTimerActive(false)
    secondsLeftRef.current = ANSWER_TIME_LIMIT_SECONDS
    setSecondsLeft(ANSWER_TIME_LIMIT_SECONDS)
    try {
      const result = await getMockInterviewQuestion({ role, vacancy: vacancyContext, questionNumber, answers: history })
      setQuestion(result.question)
      speakQuestion(result.question)
      setError('')
    } catch (requestError) {
      setError(mockInterviewError(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function startInterview() {
    if (!selectedVacancy) {
      setError('Choose an open vacancy before starting your practice interview.')
      return
    }
    if (!speechRecognitionConstructor()) {
      setError('Voice recognition is not supported in this browser. Open the interview in Chrome or Edge.')
      return
    }
    if (!micReady) {
      const ready = await checkMicrophone()
      if (!ready) return
    }
    setAnswers([])
    setDraft('')
    setReport(null)
    setScreen('interview')
    await loadQuestion(1, [])
  }

  function startRecording() {
    const SpeechRecognition = speechRecognitionConstructor()
    if (!SpeechRecognition) {
      setError('Voice recognition is not supported in this browser. Open the interview in Chrome or Edge.')
      return
    }
    setError('')
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onresult = event => {
      const text = Array.from(event.results).map(result => result[0]?.transcript || '').join(' ')
      setDraft(text.trim())
    }
    recognition.onerror = event => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      setMicReady(false)
      setError('Microphone access was not allowed. Allow it in your browser settings, then try again.')
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError('Voice recognition stopped. Start the microphone and try your answer again.')
      }
      setRecording(false)
    }
    recognition.onstart = () => {
      setRecording(true)
      setInterviewerState('Listening to you')
    }
    recognition.onend = () => {
      setRecording(false)
      if (recognitionRef.current === recognition) recognitionRef.current = null
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
      setRecording(true)
      setAnswerTimerActive(true)
    } catch {
      setError('The microphone could not start. Check browser permissions and try again.')
      setRecording(false)
    }
  }

  function stopRecording() {
    recognitionRef.current?.stop()
    setRecording(false)
    setInterviewerState('Waiting for your answer')
  }

  async function createReport(history) {
    recognitionRef.current?.stop()
    window.speechSynthesis?.cancel()
    cameraStreamRef.current?.getTracks().forEach(track => track.stop())
    cameraStreamRef.current = null
    setCameraEnabled(false)
    setRecording(false)
    setInterviewerState('Session ended')
    setCompletedAnswers(history)
    setBusy(true)
    setError('')
    setReport({ status: 'loading' })
    setScreen('report')
    try {
      const result = await getMockInterviewFeedback({ role, vacancy: vacancyContext, answers: history })
      setReport({ status: 'ready', result })
    } catch (requestError) {
      setReport({ status: 'error', message: mockInterviewError(requestError) })
    } finally {
      setBusy(false)
    }
  }

  async function submitAnswer(event, { timeExpired = false } = {}) {
    event?.preventDefault?.()
    const spokenAnswer = draft.trim()
    if ((!spokenAnswer && !timeExpired) || busy || !question) return
    const answer = spokenAnswer || 'No answer was recorded before the time limit.'
    recognitionRef.current?.stop()
    window.speechSynthesis?.cancel()
    setRecording(false)
    setAnswerTimerActive(false)
    setInterviewerState('Preparing follow-up')
    const history = [...answers, { question, answer }]
    setAnswers(history)
    setDraft('')
    if (history.length >= MAX_QUESTIONS) {
      await createReport(history)
      return
    }
    await loadQuestion(history.length + 1, history)
  }

  submitAnswerRef.current = submitAnswer

  function restart() {
    recognitionRef.current?.stop()
    window.speechSynthesis?.cancel()
    cameraStreamRef.current?.getTracks().forEach(track => track.stop())
    cameraStreamRef.current = null
    setCameraEnabled(false)
    setScreen('setup')
    setQuestion('')
    setAnswers([])
    setCompletedAnswers([])
    setDraft('')
    setError('')
    setReport(null)
    setRecording(false)
    setInterviewerState('Preparing')
  }

  function finishInterview() {
    const finalAnswer = draft.trim()
    const history = finalAnswer && question
      ? [...answers, { question, answer: finalAnswer }]
      : answers
    setAnswers(history)
    setDraft('')
    setAnswerTimerActive(false)
    if (history.length > 0) createReport(history)
    else {
      setError('Answer at least one question before finishing the interview.')
      setScreen('interview')
    }
  }

  return (
    <div className="js-page js-mock-interview">
      <PageHeading
        title={screen === 'setup' ? 'AI Mock Interview' : screen === 'report' ? 'Interview feedback' : 'Interview session'}
        subtitle={screen === 'setup'
          ? 'Practise speaking with an AI interviewer for a selected role.'
          : `${role}  |  ${screen === 'report' ? 'Voice practice completed' : 'Voice practice'}`} />

      {screen === 'setup' && (
        <div className="js-interview-setup-grid">
          <Card className="js-interview-setup-card" title="Set up your interview">
            <p className="js-interview-copy">Choose an open vacancy. Questions will focus on its role and required skills.</p>
            <TargetVacancyPicker vacancies={vacancies} status={vacanciesStatus}
              selected={selectedVacancy?.vacancy} onSelect={setSelectedVacancyId} />
            {vacanciesStatus === 'error' && <div className="js-interview-vacancy-error" role="alert">
              <span>Could not load open vacancies.</span>
              <Button variant="tint" onClick={() => setVacanciesAttempt(value => value + 1)}>Try again</Button>
            </div>}
            {vacanciesStatus === 'ready' && vacancies.length === 0 && <p className="js-interview-copy">
              There are no open vacancies to practise for yet. Check back after an employer publishes a vacancy.
            </p>}
            {selectedVacancy && <div className="js-interview-vacancy-context">
              <strong>{selectedVacancy.vacancy.title}</strong>
              <span>{selectedVacancy.vacancy.company} · {selectedVacancy.vacancy.location}</span>
              {selectedVacancy.skillNames?.length > 0 && <small>Questions can cover: {selectedVacancy.skillNames.join(', ')}</small>}
            </div>}
            <label className="js-interview-field js-interview-voice-choice">
              Interviewer voice
              <select value={voicePreference} onChange={event => setVoicePreference(event.target.value)}>
                <option value="default">Default voice</option>
                <option value="female" disabled={!genderVoices.female}>Female voice{genderVoices.female ? ` · ${genderVoices.female.name}` : ' · unavailable on this device'}</option>
                <option value="male" disabled={!genderVoices.male}>Male voice{genderVoices.male ? ` · ${genderVoices.male.name}` : ' · unavailable on this device'}</option>
              </select>
            </label>
            <div className={`js-interview-mic-check${micReady ? ' is-ready' : ''}`}>
              <span className="js-interview-mic-icon" aria-hidden="true">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M6 11v1a6 6 0 0 0 12 0v-1m-6 7v3m-3 0h6" />
                </svg>
              </span>
              <span><strong>Microphone check</strong><small>{micReady ? 'Microphone ready' : 'Check your microphone before the session.'}</small></span>
              <Button variant="tint" showArrow={false} onClick={checkMicrophone}>{micReady ? 'Check again' : 'Check mic'}</Button>
            </div>
            {!speechRecognitionConstructor() && <p className="js-error" role="alert">Voice recognition is not supported in this browser. Open the interview in Chrome or Edge.</p>}
            {cameraEnabled && <div className="js-interview-setup-preview"><video ref={videoRef} autoPlay muted playsInline aria-label="Your camera preview" /></div>}
            {(cameraError || micError || error) && <p className="js-error" role="alert">{cameraError || micError || error}</p>}
            <div className="js-actions js-interview-setup-actions">
              <Button variant="tint" showArrow={false} onClick={toggleCamera}>{cameraEnabled ? 'Turn camera off' : 'Camera preview'}</Button>
              <Button onClick={startInterview} disabled={busy || !selectedVacancy || vacanciesStatus !== 'ready' || !micReady || !speechRecognitionConstructor()}>Start interview</Button>
            </div>
          </Card>
          <Card className="js-interview-overview" title="Session overview">
            <ol>
              <li><span aria-hidden="true">1</span><div><strong>Listen to each question</strong><p>The AI interviewer asks questions about your selected vacancy.</p></div></li>
              <li><span aria-hidden="true">2</span><div><strong>Answer aloud</strong><p>The interview advances when your time runs out.</p></div></li>
              <li><span aria-hidden="true">3</span><div><strong>Review your feedback</strong><p>See your score, strengths, and what to practise next.</p></div></li>
            </ol>
            <div className="js-interview-session-facts">
              <JobFact icon="document">{MAX_QUESTIONS} questions</JobFact>
              <JobFact icon="clock">{ANSWER_TIME_LIMIT_SECONDS} seconds per answer</JobFact>
            </div>
            <p>Camera use is optional. Your practice results are private, and raw audio is not saved. Your transcript is used to generate your feedback.</p>
          </Card>
        </div>
      )}

      {screen === 'interview' && (
        <div className="js-interview-session">
          <Card className="js-interview-progress-card">
            <div className="js-interview-room-top">
              <strong>Question {Math.min(answers.length + 1, MAX_QUESTIONS)} of {MAX_QUESTIONS}</strong>
              <span className={`js-interview-state${recording ? ' is-listening' : ''}`}><i />{busy ? 'AI preparing' : recording ? 'Listening to you' : interviewerState}</span>
            </div>
            <div className="js-interview-progress" role="progressbar" aria-label="Question progress" aria-valuemin="0" aria-valuemax={MAX_QUESTIONS}
              aria-valuenow={Math.min(answers.length + 1, MAX_QUESTIONS)}>
              <span style={{ width: `${Math.max(1, Math.min(answers.length + 1, MAX_QUESTIONS)) * 100 / MAX_QUESTIONS}%` }} />
            </div>
          </Card>
          <Card className="js-interview-transcript-card">
            <div className="js-interview-transcript">
              <section className="js-interview-transcript-current" aria-live="polite">
                <h2>Question {Math.min(answers.length + 1, MAX_QUESTIONS)}</h2>
                {question && <p>{question}</p>}
                {busy && !question && <p role="status" className="js-interview-wait">Preparing your question…</p>}
              </section>
              <section className="js-interview-voice-answer" aria-label="Answer transcript">
                <div className="js-interview-answer-heading">
                  <h3>Your answer</h3>
                  <small>{draft.length}/3000</small>
                </div>
                <p aria-live="polite">{draft || (recording ? 'Speak clearly; your answer will appear here.' : 'Select the microphone icon and answer aloud.')}</p>
              </section>
            </div>
            {error && <p className="js-error" role="alert">{error}</p>}
            {!question && !busy && error && <Button variant="tint" onClick={() => loadQuestion(answers.length + 1, answers)}>Retry question</Button>}
            {busy && question && <p role="status" className="js-interview-wait">The interviewer is preparing…</p>}
          </Card>
          <div className="js-interview-stage" aria-label="Interview participants" role="group">
            <section className="js-interview-tile js-interview-tile--ai">
              <span className="js-interview-tile-label">AI interviewer</span>
              <span className="js-interview-ai-avatar" aria-hidden="true"><i>AI</i></span>
              <div className={`js-interview-wave${interviewerState === 'AI speaking' ? ' is-active' : ''}`} aria-hidden="true">
                {Array.from({ length: 20 }, (_, index) => <i key={index} style={{ '--wave-index': index }} />)}
              </div>
              <strong>{interviewerState === 'AI speaking' ? 'Speaking' : busy ? 'Preparing question' : 'Ready'}</strong>
            </section>
            <section className="js-interview-tile js-interview-tile--you">
              <span className="js-interview-tile-label">You</span>
              {cameraEnabled
                ? <video ref={videoRef} autoPlay muted playsInline aria-label="Your camera preview" />
                : <span className="js-interview-you-avatar" aria-hidden="true">{profilePhoto ? <img src={profilePhoto} alt="" /> : (fullName.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'YOU')}</span>}
              <div className={`js-interview-wave${recording ? ' is-active' : ''}`} aria-hidden="true">
                {Array.from({ length: 20 }, (_, index) => <i key={index} style={{ '--wave-index': index }} />)}
              </div>
              <strong>{recording ? 'Microphone on' : 'Microphone off'}</strong>
            </section>
          </div>
          <div className="js-interview-controls">
            <span className={`js-interview-timer${secondsLeft <= 15 ? ' is-low' : ''}`} role="timer" aria-label={`${Math.floor(secondsLeft / 60)} minutes ${secondsLeft % 60} seconds remaining`}>
              <small>Time left</small>{`${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`}
            </span>
            <div className="js-interview-control-buttons">
              <InterviewMediaButton kind="microphone" active={recording} label={recording ? 'Mute microphone' : 'Start microphone'}
                onClick={recording ? stopRecording : startRecording} disabled={!question || busy} />
              <InterviewMediaButton kind="camera" active={cameraEnabled} label={cameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                onClick={toggleCamera} />
              <Button variant="tint" showArrow={false} onClick={finishInterview}>
                <span className="js-interview-action-label js-interview-end-action">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                  End interview
                </span>
              </Button>
              <Button showArrow={false} onClick={submitAnswer} disabled={!draft.trim() || !question || busy}>
                <span className="js-interview-action-label">
                  {answers.length + 1 >= MAX_QUESTIONS ? 'Finish interview' : 'Next question'}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {answers.length + 1 >= MAX_QUESTIONS
                      ? <path d="m5 12 4 4L19 6" />
                      : <path d="M5 12h14m-6-6 6 6-6 6" />}
                  </svg>
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {screen === 'report' && (
        <ReportView report={report} answers={completedAnswers}
          onRetry={() => createReport(completedAnswers)} onRestart={restart}
          onRoadmap={() => navigate('/jobseeker/learning-roadmap')} />
      )}
    </div>
  )
}

function InterviewMediaButton({ kind, active, label, onClick, disabled }) {
  return (
    <span className="js-interview-media-control">
      <button type="button" className="js-button js-button--tint js-interview-media-button"
        aria-label={label} data-active={active} disabled={disabled} onClick={onClick}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {kind === 'microphone'
            ? <path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V6zm-3 5a6 6 0 0 0 12 0m-6 6v4m-3 0h6" />
            : <path d="M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zm12 4 6-4v12l-6-4" />}
          {!active && <path d="M3 3l18 18" />}
        </svg>
      </button>
      <span className="js-interview-media-hint" aria-hidden="true">{label}</span>
    </span>
  )
}

function InterviewDownloadButton({ children, onClick }) {
  return (
    <Button variant="tint" showArrow={false} onClick={onClick}>
      <span className="js-interview-action-label">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
        </svg>
        {children}
      </span>
    </Button>
  )
}

function ReportView({ report, answers, onRetry, onRestart, onRoadmap }) {
  const [printMode, setPrintMode] = useState('')
  useEffect(() => {
    if (!printMode) return undefined
    const onAfterPrint = () => setPrintMode('')
    window.addEventListener('afterprint', onAfterPrint)
    const printTimer = window.setTimeout(() => window.print(), 80)
    return () => {
      window.clearTimeout(printTimer)
      window.removeEventListener('afterprint', onAfterPrint)
    }
  }, [printMode])

  const printActions = (includeSummary = true) => <div className="js-interview-print-actions" aria-label="Download interview results">
    {includeSummary && <InterviewDownloadButton onClick={() => setPrintMode('summary')}>Download summary</InterviewDownloadButton>}
    <InterviewDownloadButton onClick={() => setPrintMode('script')}>Download transcript</InterviewDownloadButton>
    {includeSummary && <InterviewDownloadButton onClick={() => setPrintMode('both')}>Download both</InterviewDownloadButton>}
  </div>

  const transcript = <Card className="js-interview-final-transcript" title="Session transcript">
    <div className="js-interview-transcript">
      {answers.map((item, index) => <div className="js-interview-transcript-pair" key={`${index}-${item.question}`}>
        <h3><span className="js-interview-transcript-number">Q{index + 1}</span> {item.question}</h3>
        <div className="js-interview-transcript-answer">
          <strong className="is-you">Your answer</strong>
          <p>{item.answer}</p>
        </div>
      </div>)}
    </div>
  </Card>
  if (!report || report.status === 'loading') {
    return <div className="js-interview-report js-interview-print-root" data-print-mode={printMode}>
      <Card title="Preparing your feedback"><p role="status">Reviewing your answers and preparing your session summary…</p></Card>
      {transcript}
    </div>
  }
  if (report.status === 'error') {
    return <div className="js-interview-report js-interview-print-root" data-print-mode={printMode}>
      <Card className="js-interview-print-error" title="Feedback could not be loaded">
        <p className="js-error" role="alert">{report.message || 'Your answers are still in this session. Try generating the feedback again.'}</p>
        {printActions(false)}
        <div className="js-actions"><Button onClick={onRetry}>Try again</Button><Button variant="tint" onClick={onRestart}>Start over</Button></div>
      </Card>
      {transcript}
    </div>
  }
  const result = report.result
  return (
    <div className="js-interview-report js-interview-print-root" data-print-mode={printMode}>
      <div className="js-interview-feedback-card">
        <Card className="js-interview-report-overview">
          <div className="js-interview-summary">
            <h2>Session summary</h2>
            <p>{result.summary}</p>
          </div>
          <div className="js-interview-score">
            <span>Overall practice score</span>
            <strong>{result.overallScore}<small>%</small></strong>
          </div>
        </Card>
        <Card title="Score breakdown" className="js-interview-criteria js-interview-scorecard">
          <div className="js-interview-criteria-list">
            {result.criteria.map((item, index) => <article key={`${item.name}-${index}`}>
              <strong>{item.name}</strong>
              <div className="js-interview-rubric-score">
                <span className="js-interview-score-track" aria-hidden="true"><span style={{ width: `${item.score}%` }} /></span>
                <b>{item.score}%</b>
              </div>
              <p>{item.explanation}</p>
            </article>)}
          </div>
        </Card>
        <Card title="Practice priorities" className="js-interview-practice-card">
          <div className="js-interview-feedback-columns">
            <section><h3>What went well</h3><ul>{result.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
            <section><h3>Try next time</h3><ul>{result.improvements.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
          </div>
          <section className="js-interview-next-practice">
            <JobFact icon="book" />
            <div><h3>Next practice step</h3><p>{result.nextPractice}</p></div>
          </section>
          <div className="js-actions js-interview-feedback-actions">
            <Button variant="tint" onClick={onRoadmap}>Learning roadmap</Button>
            <Button onClick={onRestart}>Try again</Button>
          </div>
        </Card>
      </div>
      {transcript}
      <Card className="js-interview-download-card" title="Downloads">{printActions()}</Card>
    </div>
  )
}
