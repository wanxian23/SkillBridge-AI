import { useEffect, useId, useRef, useState } from 'react'
import api from '../../services/api'
import './DocumentPreview.css'

async function previewType(blob) {
  const bytes = new Uint8Array(await blob.slice(0, 8).arrayBuffer())
  if ([37, 80, 68, 70, 45].every((byte, index) => bytes[index] === byte)) return 'application/pdf'
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return 'image/png'
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  return null
}

export default function DocumentPreview({
  title, filename, evidenceUrl, documentBlob, closeClassName, downloadClassName,
  downloadLabel = 'Download document', downloadIcon, onClose,
}) {
  const dialog = useRef(null)
  const titleId = useId()
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
    const controller = new AbortController()
    let objectUrl

    const load = documentBlob
      ? Promise.resolve(documentBlob)
      : api.get(evidenceUrl, { responseType: 'blob', withCredentials: true, signal: controller.signal }).then(({ data }) => data)

    load.then(async (data) => {
        const type = await previewType(data)
        if (controller.signal.aborted) return
        if (!type) {
          setError('This document type cannot be previewed.')
          return
        }
        objectUrl = URL.createObjectURL(data.slice(0, data.size, type))
        setFile({ url: objectUrl, type })
      }).catch(() => {
        if (!controller.signal.aborted) setError('Could not load the document. Close the preview and try again.')
      })

    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [documentBlob, evidenceUrl])

  const downloadUrl = file?.url || evidenceUrl

  return (
    <dialog ref={dialog} className="document-preview" aria-labelledby={titleId} onClose={onClose}>
      <header>
        <div>
          <h2 id={titleId}>{title}</h2>
          {filename && <p>{filename}</p>}
        </div>
        <div className="document-preview-actions">
          {downloadClassName && downloadUrl && <a className={downloadClassName} href={downloadUrl}
            download={filename || 'evidence'}>{downloadIcon}{downloadLabel}</a>}
          <button className={closeClassName} type="button" onClick={() => dialog.current.close()}>Close preview</button>
        </div>
      </header>
      <div className="document-preview-body">
        {error ? <p role="alert">{error}</p>
          : !file ? <p role="status">Loading document…</p>
            : file.type === 'application/pdf' ? <iframe src={file.url} title={title} />
              : <img src={file.url} alt={title} />}
      </div>
    </dialog>
  )
}
