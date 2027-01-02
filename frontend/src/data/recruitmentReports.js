import { listRecruiterApplications, recruiterApplicationStatuses } from '../services/recruiterApplications'
import { getRecruiterVacancies, recruiterVacancyStatus, recruiterVacancyStatuses } from '../services/recruiterVacancies'

const localDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' })
const generatedDate = new Intl.DateTimeFormat('en-MY', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur',
})
const chartLimit = 8
const dayMs = 24 * 60 * 60 * 1000

function weekStart(day) {
  const date = new Date(`${day}T00:00:00Z`)
  return date.getTime() - ((date.getUTCDay() + 6) % 7) * dayMs
}

function weeklyApplications(records, endDay) {
  const lastWeek = weekStart(endDay)
  const counts = new Map()
  for (const { day } of records) {
    if (!day || day > endDay) continue
    const week = weekStart(day)
    counts.set(week, (counts.get(week) ?? 0) + 1)
  }
  return {
    title: 'Applications received per week',
    sheetName: 'Weekly Activity',
    chart: 'line',
    headers: ['Week starting', 'Applications'],
    firstColumnType: 'date',
    rows: Array.from({ length: 12 }, (_, index) => {
      const week = lastWeek - (11 - index) * 7 * dayMs
      return [new Date(week).toISOString().slice(0, 10), counts.get(week) ?? 0]
    }),
  }
}

export const recruitmentReports = {
  applicants: {
    heading: 'Applicants',
    title: 'Applicant Review Report',
    description: 'Track the current stage of applications across your vacancies.',
  },
  vacancies: {
    heading: 'Manage vacancies',
    title: 'Vacancy Performance Report',
    description: 'See the status of your listings and which roles are attracting applications.',
  },
}

export async function loadRecruitmentReport(_type, signal) {
  const [vacancies, applications] = await Promise.all([
    getRecruiterVacancies(signal),
    listRecruiterApplications(undefined, signal),
  ])
  return { vacancies, applications }
}

function statusesOf(records, labels) {
  const counts = new Map()
  for (const { status } of records) counts.set(status, (counts.get(status) ?? 0) + 1)
  return Object.entries(labels).map(([status, label]) => [label, counts.get(status) ?? 0])
}

function applicantReport({ vacancies, applications }, { vacancyId, from, to }) {
  const records = applications
    .filter(item => !vacancyId || item.jobId === vacancyId)
    .map(item => ({ ...item, day: item.appliedAt ? localDate.format(new Date(item.appliedAt)) : '' }))
    .filter(({ day }) => (!from || day >= from) && (!to || (day && day <= to)))
  const vacancy = vacancies.find(item => item.id === vacancyId)
  const vacancyLabel = vacancy ? `${vacancy.title} (${vacancy.location || vacancy.id})` : 'All vacancies'
  const scope = [vacancyLabel, from && `From ${from}`, to && `Through ${to}`].filter(Boolean).join(' · ')
  const inProgress = records.filter(({ status }) => status === 'SUBMITTED' || status === 'IN_REVIEW').length
  const shortlisted = records.filter(({ status }) => status === 'SHORTLISTED').length
  const approved = records.filter(({ status }) => status === 'ACCEPTED').length
  const today = localDate.format(new Date())
  return {
    scope,
    count: records.length,
    metrics: [['Applications', records.length], ['Submitted or in review', inProgress], ['Shortlisted', shortlisted], ['Approved', approved]],
    narrative: 'See how applications in the selected scope are distributed across recruitment stages.',
    sections: [{
      title: 'Applications by current status', headers: ['Status', 'Applications'],
      rows: statusesOf(records, recruiterApplicationStatuses), chart: true,
      statuses: Object.keys(recruiterApplicationStatuses),
    }],
    activity: weeklyApplications(records, to && to < today ? to : today),
    notes: [
      'Date filters use the application submission date in Kuala Lumpur time.',
      'Each application is counted once under its current status. Matches are shown when a score is available.',
    ],
    details: {
      columns: [
        { label: 'Applicant', type: 'text' }, { label: 'Vacancy', type: 'text' },
        { label: 'Applied on', type: 'date' }, { label: 'Status', type: 'text' },
        { label: 'Match score (%)', type: 'decimal' }, { label: 'Match assessment', type: 'text' },
      ],
      rows: records.map(item => [
        item.name, item.title, item.day, recruiterApplicationStatuses[item.status] ?? item.status,
        item.matchScore, item.matchStatus === 'PROVISIONAL' ? 'Provisional' : '',
      ]),
    },
  }
}

function vacancyReport({ vacancies, applications }, { status }) {
  const shortlisted = new Map()
  for (const application of applications) {
    if (application.status === 'SHORTLISTED') {
      shortlisted.set(application.jobId, (shortlisted.get(application.jobId) ?? 0) + 1)
    }
  }
  const records = vacancies
    .map(item => ({ ...item, status: recruiterVacancyStatus(item) }))
    .filter(item => !status || item.status === status)
    .sort((a, b) => b.applicationCount - a.applicationCount || a.title.localeCompare(b.title))
  const totalApplications = records.reduce((total, item) => total + item.applicationCount, 0)
  const published = records.filter(item => item.status === 'PUBLISHED').length
  const withoutApplications = records.filter(item => item.status === 'PUBLISHED' && item.applicationCount === 0).length
  const chartRecords = records.filter(item => item.status !== 'DRAFT' && item.status !== 'INACTIVE')
  const chartTitle = chartRecords.length > chartLimit ? 'Top 8 vacancies by applications' : 'Applications per vacancy'
  return {
    scope: status ? recruiterVacancyStatuses[status] : 'All vacancy statuses',
    count: records.length,
    metrics: [['Vacancies', records.length], ['Published', published], ['Applications received', totalApplications], ['Published with no applications', withoutApplications]],
    narrative: 'Compare applications received per vacancy and identify open listings that have yet to receive a response.',
    sections: [
      { title: 'Vacancies by current status', headers: ['Status', 'Vacancies'], rows: statusesOf(records, recruiterVacancyStatuses) },
      {
        title: chartTitle, headers: ['Vacancy', 'Applications'],
        rows: chartRecords.slice(0, chartLimit).map(item => [
          [item.title, item.location].filter(Boolean).join(' · '), item.applicationCount,
        ]), chart: true,
      },
    ],
    notes: [
      'Application totals include every recorded application. The shortlist column counts applications currently shortlisted.',
      'The chart excludes drafts and vacancies deactivated by an administrator. The spreadsheet includes every vacancy in the selected scope.',
    ],
    details: {
      columns: [
        { label: 'Vacancy', type: 'text' }, { label: 'Location', type: 'text' },
        { label: 'Status', type: 'text' }, { label: 'Closing date', type: 'date' },
        { label: 'Applications', type: 'number' }, { label: 'Currently shortlisted', type: 'number' },
      ],
      rows: records.map(item => [
        item.title, item.location, recruiterVacancyStatuses[item.status] ?? item.status, item.closingDate,
        item.applicationCount, shortlisted.get(item.id) ?? 0,
      ]),
    },
  }
}

export function prepareRecruitmentReport(type, data, filters) {
  const now = new Date()
  const report = type === 'applicants' ? applicantReport(data, filters) : vacancyReport(data, filters)
  return {
    ...report,
    title: recruitmentReports[type].title,
    filename: `skillbridge-${type}-${localDate.format(now)}`,
    generated: `${generatedDate.format(now)} (MYT)`,
    workspace: 'Recruitment',
    source: 'Applications and vacancies managed by your recruiter account.',
  }
}
