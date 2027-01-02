import pdfMake from 'pdfmake/build/pdfmake'
import fonts from 'pdfmake/build/vfs_fonts'

pdfMake.addVirtualFileSystem(fonts)

const ink = '#172943'
const muted = '#53657b'
const accent = '#24467c'
const line = '#dce4ed'
const tint = '#eef3fa'
const pageMargin = 40
const dateFormat = new Intl.DateTimeFormat('en-MY', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kuala_Lumpur',
})

function fieldValue(value) {
  if (Array.isArray(value) && value.length) return { ul: value.map(String) }
  return { text: value == null || value === '' || Array.isArray(value) ? 'Not recorded' : String(value) }
}

function comparisonTables(applications, fields) {
  const tables = []
  for (let start = 0; start < applications.length; start += 3) {
    const group = applications.slice(start, start + 3)
    const header = ['Field', ...group.map((item, index) => `${start + index + 1}. ${item.name}`)]
    tables.push({
      margin: [0, 5, 0, 13],
      table: {
        headerRows: 1,
        widths: [92, ...group.map(() => '*')],
        body: [
          header.map(text => ({ text, bold: true, fillColor: tint })),
          ...fields.map(({ key, label }) => [
            { text: label, color: muted, bold: true },
            ...group.map(item => fieldValue(item.fields[key])),
          ]),
        ],
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => line,
        vLineColor: () => line,
        paddingLeft: () => 8,
        paddingRight: () => 8,
        paddingTop: () => 6,
        paddingBottom: () => 6,
      },
    })
  }
  return tables
}

const profileHeaderFields = ['vacancy', 'status', 'matchScore']
const profileGroupOrder = ['Application and outcome', 'Personal details', 'Matching', 'Submitted resume details']
const wideProfileFields = ['decisionMessage', 'history', 'education', 'experience', 'skills', 'matchBreakdown']
const outcomeColors = {
  Approved: '#16634f',
  Shortlisted: '#75540d',
  Rejected: '#962d42',
}

function profileHeader(item, number, fields) {
  const vacancy = fields.find(field => field.key === 'vacancy')
  const columns = [{
    width: '*',
    stack: [
      { text: `${number}. ${item.name}`, style: 'profileName' },
      ...(vacancy ? [{ ...fieldValue(item.fields.vacancy), style: 'profileVacancy' }] : []),
    ],
  }]
  for (const key of ['status', 'matchScore']) {
    const field = fields.find(entry => entry.key === key)
    if (!field) continue
    columns.push({
      width: 94,
      alignment: 'right',
      stack: [
        { text: field.label, style: 'profileFieldLabel' },
        { ...fieldValue(item.fields[key]), bold: true, color: outcomeColors[item.fields[key]] ?? accent },
      ],
    })
  }
  return {
    headlineLevel: 2,
    unbreakable: true,
    margin: [0, 13, 0, 4],
    table: {
      widths: ['*'],
      body: [[{ columns, columnGap: 14, fillColor: tint, border: [true, false, false, false] }]],
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: index => index === 0 ? 2 : 0,
      vLineColor: () => accent,
      paddingLeft: () => 12,
      paddingRight: () => 12,
      paddingTop: () => 10,
      paddingBottom: () => 10,
    },
  }
}

function profileFields(item, fields) {
  const compact = fields.filter(field => !wideProfileFields.includes(field.key))
  const wide = fields.filter(field => wideProfileFields.includes(field.key))
  const content = []
  for (let start = 0; start < compact.length; start += 2) {
    content.push({
      margin: [0, 0, 0, 6],
      columnGap: 20,
      columns: compact.slice(start, start + 2).map(({ key, label }) => ({
        width: '*',
        stack: [{ text: label, style: 'profileFieldLabel' }, fieldValue(item.fields[key])],
      })),
    })
  }
  return content.concat(wide.flatMap(({ key, label }) => {
    const field = item.fields[key]
    const shortSkills = key === 'skills' && Array.isArray(field) && field.length > 0
      && field.every(skill => typeof skill === 'string' && skill.length <= 36 && !skill.includes('\n'))
    const value = fieldValue(shortSkills ? field.join(' · ') : field)
    return [
      { text: label, style: 'profileFieldLabel', headlineLevel: 4 },
      {
        ...value,
        ...(value.ul ? { ul: value.ul.map(text => ({ text, margin: [0, 0, 0, 2] })) } : {}),
        margin: [0, 0, 0, 6],
      },
    ]
  }))
}

function applicantDetails(applications, fields) {
  const groups = profileGroupOrder.map(group => ({
    label: group,
    fields: fields.filter(field => field.group === group && !profileHeaderFields.includes(field.key)),
  })).filter(group => group.fields.length)

  return applications.flatMap((item, index) => [
    profileHeader(item, index + 1, fields),
    ...groups.flatMap(group => [
      { text: group.label, style: 'profileGroup', headlineLevel: 3 },
      ...profileFields(item, group.fields),
    ]),
  ])
}

function attachmentIndex(applications) {
  const available = applications.flatMap((item, index) => item.hasResumePdf ? [`${index + 1}. ${item.name}`] : [])
  const unavailable = applications.flatMap((item, index) => item.hasResumePdf ? [] : [`${index + 1}. ${item.name}`])
  return [
    { text: 'Submitted resume appendix', style: 'heading', headlineLevel: 1 },
    ...(available.length ? [
      { text: 'The original submitted PDFs follow the report in this order.', style: 'meta' },
      { ul: available },
    ] : []),
    ...(unavailable.length ? [
      { text: 'No submitted PDF available', style: 'label' },
      { ul: unavailable },
    ] : []),
  ]
}

export function createApplicantReportPdf({ applications, fields, layout, title, note, includeResumes }) {
  const comparison = layout === 'comparison' || layout === 'both'
  const details = layout === 'details' || layout === 'both'
  return pdfMake.createPdf({
    pageSize: 'A4',
    pageMargins: [pageMargin, 38, pageMargin, 46],
    info: { title, author: 'SkillBridge AI', subject: 'Recruiter applicant report' },
    defaultStyle: { font: 'Roboto', fontSize: 10, color: ink, lineHeight: 1.18 },
    styles: {
      brand: { fontSize: 11, bold: true, color: accent, margin: [0, 0, 0, 7] },
      title: { fontSize: 23, bold: true, margin: [0, 0, 0, 9] },
      meta: { fontSize: 9, color: muted, margin: [0, 0, 0, 6] },
      heading: { fontSize: 14, color: accent, bold: true, margin: [0, 18, 0, 6] },
      profileName: { fontSize: 16, bold: true },
      profileVacancy: { fontSize: 10, color: muted, margin: [0, 3, 0, 0] },
      profileGroup: { fontSize: 11, bold: true, color: accent, margin: [0, 9, 0, 5] },
      profileFieldLabel: { fontSize: 9, bold: true, color: muted, margin: [0, 0, 0, 2] },
      label: { fontSize: 9, bold: true, color: muted, margin: [0, 8, 0, 3] },
    },
    pageBreakBefore: (node, container) =>
      node.headlineLevel && container.getFollowingNodesOnPage().length === 0,
    footer: (page, total) => ({
      margin: [pageMargin, 12, pageMargin, 0],
      columns: [
        { text: 'SkillBridge AI · Recruiter workspace', color: muted, fontSize: 8 },
        { text: `Report page ${page} of ${total}`, alignment: 'right', color: muted, fontSize: 8 },
      ],
    }),
    content: [
      { text: 'SkillBridge AI · Recruiter workspace', style: 'brand' },
      { text: title, style: 'title' },
      { text: `${applications.length} ${applications.length === 1 ? 'application' : 'applications'} · Generated ${dateFormat.format(new Date())} MYT`, style: 'meta' },
      ...(note ? [{ text: 'Internal note', style: 'heading', headlineLevel: 1 }, { text: note }] : []),
      ...(comparison ? [
        { text: 'Applicant comparison', style: 'heading', headlineLevel: 1 },
        ...comparisonTables(applications, fields),
      ] : []),
      ...(details ? [
        { text: 'Application details', style: 'heading', headlineLevel: 1 },
        ...applicantDetails(applications, fields),
      ] : []),
      ...(includeResumes ? attachmentIndex(applications) : []),
    ],
  }).getBlob()
}
