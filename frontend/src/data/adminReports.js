import { getCompanyVerificationActivity, listCompanyVerifications, listResourceDemand, listUsers } from '../services/adminApi'
import { getVacancyReportTrend, listModeratedVacancies } from '../services/adminVacancies'
import { companyVerificationLabel } from './companyVerification'
import { ROLE_LABELS, STATUS_LABELS, roleLabel, userStatusLabel } from './userOptions'

const numbers = new Intl.NumberFormat('en-MY')
const monthName = new Intl.DateTimeFormat('en-MY', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const dateName = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeZone: 'UTC' })
const generatedTime = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' })
const dateKey = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' })

const vacancyStatuses = { Published: 'Published', Flagged: 'Flagged for review', Inactive: 'Inactive' }
const verificationStatuses = Object.fromEntries(
  ['PENDING', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED'].map(status => [status, companyVerificationLabel(status)]),
)

const column = (label, type = 'text') => ({ label, type })
const count = (rows, field, value) => rows.filter(row => row[field] === value).length
const byStatus = (rows, field, labels) =>
  Object.entries(labels).map(([key, label]) => [label, count(rows, field, key)])
const statusScope = (label, field, options) => ({
  label,
  options,
  includes: (record, filter) => record[field] === filter,
})
const dateOnly = value => value?.slice(0, 10) || ''
const formatDate = value => dateName.format(new Date(`${value}T00:00:00Z`))
const formatMonth = value => monthName.format(new Date(`${value}-01T00:00:00Z`))
const phrase = (value, unit) => `${numbers.format(value)} ${unit}${value === 1 ? '' : 's'}`

export const adminReportTypes = [
  {
    id: 'vacancy-moderation',
    title: 'Vacancy Moderation',
    load: listModeratedVacancies,
    loadMonthly: getVacancyReportTrend,
    scope: statusScope('Listing status', 'status', vacancyStatuses),
    allScope: 'All listing statuses',
    recordLabel: 'Vacancy listings',
    source: 'Vacancy moderation queue and submitted vacancy reports.',
    columns: [column('Vacancy ID'), column('Vacancy'), column('Employer'), column('Status'), column('Reports', 'number')],
    record: row => [row.id, row.title, row.employer, vacancyStatuses[row.status] ?? row.status, row.reportCount],
    summarize(rows) {
      const flagged = count(rows, 'status', 'Flagged')
      const totalReports = rows.reduce((sum, row) => sum + row.reportCount, 0)
      return {
        narrative: `This snapshot covers ${phrase(rows.length, 'listing')} and ${phrase(totalReports, 'report')} across those listings. ${numbers.format(flagged)} currently ${flagged === 1 ? 'requires' : 'require'} a moderation review.`,
        metrics: [
          ['Listings', rows.length],
          ['Listings with reports', rows.filter(row => row.reportCount > 0).length],
          ['Reports on these listings', totalReports],
        ],
        breakdown: { title: 'Current listing status', headers: ['Status', 'Listings'], rows: byStatus(rows, 'status', vacancyStatuses) },
        note: 'Listing report counts include earlier review rounds. Monthly activity counts individual report submissions by their recorded date.',
      }
    },
    monthly: {
      title: 'Reports received by month',
      headers: ['Month', 'Reports'],
      row: month => [month.month, month.count],
    },
  },
  {
    id: 'company-verification',
    title: 'Company Verification',
    load: listCompanyVerifications,
    loadMonthly: getCompanyVerificationActivity,
    scope: statusScope('Verification status', 'status', verificationStatuses),
    allScope: 'All verification statuses',
    recordLabel: 'Verification submissions',
    source: 'Company verification cases, submission history and recorded decisions.',
    columns: [column('Verification ID'), column('Company'), column('Status'), column('Latest submission date', 'date')],
    record: row => [row.id, row.companyName, companyVerificationLabel(row.status), dateOnly(row.submittedAt)],
    summarize(rows) {
      const pending = count(rows, 'status', 'PENDING')
      const changes = count(rows, 'status', 'CHANGES_REQUESTED')
      return {
        narrative: `${phrase(rows.length, 'verification case')} in total. ${numbers.format(pending)} ${pending === 1 ? 'is' : 'are'} awaiting an admin decision and ${numbers.format(changes)} ${changes === 1 ? 'has' : 'have'} changes requested.`,
        metrics: [['Verification cases', rows.length], ['Awaiting review', pending], ['Changes requested', changes]],
        breakdown: { title: 'Current verification status', headers: ['Status', 'Cases'], rows: byStatus(rows, 'status', verificationStatuses) },
        note: 'Decisions include approvals, rejections and changes requested. Earlier submission dates that were overwritten before submission history was introduced are unavailable.',
      }
    },
    monthly: {
      title: 'Verification activity by month',
      headers: ['Month', 'Submissions', 'Decisions'],
      row: month => [month.month, month.submissions, month.decisions],
    },
  },
  {
    id: 'learning-resource-demand',
    title: 'Learning Resource Demand',
    load: listResourceDemand,
    scope: {
      label: 'Demand',
      options: { '2': 'At least 2 job seekers', '5': 'At least 5 job seekers' },
      includes: (record, filter) => record.seekerCount >= Number(filter),
    },
    allScope: 'All skills awaiting resources',
    recordLabel: 'Skills awaiting resources',
    source: 'Current job seeker learning roadmaps and the active learning resource catalogue.',
    columns: [column('Skill ID'), column('Skill'), column('Job seekers waiting', 'number'), column('Waiting since', 'date')],
    record: row => [row.skillId, row.skillName, row.seekerCount, dateOnly(row.waitingSince)],
    compare: (a, b) => b.seekerCount - a.seekerCount || a.skillName.localeCompare(b.skillName),
    summarize(rows) {
      const oldest = rows.map(row => row.waitingSince).filter(Boolean).sort()[0]
      const largest = rows.reduce((max, row) => Math.max(max, row.seekerCount), 0)
      return {
        narrative: rows.length
          ? `${phrase(rows.length, 'skill')} in this report ${rows.length === 1 ? 'lacks' : 'lack'} an active learning resource. The highest demand for one skill is ${phrase(largest, 'job seeker')} waiting.`
          : 'No skills matched the demand selected for this report.',
        metrics: [['Skills awaiting resources', rows.length], ['Highest demand for one skill', largest], ['Oldest waiting date', oldest ? formatDate(oldest) : 'Unavailable']],
        breakdown: {
          title: 'Skills grouped by demand',
          headers: ['Job seekers waiting per skill', 'Skills'],
          rows: [
            ['1', rows.filter(row => row.seekerCount === 1).length],
            ['2 to 4', rows.filter(row => row.seekerCount >= 2 && row.seekerCount < 5).length],
            ['5 or more', rows.filter(row => row.seekerCount >= 5).length],
          ],
        },
        note: 'Job seekers are counted once per skill. A job seeker waiting for several skills can appear in multiple rows.',
      }
    },
  },
  {
    id: 'user-accounts',
    title: 'User Accounts',
    load: listUsers,
    scope: statusScope('Account status', 'accountStatus', STATUS_LABELS),
    allScope: 'All account statuses',
    recordLabel: 'User accounts',
    source: 'Admin account directory.',
    columns: [column('User ID'), column('Full name'), column('Role'), column('Status'), column('Created on', 'date')],
    record: row => [row.userId, row.fullName, roleLabel(row.role), userStatusLabel(row.accountStatus), dateOnly(row.createdAt)],
    summarize(rows) {
      const active = count(rows, 'accountStatus', 'ACTIVE')
      const review = count(rows, 'accountStatus', 'UNDER_REVIEW')
      return {
        narrative: `This snapshot covers ${phrase(rows.length, 'account')}. ${numbers.format(active)} ${active === 1 ? 'is' : 'are'} active and ${numbers.format(review)} ${review === 1 ? 'is' : 'are'} under review.`,
        metrics: [['Accounts', rows.length], ['Active', active], ['Under review', review]],
        breakdown: { title: 'Accounts by role', headers: ['Role', 'Accounts'], rows: byStatus(rows, 'role', ROLE_LABELS) },
        secondaryBreakdown: { title: 'Accounts by current status', headers: ['Status', 'Accounts'], rows: byStatus(rows, 'accountStatus', STATUS_LABELS) },
        note: 'Account counts use current roles and statuses at the time of the snapshot.',
      }
    },
  },
]

export async function loadAdminReport(id, signal) {
  const type = adminReportTypes.find(report => report.id === id)
  const [records, monthly] = await Promise.all([
    type.load(undefined, signal),
    type.loadMonthly?.(undefined, signal).catch(() => null),
  ])
  return { records, monthly, generatedAt: new Date() }
}

export function prepareAdminReport(type, filter, { records, monthly, generatedAt }) {
  const included = filter === 'all' ? [...records] : records.filter(record => type.scope.includes(record, filter))
  if (type.compare) included.sort(type.compare)
  const { breakdown, secondaryBreakdown, note, ...summary } = type.summarize(included)
  const sections = secondaryBreakdown ? [breakdown, secondaryBreakdown] : [breakdown]
  const notes = [note]
  let activity
  if (type.monthly && filter !== 'all') {
    notes.push('Monthly activity is included in the all-status report.')
  } else if (type.monthly && monthly?.length) {
    activity = {
      title: type.monthly.title,
      headers: type.monthly.headers,
      firstColumnType: 'month',
      rows: monthly.map(type.monthly.row),
    }
    notes.push('Monthly activity covers six months, including the current month to date.')
  } else if (type.monthly && monthly === null) {
    notes.push('Monthly activity could not be loaded when this report was prepared.')
  }
  return {
    ...summary,
    title: `${type.title} Report`,
    filename: `skillbridge-${type.id}-${dateKey.format(generatedAt)}`,
    generated: `${generatedTime.format(generatedAt)} MYT`,
    scope: filter === 'all' ? type.allScope : type.scope.options[filter],
    source: type.source,
    notes,
    sections,
    activity,
    details: { title: type.recordLabel, columns: type.columns, rows: included.map(type.record) },
  }
}

export function displayReportCell(value, type) {
  if (value == null || value === '') return '—'
  if (type === 'date') return formatDate(value)
  if (type === 'month') return formatMonth(value)
  return typeof value === 'number' ? numbers.format(value) : value
}
