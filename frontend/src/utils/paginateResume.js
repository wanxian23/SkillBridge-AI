// Measure at the same A4 width used for printing so wrapping stays consistent.
export function paginateResume(source) {
  const pages = []
  const sections = Array.from(source.querySelectorAll(':scope > section'))
  const header = source.querySelector(':scope > header')
  let page
  let section
  let sectionIndex = -1
  let overflow = false

  function newPage() {
    page = source.cloneNode(false)
    page.classList.add('resume-document--a4')
    if (!pages.length && header) page.append(header.cloneNode(true))
    source.parentElement.append(page)
    pages.push(page)
    section = null
    sectionIndex = -1
  }

  function fits() {
    const style = getComputedStyle(page)
    const bottom = page.getBoundingClientRect().bottom - parseFloat(style.paddingBottom)
    const last = page.lastElementChild
    return !last || last.getBoundingClientRect().bottom <= bottom + 0.5
  }

  function ensureSection(index) {
    if (sectionIndex === index) return
    section = sections[index].cloneNode(false)
    section.append(sections[index].querySelector('h3').cloneNode(true))
    page.append(section)
    sectionIndex = index
  }

  function removeEmptySection() {
    if (section && section.children.length === 1) {
      section.remove()
      section = null
      sectionIndex = -1
    }
  }

  newPage()
  outer: for (let index = 0; index < sections.length; index++) {
    for (const original of Array.from(sections[index].children).slice(1)) {
      let block = original.cloneNode(true)
      ensureSection(index)
      section.append(block)
      if (fits()) continue
      block.remove()
      removeEmptySection()

      if (pages.length === 1) {
        const previous = { page, section, sectionIndex }
        newPage()
        ensureSection(index)
        section.append(block)
        if (fits()) continue
        block.remove()
        removeEmptySection()
        page.remove()
        pages.pop()
        ;({ page, section, sectionIndex } = previous)
      }

      // Split a long description across the remaining space and the next page.
      const textNode = block.querySelector(':scope > .resume-document__body, :scope > dl dd')
      if (!textNode) {
        overflow = true
        break outer
      }
      const text = textNode.textContent
      let low = 0
      let high = text.length
      ensureSection(index)
      section.append(block)
      while (low < high) {
        const middle = Math.ceil((low + high) / 2)
        textNode.textContent = text.slice(0, middle)
        if (fits()) low = middle
        else high = middle - 1
      }
      const boundary = text.slice(0, low).search(/\s+\S*$/)
      const cut = boundary > 0 ? boundary : low
      if (cut === 0) {
        block.remove()
        removeEmptySection()
        overflow = true
        break outer
      } else {
        textNode.textContent = text.slice(0, cut).trimEnd()
      }
      const remaining = text.slice(cut).trimStart()
      if (remaining && pages.length === 1) {
        newPage()
        ensureSection(index)
        const continuation = document.createElement('div')
        const paragraph = document.createElement('p')
        if (textNode.classList.contains('resume-document__bullet')) paragraph.className = 'resume-document__bullet'
        paragraph.textContent = remaining
        continuation.append(paragraph)
        section.append(continuation)
        if (fits()) continue
        continuation.remove()
        removeEmptySection()
      }
      overflow = true
      break outer
    }
  }

  // Detach the measured pages so the caller can place them in the preview.
  pages.forEach(item => item.remove())
  return { pages, overflow }
}
