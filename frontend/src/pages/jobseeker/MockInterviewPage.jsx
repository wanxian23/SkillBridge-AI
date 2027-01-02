import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Button from '../../components/jobseeker/Button'
import Card from '../../components/jobseeker/Card'
import JobFact from '../../components/jobseeker/JobFact'
import { getMockInterviewFeedback, getMockInterviewQuestion, mockInterviewError } from '../../services/mockInterview'
import { listJobSeekerVacancies } from '../../services/jobSeekerVacancies'
import { interviewCopy } from './mockInterviewCopy'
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

function TargetVacancyPicker({ vacancies, status, selected, onSelect, copy }) {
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
      <label htmlFor={id}>{copy.vacancy}</label>
      <input id={id} role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-activedescendant={open && visible[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
        disabled={!enabled} value={open ? query : selected?.title ?? ''}
        placeholder={status === 'loading' ? copy.loadingVacancies
          : status === 'error' ? copy.vacanciesError
            : enabled ? copy.searchVacancy : copy.noVacancies}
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
        {open && !matches.length && <p role="status">{copy.noMatchingVacancy}</p>}
        {matches.length > visible.length && <p role="status">{copy.showing} {visible.length} {copy.of} {matches.length}. {copy.narrowSearch}</p>}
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
  const [language, setLanguage] = useState('en')
  const copy = interviewCopy(language)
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
  const interviewerStateLabel = ({
    Preparing: copy.preparing,
    'AI speaking': copy.speaking,
    'Listening to you': copy.listening,
    'Question ready': copy.questionReady,
    'Waiting for your answer': copy.waitingAnswer,
    'Preparing follow-up': copy.followUp,
    'Session ended': copy.sessionEnded,
  })[interviewerState] || interviewerState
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
  const questionTokenRef = useRef(0)
  const secondsLeftRef = useRef(ANSWER_TIME_LIMIT_SECONDS)
  const submitAnswerRef = useRef(null)

  useEffect(() => {
    const synthesis = window.speechSynthesis
    if (!synthesis) return undefined
    const updateVoices = () => {
      const prefix = language === 'ms' ? 'ms' : 'en'
      setAvailableVoices(synthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith(prefix)))
    }
    updateVoices()
    synthesis.addEventListener?.('voiceschanged', updateVoices)
    return () => synthesis.removeEventListener?.('voiceschanged', updateVoices)
  }, [language])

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
    questionTokenRef.current += 1
    recognitionRef.current?.stop()
    recognitionRef.current = null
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
      setCameraError(copy.cameraUnavailable)
      return
    }
    try {
      cameraStreamRef.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      setCameraEnabled(true)
    } catch {
      setCameraError(copy.cameraDenied)
    }
  }

  async function checkMicrophone() {
    setMicError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError(copy.micUnavailable)
      return false
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      stream.getTracks().forEach(track => track.stop())
      setMicReady(true)
      return true
    } catch {
      setMicReady(false)
      setMicError(copy.micDenied)
      return false
    }
  }

  function speakQuestion(text, questionToken) {
    if (questionToken !== questionTokenRef.current) return
    window.speechSynthesis?.cancel()
    if (!window.SpeechSynthesisUtterance || !window.speechSynthesis) {
      setInterviewerState('Question ready')
      setAnswerTimerActive(true)
      startRecording(questionToken)
      return
    }
    const voices = window.speechSynthesis.getVoices()
    const localePrefix = language === 'ms' ? 'ms' : 'en'
    const localizedVoice = voices.find(voice => voice.lang.toLowerCase().startsWith(localePrefix))
    const malayFallbackVoice = language === 'ms'
      ? voices.find(voice => voice.lang.toLowerCase().startsWith('id'))
      : null
    const chosenVoice = genderVoices[voicePreference] || localizedVoice || malayFallbackVoice || voices[0]
    setInterviewerState('AI speaking')
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.lang = language === 'ms'
      ? chosenVoice?.lang || 'ms-MY'
      : chosenVoice?.lang || 'en-US'
    if (chosenVoice) utterance.voice = chosenVoice
    utterance.rate = 0.96
    utterance.onend = () => {
      if (questionToken !== questionTokenRef.current) return
      setInterviewerState('Listening to you')
      setAnswerTimerActive(true)
      startRecording(questionToken)
    }
    utterance.onerror = () => {
      if (questionToken !== questionTokenRef.current) return
      setInterviewerState('Question ready')
      setAnswerTimerActive(true)
      startRecording(questionToken)
    }
    window.speechSynthesis.speak(utterance)
  }

  async function loadQuestion(questionNumber, history) {
    const questionToken = ++questionTokenRef.current
    stopActiveRecognition()
    setBusy(true)
    setError('')
    setQuestion('')
    setAnswerTimerActive(false)
    secondsLeftRef.current = ANSWER_TIME_LIMIT_SECONDS
    setSecondsLeft(ANSWER_TIME_LIMIT_SECONDS)
    try {
      const result = await getMockInterviewQuestion({ role, vacancy: vacancyContext, questionNumber, answers: history, language })
      if (questionToken !== questionTokenRef.current) return
      setQuestion(result.question)
      speakQuestion(result.question, questionToken)
      setError('')
    } catch (requestError) {
      if (questionToken === questionTokenRef.current) setError(mockInterviewError(requestError, language))
    } finally {
      if (questionToken === questionTokenRef.current) setBusy(false)
    }
  }

  async function startInterview() {
    if (!selectedVacancy) {
      setError(copy.chooseVacancyError)
      return
    }
    if (!speechRecognitionConstructor()) {
      setError(copy.unsupported)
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

  function startRecording(questionToken = questionTokenRef.current) {
    if (questionToken !== questionTokenRef.current) return
    const SpeechRecognition = speechRecognitionConstructor()
    if (!SpeechRecognition) {
      setError(copy.unsupported)
      return
    }
    setError('')
    const recognition = new SpeechRecognition()
    recognition.lang = language === 'ms' ? 'ms-MY' : 'en-US'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onresult = event => {
      if (recognitionRef.current !== recognition || questionToken !== questionTokenRef.current) return
      const text = Array.from(event.results).map(result => result[0]?.transcript || '').join(' ')
      setDraft(text.trim())
    }
    recognition.onerror = event => {
      if (recognitionRef.current !== recognition || questionToken !== questionTokenRef.current) return
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      setMicReady(false)
      setError(copy.micDenied)
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(copy.recognitionStopped)
      }
      setRecording(false)
    }
    recognition.onstart = () => {
      if (recognitionRef.current !== recognition || questionToken !== questionTokenRef.current) return
      setRecording(true)
      setInterviewerState('Listening to you')
    }
    recognition.onend = () => {
      if (questionToken !== questionTokenRef.current) return
      setRecording(false)
      if (recognitionRef.current === recognition) recognitionRef.current = null
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
      setRecording(true)
      setAnswerTimerActive(true)
    } catch {
      setError(copy.startMicError)
      setRecording(false)
    }
  }

  function stopRecording() {
    stopActiveRecognition()
    setRecording(false)
    setInterviewerState('Waiting for your answer')
  }

  function stopActiveRecognition() {
    const activeRecognition = recognitionRef.current
    recognitionRef.current = null
    activeRecognition?.stop()
  }

  async function createReport(history) {
    questionTokenRef.current += 1
    stopActiveRecognition()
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
      const result = await getMockInterviewFeedback({ role, vacancy: vacancyContext, answers: history, language })
      setReport({ status: 'ready', result })
    } catch (requestError) {
      setReport({ status: 'error', message: mockInterviewError(requestError, language) })
    } finally {
      setBusy(false)
    }
  }

  async function submitAnswer(event, { timeExpired = false } = {}) {
    event?.preventDefault?.()
    const spokenAnswer = draft.trim()
    if ((!spokenAnswer && !timeExpired) || busy || !question) return
    const answer = spokenAnswer || copy.noAnswer
    questionTokenRef.current += 1
    stopActiveRecognition()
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
    questionTokenRef.current += 1
    stopActiveRecognition()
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
      setError(copy.answerRequired)
      setScreen('interview')
    }
  }

  return (
    <div className="js-page js-mock-interview">
      <PageHeading
        title={screen === 'setup' ? copy.title : screen === 'report' ? copy.feedbackTitle : copy.sessionTitle}
        subtitle={screen === 'setup'
          ? copy.setupSubtitle
          : `${role}  |  ${screen === 'report' ? copy.completed : copy.voicePractice}`} />

      {screen === 'setup' && (
        <div className="js-interview-setup-grid">
          <Card className="js-interview-setup-card" title={copy.setupCard}>
            <p className="js-interview-copy">{copy.setupIntro}</p>
            <TargetVacancyPicker vacancies={vacancies} status={vacanciesStatus}
              selected={selectedVacancy?.vacancy} onSelect={setSelectedVacancyId} copy={copy} />
            {vacanciesStatus === 'error' && <div className="js-interview-vacancy-error" role="alert">
              <span>{copy.couldNotLoad}</span>
              <Button variant="tint" onClick={() => setVacanciesAttempt(value => value + 1)}>{copy.tryAgain}</Button>
            </div>}
            {vacanciesStatus === 'ready' && vacancies.length === 0 && <p className="js-interview-copy">
              {copy.noOpenVacancies}
            </p>}
            {selectedVacancy && <div className="js-interview-vacancy-context">
              <strong>{selectedVacancy.vacancy.title}</strong>
              <span>{selectedVacancy.vacancy.company} · {selectedVacancy.vacancy.location}</span>
              {selectedVacancy.skillNames?.length > 0 && <small>{copy.questionsCanCover} {selectedVacancy.skillNames.join(', ')}</small>}
            </div>}
            <label className="js-interview-field js-interview-language-choice">
              {copy.language}
              <select value={language} onChange={event => setLanguage(event.target.value)}>
                <option value="en">{copy.english}</option>
                <option value="ms">{copy.malay}</option>
              </select>
              <small>{copy.languageHint}</small>
              {language === 'ms' && availableVoices.length === 0 && <small role="status">{copy.noMalayVoice}</small>}
            </label>
            <label className="js-interview-field js-interview-voice-choice">
              {copy.voice}
              <select value={voicePreference} onChange={event => setVoicePreference(event.target.value)}>
                <option value="default">{copy.defaultVoice}</option>
                <option value="female" disabled={!genderVoices.female}>{copy.femaleVoice}{genderVoices.female ? ` · ${genderVoices.female.name}` : ` · ${copy.unavailableDevice}`}</option>
                <option value="male" disabled={!genderVoices.male}>{copy.maleVoice}{genderVoices.male ? ` · ${genderVoices.male.name}` : ` · ${copy.unavailableDevice}`}</option>
              </select>
            </label>
            <div className={`js-interview-mic-check${micReady ? ' is-ready' : ''}`}>
              <span className="js-interview-mic-icon" aria-hidden="true">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M6 11v1a6 6 0 0 0 12 0v-1m-6 7v3m-3 0h6" />
                </svg>
              </span>
              <span><strong>{copy.micCheck}</strong><small>{micReady ? copy.micReady : copy.checkMicBefore}</small></span>
              <Button variant="tint" showArrow={false} onClick={checkMicrophone}>{micReady ? copy.checkAgain : copy.checkMic}</Button>
            </div>
            {!speechRecognitionConstructor() && <p className="js-error" role="alert">{copy.unsupported}</p>}
            {cameraEnabled && <div className="js-interview-setup-preview"><video ref={videoRef} autoPlay muted playsInline aria-label={copy.cameraLabel} /></div>}
            {(cameraError || micError || error) && <p className="js-error" role="alert">{cameraError || micError || error}</p>}
            <div className="js-actions js-interview-setup-actions">
              <Button variant="tint" showArrow={false} onClick={toggleCamera}>{cameraEnabled ? copy.cameraOff : copy.cameraPreview}</Button>
              <Button onClick={startInterview} disabled={busy || !selectedVacancy || vacanciesStatus !== 'ready' || !micReady || !speechRecognitionConstructor()}>{copy.startInterview}</Button>
            </div>
          </Card>
          <Card className="js-interview-overview" title={copy.overview}>
            <ol>
              <li><span aria-hidden="true">1</span><div><strong>{copy.overviewListen}</strong><p>{copy.overviewListenText}</p></div></li>
              <li><span aria-hidden="true">2</span><div><strong>{copy.overviewAnswer}</strong><p>{copy.overviewAnswerText}</p></div></li>
              <li><span aria-hidden="true">3</span><div><strong>{copy.overviewFeedback}</strong><p>{copy.overviewFeedbackText}</p></div></li>
            </ol>
            <div className="js-interview-session-facts">
              <JobFact icon="document">{MAX_QUESTIONS} {copy.questions}</JobFact>
              <JobFact icon="clock">{ANSWER_TIME_LIMIT_SECONDS} {copy.secondsPerAnswer}</JobFact>
            </div>
            <p>{copy.privacy}</p>
          </Card>
        </div>
      )}

      {screen === 'interview' && (
        <div className="js-interview-session">
          <Card className="js-interview-progress-card">
            <div className="js-interview-room-top">
              <strong>{copy.question} {Math.min(answers.length + 1, MAX_QUESTIONS)} {copy.ofQuestions} {MAX_QUESTIONS}</strong>
              <span className={`js-interview-state${recording ? ' is-listening' : ''}`}><i />{busy ? copy.preparing : recording ? copy.micOn : interviewerStateLabel}</span>
            </div>
            <div className="js-interview-progress" role="progressbar" aria-label={copy.questionProgress} aria-valuemin="0" aria-valuemax={MAX_QUESTIONS}
              aria-valuenow={Math.min(answers.length + 1, MAX_QUESTIONS)}>
              <span style={{ width: `${Math.max(1, Math.min(answers.length + 1, MAX_QUESTIONS)) * 100 / MAX_QUESTIONS}%` }} />
            </div>
          </Card>
          <Card className="js-interview-transcript-card">
            <div className="js-interview-transcript">
              <section className="js-interview-transcript-current" aria-live="polite">
                <h2>{copy.question} {Math.min(answers.length + 1, MAX_QUESTIONS)}</h2>
                {question && <p>{question}</p>}
                {busy && !question && <p role="status" className="js-interview-wait">{copy.preparingQuestion}</p>}
              </section>
              <section className="js-interview-voice-answer" aria-label={copy.answerTranscript}>
                <div className="js-interview-answer-heading">
                  <h3>{copy.yourAnswer}</h3>
                  <small>{draft.length}/3000</small>
                </div>
                <p aria-live="polite">{draft || (recording ? copy.speakClearly : copy.startMicAnswer)}</p>
              </section>
            </div>
            {error && <p className="js-error" role="alert">{error}</p>}
            {!question && !busy && error && <Button variant="tint" onClick={() => loadQuestion(answers.length + 1, answers)}>{copy.retryQuestion}</Button>}
            {busy && question && <p role="status" className="js-interview-wait">{copy.preparingInterviewer}</p>}
          </Card>
          <div className="js-interview-stage" aria-label="Interview participants" role="group">
            <section className="js-interview-tile js-interview-tile--ai">
              <span className="js-interview-tile-label">{copy.aiInterviewer}</span>
              <span className="js-interview-ai-avatar" aria-hidden="true"><i>AI</i></span>
              <div className={`js-interview-wave${interviewerState === 'AI speaking' ? ' is-active' : ''}`} aria-hidden="true">
                {Array.from({ length: 20 }, (_, index) => <i key={index} style={{ '--wave-index': index }} />)}
              </div>
              <strong>{interviewerState === 'AI speaking' ? copy.speaking : busy ? copy.preparing : copy.ready}</strong>
            </section>
            <section className="js-interview-tile js-interview-tile--you">
              <span className="js-interview-tile-label">{copy.you}</span>
              {cameraEnabled
                ? <video ref={videoRef} autoPlay muted playsInline aria-label={copy.cameraLabel} />
                : <span className="js-interview-you-avatar" aria-hidden="true">{profilePhoto ? <img src={profilePhoto} alt="" /> : (fullName.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'YOU')}</span>}
              <div className={`js-interview-wave${recording ? ' is-active' : ''}`} aria-hidden="true">
                {Array.from({ length: 20 }, (_, index) => <i key={index} style={{ '--wave-index': index }} />)}
              </div>
              <strong>{recording ? copy.micOn : copy.micOff}</strong>
            </section>
          </div>
          <div className="js-interview-controls">
            <span className={`js-interview-timer${secondsLeft <= 15 ? ' is-low' : ''}`} role="timer" aria-label={`${Math.floor(secondsLeft / 60)} minutes ${secondsLeft % 60} seconds remaining`}>
              <small>{copy.timeLeft}</small>{`${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`}
            </span>
            <div className="js-interview-control-buttons">
              <InterviewMediaButton kind="microphone" active={recording} label={recording ? copy.muteMic : copy.startMic}
                onClick={recording ? stopRecording : startRecording} disabled={!question || busy} />
              <InterviewMediaButton kind="camera" active={cameraEnabled} label={cameraEnabled ? copy.cameraOff : copy.cameraOn}
                onClick={toggleCamera} />
              <Button variant="tint" showArrow={false} onClick={finishInterview}>
                <span className="js-interview-action-label js-interview-end-action">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                  {copy.endInterview}
                </span>
              </Button>
              <Button showArrow={false} onClick={submitAnswer} disabled={!draft.trim() || !question || busy}>
                <span className="js-interview-action-label">
                  {answers.length + 1 >= MAX_QUESTIONS ? copy.finishInterview : copy.nextQuestion}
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
        <ReportView report={report} answers={completedAnswers} copy={copy}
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

function ReportView({ report, answers, onRetry, onRestart, onRoadmap, copy }) {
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

  const printActions = (includeSummary = true) => <div className="js-interview-print-actions" aria-label={copy.downloads}>
    {includeSummary && <InterviewDownloadButton onClick={() => setPrintMode('summary')}>{copy.downloadSummary}</InterviewDownloadButton>}
    <InterviewDownloadButton onClick={() => setPrintMode('script')}>{copy.downloadTranscript}</InterviewDownloadButton>
    {includeSummary && <InterviewDownloadButton onClick={() => setPrintMode('both')}>{copy.downloadBoth}</InterviewDownloadButton>}
  </div>

  const transcript = <Card className="js-interview-final-transcript" title={copy.transcript}>
    <div className="js-interview-transcript">
      {answers.map((item, index) => <div className="js-interview-transcript-pair" key={`${index}-${item.question}`}>
        <h3><span className="js-interview-transcript-number">Q{index + 1}</span> {item.question}</h3>
        <div className="js-interview-transcript-answer">
          <strong className="is-you">{copy.yourAnswer}</strong>
          <p>{item.answer}</p>
        </div>
      </div>)}
    </div>
  </Card>
  if (!report || report.status === 'loading') {
    return <div className="js-interview-report js-interview-print-root" data-print-mode={printMode}>
      <Card title={copy.preparingFeedback}><p role="status">{copy.reviewing}</p></Card>
      {transcript}
    </div>
  }
  if (report.status === 'error') {
    return <div className="js-interview-report js-interview-print-root" data-print-mode={printMode}>
      <Card className="js-interview-print-error" title={copy.feedbackErrorTitle}>
        <p className="js-error" role="alert">{report.message || copy.stillAvailable}</p>
        {printActions(false)}
        <div className="js-actions"><Button onClick={onRetry}>{copy.tryAgain}</Button><Button variant="tint" onClick={onRestart}>{copy.startOver}</Button></div>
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
            <h2>{copy.sessionSummary}</h2>
            <p>{result.summary}</p>
          </div>
          <div className="js-interview-score">
            <span>{copy.overallScore}</span>
            <strong>{result.overallScore}<small>%</small></strong>
          </div>
        </Card>
        <Card title={copy.scoreBreakdown} className="js-interview-criteria js-interview-scorecard">
          <div className="js-interview-criteria-list">
            {result.criteria.map((item, index) => <article key={`${item.name}-${index}`}>
              <strong>{{ 'Technical knowledge': copy.technical, Communication: copy.communication,
                'Answer relevance': copy.relevance, 'Structured response': copy.structure }[item.name] || item.name}</strong>
              <div className="js-interview-rubric-score">
                <span className="js-interview-score-track" aria-hidden="true"><span style={{ width: `${item.score}%` }} /></span>
                <b>{item.score}%</b>
              </div>
              <p>{item.explanation}</p>
            </article>)}
          </div>
        </Card>
        <Card title={copy.practicePriorities} className="js-interview-practice-card">
          <div className="js-interview-feedback-columns">
            <section><h3>{copy.wentWell}</h3><ul>{result.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
            <section><h3>{copy.tryNextTime}</h3><ul>{result.improvements.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
          </div>
          <section className="js-interview-next-practice">
            <JobFact icon="book" />
            <div><h3>{copy.nextPracticeStep}</h3><p>{result.nextPractice}</p></div>
          </section>
          <div className="js-actions js-interview-feedback-actions">
            <Button variant="tint" onClick={onRoadmap}>{copy.roadmap}</Button>
            <Button onClick={onRestart}>{copy.tryAgain}</Button>
          </div>
        </Card>
      </div>
      {transcript}
      <Card className="js-interview-download-card" title={copy.downloads}>{printActions()}</Card>
    </div>
  )
}
