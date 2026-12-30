import { useEffect, useRef, useState } from 'react'
import sparkIcon from '../../assets/jobseeker/spark.svg'
import Button from './Button'
import { generateVacancyAdvice } from '../../services/jobSeekerVacancies'

export default function VacancyAdvice({
  jobId, actionLabel = 'Generate AI advice', heading = 'AI-generated advice',
}) {
  const [advice, setAdvice] = useState({ status: 'idle' })
  const request = useRef(null)

  useEffect(() => () => request.current?.abort(), [])

  async function generate() {
    const controller = new AbortController()
    request.current = controller
    setAdvice({ status: 'loading' })
    try {
      const content = await generateVacancyAdvice(jobId, controller.signal)
      if (!controller.signal.aborted) setAdvice({ status: 'ready', content })
    } catch {
      if (!controller.signal.aborted) setAdvice({ status: 'error' })
    }
  }

  return (
    <>
      <div aria-live="polite">
        {advice.status === 'loading' && <p>Analysing your match…</p>}
        {advice.status === 'error' && <p>AI advice is unavailable. You can still use the analysis above or try again.</p>}
        {advice.status === 'ready' && (
          <section className="js-gap-advice">
            <header className="js-gap-advice-summary">
              <span className="js-gap-advice-icon" aria-hidden="true"
                style={{ '--advice-icon': `url("${sparkIcon}")` }} />
              <div>
                <h3>{heading}</h3>
                <p>{advice.content.summary}</p>
              </div>
            </header>
            {advice.content.steps.length > 0 && (
              <ul className="js-gap-advice-steps" aria-label="Advice by skill">
                {advice.content.steps.map((step, index) => (
                  <li key={index}>
                    <h4>{step.skill}</h4>
                    <dl className="js-gap-advice-instructions">
                      <div>
                        <dt>What to practise</dt>
                        <dd>{step.instruction}</dd>
                      </div>
                      {step.evidence && (
                        <div>
                          <dt>Evidence to save</dt>
                          <dd>{step.evidence}</dd>
                        </div>
                      )}
                    </dl>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
      {(advice.status === 'idle' || advice.status === 'error') && (
        <Button variant="tint" onClick={generate}>
          {advice.status === 'error' ? 'Try again' : actionLabel}
        </Button>
      )}
    </>
  )
}
