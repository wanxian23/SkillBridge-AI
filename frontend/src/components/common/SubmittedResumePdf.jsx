import { useEffect, useState } from 'react'
import api from '../../services/api'
import '../../styles/submitted-resume-pdf.css'

export default function SubmittedResumePdf({ endpoint, filename, actionClassName, children }) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({})

  useEffect(() => {
    const controller = new AbortController()
    let url
    api.get(endpoint, { withCredentials: true, responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        if (data.type !== 'application/pdf' || !data.size) throw new Error('No PDF returned')
        url = URL.createObjectURL(data)
        setResult({ url })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ error: true })
      })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [endpoint, attempt])

  return (
    <div className="submitted-resume-pdf">
      <div className="submitted-resume-pdf__actions">
        {result.url && <a className={actionClassName} href={result.url} download={`${filename}.pdf`}>Download PDF</a>}
        {children}
      </div>
      {result.url ? <iframe src={result.url} title="Submitted resume PDF" />
        : result.error ? <div role="alert" className="submitted-resume-pdf__error">
          <p>Could not load the submitted PDF.</p>
          <button className={actionClassName} type="button" onClick={() => {
            setResult({})
            setAttempt(previous => previous + 1)
          }}>Try again</button>
        </div>
          : <p role="status">Loading submitted PDF…</p>}
    </div>
  )
}
