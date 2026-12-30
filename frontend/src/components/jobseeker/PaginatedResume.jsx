import { useLayoutEffect, useRef, useState } from 'react'
import ResumeDocument from './ResumeDocument'

function paginate(source, sections) {
  const host = source.parentElement
  const pages = [[]]
  const measured = source.cloneNode(false)
  const header = source.querySelector('header')
  const sourceSections = [...source.querySelectorAll('section')]
  measured.append(header.cloneNode(true))
  host.append(measured)
  let group
  let overflow = false

  function appendBlock(section, sectionNode, block, blockNode) {
    const page = pages.at(-1)
    const first = page.at(-1)?.section !== section
    if (first) {
      group = sectionNode.cloneNode(false)
      group.append(sectionNode.firstElementChild.cloneNode(true))
      measured.append(group)
      page.push({ section, blocks: [] })
    }
    const node = blockNode.cloneNode(true)
    group.append(node)
    // Reserve a small amount of room for differences in Word's line wrapping.
    if (measured.scrollHeight > measured.clientHeight) {
      node.remove()
      if (first) { group.remove(); page.pop() }
      return false
    }
    page.at(-1).blocks.push(block)
    return true
  }

  function splitBlock(section, sectionNode, block, blockNode) {
    if (!block.text || block.label) return null
    const parts = block.text.match(/\S+\s*/g) ?? []
    const preview = blockNode.cloneNode(true)
    const page = pages.at(-1)
    let low = 1
    let high = parts.length - 1
    let fit = 0
    while (low <= high) {
      const middle = Math.floor((low + high) / 2)
      const text = parts.slice(0, middle).join('').trimEnd()
      preview.lastElementChild.textContent = text
      if (appendBlock(section, sectionNode, { ...block, text }, preview)) {
        group.lastElementChild.remove()
        page.at(-1).blocks.pop()
        if (!page.at(-1).blocks.length) { group.remove(); page.pop() }
        fit = middle
        low = middle + 1
      } else high = middle - 1
    }
    if (!fit) return null
    const text = parts.slice(0, fit).join('').trimEnd()
    preview.lastElementChild.textContent = text
    appendBlock(section, sectionNode, { ...block, text }, preview)
    const rest = { text: parts.slice(fit).join(''), bulleted: block.bulleted }
    const restNode = blockNode.ownerDocument.createElement('div')
    const paragraph = blockNode.ownerDocument.createElement('p')
    if (preview.lastElementChild.classList.contains('resume-document__bullet')) paragraph.className = 'resume-document__bullet'
    paragraph.textContent = rest.text
    restNode.append(paragraph)
    return { rest, restNode }
  }

  try {
    for (const [sectionIndex, section] of sections.entries()) {
      const sectionNode = sourceSections[sectionIndex]
      for (const [blockIndex, block] of section.blocks.entries()) {
        const node = sectionNode.children[blockIndex + 1]
        if (appendBlock(section, sectionNode, block, node)) continue
        if (pages.length === 1) {
          const firstPageNodes = [...measured.childNodes]
          pages.push([])
          measured.replaceChildren()
          if (appendBlock(section, sectionNode, block, node)) continue

          pages.pop()
          measured.replaceChildren(...firstPageNodes)
          group = measured.lastElementChild
          const split = splitBlock(section, sectionNode, block, node)
          pages.push([])
          measured.replaceChildren()
          const next = split?.rest ?? block
          const nextNode = split?.restNode ?? node
          if (appendBlock(section, sectionNode, next, nextNode)) continue
          splitBlock(section, sectionNode, next, nextNode)
        } else {
          splitBlock(section, sectionNode, block, node)
        }
        overflow = true
        break
      }
      if (overflow) break
    }
  } finally {
    measured.remove()
  }
  return { pages: pages.map(page => page.map(({ section, blocks }) => ({ title: section.title, blocks }))), overflow }
}

export default function PaginatedResume({ document, paperRef, onLayout }) {
  const measure = useRef(null)
  const viewport = useRef(null)
  const touch = useRef(null)
  const [layout, setLayout] = useState(null)
  const [page, setPage] = useState(0)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const measured = paginate(measure.current, document.sections)
    setLayout(measured)
    onLayout(measured)
  }, [document, onLayout])

  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(1, viewport.current.clientWidth / measure.current.offsetWidth))
    const observer = new ResizeObserver(fit)
    observer.observe(viewport.current)
    fit()
    return () => observer.disconnect()
  }, [])

  const pages = layout?.pages ?? []
  const current = Math.min(page, pages.length - 1)
  return (
    <div className="hr-resume-review">
      <div className="hr-resume-review__measure" aria-hidden="true">
        <ResumeDocument document={document} paperRef={measure} className="resume-document--a4" />
      </div>
      <div className="hr-resume-review__toolbar">
        <h3>A4 preview</h3>
        {pages.length > 0 && <nav className="hr-resume-review__navigation" aria-label="Resume pages">
          {pages.length > 1 && <button type="button" className="hr-app-button" disabled={current <= 0} onClick={() => setPage(current - 1)}>Previous</button>}
          <span role="status">Page {current + 1} of {pages.length}</span>
          {pages.length > 1 && <button type="button" className="hr-app-button" disabled={current >= pages.length - 1} onClick={() => setPage(current + 1)}>Next</button>}
        </nav>}
      </div>
      <div ref={viewport} className="hr-resume-review__viewport" onTouchStart={event => {
        const { clientX, clientY } = event.touches[0]
        touch.current = { clientX, clientY }
      }} onTouchEnd={event => {
        if (!touch.current) return
        const { clientX, clientY } = event.changedTouches[0]
        const distance = clientX - touch.current.clientX
        const vertical = clientY - touch.current.clientY
        touch.current = null
        if (Math.abs(distance) < 45 || Math.abs(distance) <= Math.abs(vertical)) return
        setPage(Math.max(0, Math.min(pages.length - 1, current + (distance < 0 ? 1 : -1))))
      }} onTouchCancel={() => { touch.current = null }}>
        <div ref={paperRef} className="resume-pages" style={{ '--resume-scale': scale }}>
          {pages.map((sections, index) => <ResumeDocument key={index} document={{ ...document, sections }}
            className="resume-document--a4" showHeader={index === 0} inactive={index !== current} />)}
        </div>
      </div>
      {layout?.overflow && <p className="hr-app-error" role="status">
        The submitted resume exceeds two A4 pages. The preview shows the first two pages. Export is unavailable for this version.
      </p>}
    </div>
  )
}
