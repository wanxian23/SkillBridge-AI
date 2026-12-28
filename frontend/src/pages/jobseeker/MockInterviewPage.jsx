import { useEffect, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import PageHeading from '../../components/jobseeker/PageHeading'
import Button from '../../components/jobseeker/Button'
import Card from '../../components/jobseeker/Card'
import { getMockInterviewFeedback, getMockInterviewQuestion, mockInterviewError } from '../../services/mockInterview'
import { listJobSeekerVacancies } from '../../services/jobSeekerVacancies'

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
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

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
            <label className="js-interview-field">
              Target vacancy
              <select value={selectedVacancyId} onChange={event => setSelectedVacancyId(event.target.value)}
                disabled={vacanciesStatus !== 'ready' || vacancies.length === 0}>
                <option value="">{vacanciesStatus === 'loading' ? 'Loading open vacancies…'
                  : vacanciesStatus === 'error' ? 'Could not load vacancies'
                    : vacancies.length === 0 ? 'No open vacancies available' : 'Choose a vacancy'}</option>
                {vacancies.map(({ vacancy }) => <option key={vacancy.id} value={vacancy.id}>
                  {vacancy.title} · {vacancy.company} · {vacancy.location}
                </option>)}
              </select>
            </label>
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
            <div className="js-interview-mode">
              <span className="js-interview-mode-icon" aria-hidden="true">♫</span>
              <span><strong>Voice interview</strong><small>Speak to the AI interviewer using your microphone.</small></span>
              <span className="js-interview-mode-check" aria-hidden="true">✓</span>
            </div>
            <div className={`js-interview-mic-check${micReady ? ' is-ready' : ''}`}>
              <span className="js-interview-mic-icon" aria-hidden="true">◉</span>
              <span><strong>Microphone check</strong><small>{micReady ? 'Microphone ready' : 'Check your microphone before the session.'}</small></span>
              <Button variant="tint" onClick={checkMicrophone}>{micReady ? 'Ready' : 'Check mic'}</Button>
            </div>
            <p className="js-interview-privacy">You have 90 seconds to answer each question. When time runs out, the interview moves to the next question. Camera is optional; your transcript is used for practice feedback and raw audio is not saved.</p>
            {!speechRecognitionConstructor() && <p className="js-error" role="alert">Voice recognition is not supported in this browser. Open the interview in Chrome or Edge.</p>}
            {cameraEnabled && <div className="js-interview-setup-preview"><video ref={videoRef} autoPlay muted playsInline aria-label="Your camera preview" /></div>}
            {(cameraError || micError || error) && <p className="js-error" role="alert">{cameraError || micError || error}</p>}
            <div className="js-actions js-interview-setup-actions">
              <Button variant="tint" onClick={toggleCamera}>{cameraEnabled ? 'Turn camera off' : 'Camera preview'}</Button>
              <Button onClick={startInterview} disabled={busy || !selectedVacancy || vacanciesStatus !== 'ready' || !micReady || !speechRecognitionConstructor()}>Start interview</Button>
            </div>
          </Card>
          <Card className="js-interview-overview" title="Session overview">
            <ol>
              <li><span>01</span><strong>Listen to AI questions</strong></li>
              <li><span>02</span><strong>Answer using your voice</strong></li>
              <li><span>03</span><strong>Receive score and feedback</strong></li>
            </ol>
            <p>Practice results are private.</p>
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
            <div className="js-interview-progress" role="progressbar" aria-valuemin="0" aria-valuemax={MAX_QUESTIONS}
              aria-valuenow={Math.min(answers.length + 1, MAX_QUESTIONS)}>
              <span style={{ width: `${Math.max(1, Math.min(answers.length + 1, MAX_QUESTIONS)) * 100 / MAX_QUESTIONS}%` }} />
            </div>
          </Card>
          <div className="js-interview-stage">
            <section className="js-interview-tile js-interview-tile--ai">
              <span className="js-interview-tile-label">AI INTERVIEWER</span>
              <span className="js-interview-ai-avatar" aria-hidden="true"><i>AI</i></span>
              <div className={`js-interview-wave${interviewerState === 'AI speaking' ? ' is-active' : ''}`} aria-hidden="true">
                {Array.from({ length: 20 }, (_, index) => <i key={index} style={{ '--wave-index': index }} />)}
              </div>
              <strong>{interviewerState === 'AI speaking' ? 'Speaking' : busy ? 'Preparing question' : 'AI Interviewer'}</strong>
            </section>
            <section className="js-interview-tile js-interview-tile--you">
              <span className="js-interview-tile-label">YOU</span>
              {cameraEnabled
                ? <video ref={videoRef} autoPlay muted playsInline aria-label="Your camera preview" />
                : <span className="js-interview-you-avatar" aria-hidden="true">{profilePhoto ? <img src={profilePhoto} alt="" /> : (fullName.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'YOU')}</span>}
              <div className={`js-interview-wave${recording ? ' is-active' : ''}`} aria-hidden="true">
                {Array.from({ length: 20 }, (_, index) => <i key={index} style={{ '--wave-index': index }} />)}
              </div>
              <strong>{recording ? 'Microphone on' : 'Waiting for your answer'}</strong>
            </section>
          </div>
          <Card className="js-interview-transcript-card" title="Current question and answer">
            <div className="js-interview-transcript" aria-live="polite">
              {question && <div className="js-interview-transcript-current">
                <strong>Question {Math.min(answers.length + 1, MAX_QUESTIONS)}</strong><p>{question}</p>
              </div>}
              <div className="js-interview-voice-answer" aria-live="polite">
                <strong>{recording ? 'Listening to your answer' : 'Voice answer transcript'}</strong>
                <p>{draft || (recording ? 'Speak clearly; your answer will appear here.' : 'Press Start microphone and answer aloud.')}</p>
                <small>{draft.length}/3000</small>
              </div>
            </div>
            {error && <p className="js-error" role="alert">{error}</p>}
            {!question && !busy && error && <Button variant="tint" onClick={() => loadQuestion(answers.length + 1, answers)}>Retry question</Button>}
            {busy && <p role="status" className="js-interview-wait">The interviewer is preparing…</p>}
          </Card>
          <div className="js-interview-controls">
            <span className={`js-interview-timer${secondsLeft <= 15 ? ' is-low' : ''}`} role="timer" aria-label={`${Math.floor(secondsLeft / 60)} minutes ${secondsLeft % 60} seconds remaining`}>
              <small>TIME LEFT</small>{`${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`}
            </span>
            <div className="js-interview-control-buttons">
              <Button variant="tint" onClick={recording ? stopRecording : startRecording} disabled={!question || busy}>
                {recording ? 'Mute mic' : 'Start microphone'}
              </Button>
              <Button variant="tint" onClick={toggleCamera}>{cameraEnabled ? 'Camera off' : 'Camera on'}</Button>
              <Button variant="tint" onClick={finishInterview}>End interview</Button>
              <Button onClick={submitAnswer} disabled={!draft.trim() || !question || busy}>
                {answers.length + 1 >= MAX_QUESTIONS ? 'Finish interview' : 'Next question'}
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
    {includeSummary && <Button variant="tint" onClick={() => setPrintMode('summary')}>Download summary</Button>}
    <Button variant="tint" onClick={() => setPrintMode('script')}>Download interview script</Button>
    {includeSummary && <Button onClick={() => setPrintMode('both')}>Download both</Button>}
  </div>

  const transcript = <Card className="js-interview-final-transcript" title="Session transcript">
    <div className="js-interview-transcript">
      {answers.map((item, index) => <div className="js-interview-transcript-pair" key={`${index}-${item.question}`}>
        <strong>AI interviewer · Question {index + 1}</strong><p>{item.question}</p>
        <strong className="is-you">You</strong><p>{item.answer}</p>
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
      <Card className="js-interview-feedback-card" title="Your interview feedback">
        <div className="js-interview-report-top">
          <section className="js-interview-score">
            <h3>Overall practice score</h3>
            <strong>{result.overallScore}<small>%</small></strong>
            <p>Based on the practice rubric</p>
            <small className="js-interview-not-hiring">Not a hiring decision</small>
          </section>
          <section className="js-interview-criteria">
            <h3>Score breakdown</h3>
            {result.criteria.map((item, index) => <article key={`${item.name}-${index}`}>
              <div><strong>{item.name}</strong><b>{item.score}%</b></div>
              <div className="js-interview-score-track" aria-hidden="true"><span style={{ width: `${item.score}%` }} /></div>
              <p>{item.explanation}</p>
            </article>)}
          </section>
        </div>
        <section className="js-interview-summary"><h3>Session summary</h3><p>{result.summary}</p></section>
        <div className="js-interview-feedback-columns">
          <section><h3>What went well</h3><ul>{result.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
          <section><h3>Try next time</h3><ul>{result.improvements.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
        </div>
        <section className="js-interview-next-practice"><h3>Next practice step</h3><p>{result.nextPractice}</p></section>
        {printActions()}
        <div className="js-actions"><Button onClick={onRestart}>Try again</Button><Button variant="tint" onClick={onRoadmap}>Learning roadmap</Button></div>
      </Card>
      {transcript}
    </div>
  )
}
