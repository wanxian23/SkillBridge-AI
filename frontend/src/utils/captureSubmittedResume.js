export async function captureSubmittedResume(paper) {
  const pages = Array.from(paper?.children ?? [])
  if (!pages.length || pages.length > 2) throw new Error('The resume must fit within two A4 pages.')

  const { toPng } = await import('html-to-image')
  const stage = document.createElement('div')
  stage.setAttribute('aria-hidden', 'true')
  Object.assign(stage.style, { position: 'fixed', left: '-10000px', top: '0', width: '210mm' })
  stage.append(...pages.map(page => page.cloneNode(true)))
  document.body.append(stage)
  try {
    const images = []
    for (const page of stage.children) {
      await Promise.all(Array.from(page.querySelectorAll('img'), image => image.decode()))
      const image = await toPng(page, { width: 794, height: 1123, pixelRatio: 2, backgroundColor: '#fff', fontEmbedCSS: '' })
      const encoded = image.split(',')[1]
      if (!encoded || encoded.length > 2_796_204) throw new Error('The resume PDF is too large. Try using a smaller photo.')
      images.push(encoded)
    }
    return images
  } finally {
    stage.remove()
  }
}
