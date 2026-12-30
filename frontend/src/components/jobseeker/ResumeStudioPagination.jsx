import { useLayoutEffect, useRef, useState } from 'react'
import ResumeDocument from './ResumeDocument'
import { paginateResume } from '../../utils/paginateResume'

export default function ResumeStudioPagination({ document, paperRef, onOverflow }) {
  const source = useRef(null)
  const container = useRef(null)
  const [scale, setScale] = useState(1)
  const [pageCount, setPageCount] = useState(1)
  const [pageNumber, setPageNumber] = useState(1)

  useLayoutEffect(() => {
    const output = paperRef.current
    const { pages, overflow } = paginateResume(source.current.firstElementChild)
    output.replaceChildren(...pages)
    setPageCount(pages.length)
    setPageNumber(1)
    onOverflow(overflow)
    return () => output.replaceChildren()
  }, [document, paperRef, onOverflow])

  useLayoutEffect(() => {
    const element = container.current
    const resize = () => setScale(Math.min(1, element.clientWidth / (210 * 96 / 25.4)))
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <section className="resume-pagination" aria-label="A4 resume preview">
      <div className="resume-pagination__source" ref={source} aria-hidden="true">
        <ResumeDocument document={document} />
      </div>
      <header className="resume-pagination__toolbar">
        <h2>A4 preview</h2>
        <nav className="resume-pagination__navigation" aria-label="Resume pages">
          {pageCount > 1 && <button type="button" className="js-entry-button" disabled={pageNumber === 1}
            onClick={() => setPageNumber(current => Math.max(1, current - 1))}>Previous</button>}
          <span role="status">Page {pageNumber} of {pageCount}</span>
          {pageCount > 1 && <button type="button" className="js-entry-button" disabled={pageNumber === pageCount}
            onClick={() => setPageNumber(current => Math.min(pageCount, current + 1))}>Next</button>}
        </nav>
      </header>
      <div className="resume-pagination__stage">
        <div className="resume-pagination__viewport" ref={container}>
          <div className="resume-pagination__pages" ref={paperRef} data-current-page={pageNumber} style={{ zoom: scale }} />
        </div>
      </div>
    </section>
  )
}
