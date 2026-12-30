import {
  AlignmentType, BorderStyle, Document, HeadingLevel, ImageRun, Packer, Paragraph,
  Tab, TabStopType, Table, TableCell, TableLayoutType, TableRow, TextRun, WidthType,
} from 'docx'

const page = { width: 11906, height: 16838 }
const margins = { top: 907, bottom: 907, left: 1020, right: 1020 }
const textWidth = page.width - margins.left - margins.right
const noBorder = { style: BorderStyle.NONE }

export async function createResumeDocx(resume, pages = [resume.sections]) {
  const name = new Paragraph({
    heading: HeadingLevel.TITLE,
    children: [new TextRun({ text: resume.name, bold: true, color: '101828', size: 44 })],
  })
  const contact = new Paragraph({
    spacing: { before: 80 },
    children: [new TextRun({ text: resume.contact, color: '475467', size: 18 })],
  })
  const header = resume.contact ? [name, contact] : [name]

  const document = new Document({
    title: resume.filename,
    styles: {
      default: { document: {
        run: { font: 'Arial', size: 19, color: '182230' },
        paragraph: { spacing: { line: 285, after: 0 } },
      } },
    },
    sections: [{
      properties: { page: { size: page, margin: margins } },
      children: [
        ...(resume.photo ? [await photoHeader(header, resume.photo)] : header),
        ...pages.flatMap((sections, pageIndex) => sections.flatMap((section, sectionIndex) => [new Paragraph({
          heading: HeadingLevel.HEADING_1,
          pageBreakBefore: pageIndex > 0 && sectionIndex === 0,
          keepNext: true,
          spacing: { before: 520, after: 120, line: 250 },
          border: { bottom: { color: '00796F', style: BorderStyle.SINGLE, size: 5, space: 1 } },
          children: [new TextRun({ text: section.title.toUpperCase(), bold: true, color: '006F67', size: 20, characterSpacing: 20 })],
        }), ...section.blocks.flatMap(blockParagraphs)])),
      ],
    }],
  })
  return Packer.toBlob(document)
}

function blockParagraphs({ label, title, date, subtitle, metadata, text, bulleted }, index) {
  const paragraphs = []
  const entrySpacing = index > 0 ? { before: 180 } : undefined
  if (title || date) paragraphs.push(new Paragraph({
    spacing: entrySpacing,
    keepNext: Boolean(subtitle || metadata || text),
    tabStops: [{ type: TabStopType.RIGHT, position: textWidth }],
    children: [
      new TextRun({ text: title ?? '', bold: true }),
      ...(date ? [new TextRun({ children: [new Tab(), date], size: 18, color: '667085' })] : []),
    ],
  }))
  if (subtitle) paragraphs.push(new Paragraph({
    spacing: paragraphs.length ? undefined : entrySpacing,
    keepNext: Boolean(metadata || text),
    children: [new TextRun({ text: subtitle, italics: true, color: '475467' })],
  }))
  if (metadata) paragraphs.push(new Paragraph({
    spacing: paragraphs.length ? undefined : entrySpacing,
    keepNext: Boolean(text),
    children: [new TextRun({ text: metadata, color: '475467', size: 18 })],
  }))
  if (text) paragraphs.push(new Paragraph({
    alignment: label ? undefined : AlignmentType.JUSTIFIED,
    bullet: bulleted && !label ? { level: 0 } : undefined,
    spacing: paragraphs.length ? { before: 60 } : entrySpacing,
    tabStops: label ? [{ type: TabStopType.LEFT, position: Math.round(textWidth / 3) }] : undefined,
    children: [
      ...(label ? [new TextRun({ text: label, bold: true, color: '475467' }), new TextRun({ children: [new Tab()] })] : []),
      ...text.split(/\r?\n/).map((line, index) => new TextRun({ text: line, break: index > 0 ? 1 : undefined })),
    ],
  }))
  return paragraphs
}

async function photoHeader(header, source) {
  const width = 106
  const height = 136
  const image = new Image()
  image.src = source
  await image.decode()

  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight)
  const scaledWidth = image.naturalWidth * scale
  const scaledHeight = image.naturalHeight * scale
  canvas.getContext('2d').drawImage(image, (canvas.width - scaledWidth) / 2,
    (canvas.height - scaledHeight) / 2, scaledWidth, scaledHeight)
  const imageBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  const photo = new ImageRun({ type: 'png', data: await imageBlob.arrayBuffer(), transformation: { width, height } })

  const photoWidth = width * 15
  const columns = [textWidth - photoWidth, photoWidth]
  return new Table({
    width: { type: WidthType.DXA, size: textWidth },
    columnWidths: columns,
    layout: TableLayoutType.FIXED,
    margins: { top: 0, left: 0, bottom: 0, right: 0 },
    borders: { top: noBorder, left: noBorder, bottom: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder },
    rows: [new TableRow({ cantSplit: true, children: [
      new TableCell({ width: { type: WidthType.DXA, size: columns[0] }, margins: { right: 180 }, children: header }),
      new TableCell({ width: { type: WidthType.DXA, size: columns[1] }, children: [
        new Paragraph({ alignment: AlignmentType.RIGHT, children: [photo] }),
      ] }),
    ] })],
  })
}
