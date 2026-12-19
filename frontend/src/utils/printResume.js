import resumeStyles from '../styles/jobseeker/ResumeDocument.css?inline'

export async function printResume(paper, filename) {
  const frame = document.createElement('iframe')
  frame.title = 'Printable resume'
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;inset:auto 0 0 auto'
  document.body.append(frame)

  try {
    const printDocument = frame.contentDocument
    const printWindow = frame.contentWindow
    printDocument.title = filename
    const styles = printDocument.createElement('style')
    styles.textContent = `body { margin: 0; } ${resumeStyles}`
    printDocument.head.append(styles)
    printDocument.body.append(printDocument.importNode(paper, true))
    await Promise.all(Array.from(printDocument.images, image => image.decode()))
    printWindow.addEventListener('afterprint', () => frame.remove(), { once: true })
    printWindow.focus()
    printWindow.print()
  } catch (error) {
    frame.remove()
    throw error
  }
}
