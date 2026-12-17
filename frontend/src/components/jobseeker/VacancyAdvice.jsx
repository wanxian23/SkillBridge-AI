import { useEffect, useRef, useState } from 'react'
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
          <section className="js-vacancy-category js-vacancy-ai-advice">
            <div className="js-vacancy-category-heading"><h3>{heading}</h3></div>
            <p>{advice.content.summary}</p>
            {advice.content.steps.length > 0 && (
              <dl className="js-vacancy-ai-steps">
                {advice.content.steps.map((step, index) => (
                  <div key={index}>
                    <dt>{step.skill}</dt>
                    <dd>
                      <div>
                        <strong>Practice</strong>
                        <p>{step.instruction}</p>
                      </div>
                      {step.evidence && (
                        <div>
                          <strong>Evidence to save</strong>
                          <p>{step.evidence}</p>
                        </div>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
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
