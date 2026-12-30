import { expect, test } from '@playwright/test'

const appUrl = 'http://localhost:5173'

const fields = [
  ['Full name', 'Nur Alya Hassan'],
  ['Date of birth', '2000-11-23'],
  ['Nationality', 'Malaysian'],
  ['Career interest', 'Digital Marketing Executive'],
  ['Career summary', 'Marketing graduate with experience managing social media content, preparing promotional materials and analysing campaign performance. Interested in brand communication, content strategy and digital marketing.'],
  ['Preferred work location', 'Melaka or Johor'],
  ['Notice period (days)', '30'],
  ['Graduation year', '2024'],
  ['Skill evidence', 'Developed social media content for promotional campaigns, prepared monthly performance reports using Microsoft Excel and presented campaign results to the marketing team.'],
]

const selections = [
  ['Preferred work mode', 'Hybrid'],
  ['Preferred employment type', 'Full-time'],
  ['Highest education level', 'Bachelor’s degree'],
  ['Current employment status', 'Employed'],
  ['Who can see your profile?', 'Visible to recruiters'],
]

const location = 'Melaka'

const education = [
  {
    fields: [
      ['Institution name', 'Universiti Teknologi MARA'],
      ['Qualification', 'Bachelor of Business Administration (Honours) Marketing'],
      ['Field of study', 'Marketing'],
      ['Start date', '2021-09-20'],
      ['End date (optional)', '2024-08-16'],
      ['Result (optional)', 'CGPA 3.58 / 4.00'],
      ['Additional details (optional)', 'Completed a final-year research project on the effectiveness of social media marketing in influencing consumer purchasing decisions.'],
    ],
    selections: [
      ['Qualification level', 'Bachelor’s degree'],
      ['State', 'Melaka'],
    ],
  },
  {
    fields: [
      ['Institution name', 'Universiti Teknologi MARA'],
      ['Qualification', 'Diploma in Business Studies'],
      ['Field of study', 'Business Administration'],
      ['Start date', '2018-07-02'],
      ['End date (optional)', '2021-05-28'],
      ['Result (optional)', 'CGPA 3.42 / 4.00'],
      ['Additional details (optional)', 'Studied business management, marketing principles, business communication and basic financial management.'],
    ],
    selections: [
      ['Qualification level', 'Diploma'],
      ['State', 'Melaka'],
    ],
  },
]

const experience = [
  {
    fields: [
      ['Job title', 'Marketing Assistant'],
      ['Company name', 'BrightReach Marketing Sdn. Bhd.'],
      ['Employment type', 'Full-time'],
      ['Start date', '2025-01-06'],
      ['End date (optional)', ''],
      ['Responsibilities', 'Managed social media content, prepared promotional materials, monitored campaign performance, maintained marketing reports and coordinated communication with customers.'],
    ],
    selections: [['State', 'Melaka']],
    current: true,
  },
  {
    fields: [
      ['Job title', 'Digital Marketing Intern'],
      ['Company name', 'CreativePulse Media Sdn. Bhd.'],
      ['Employment type', 'Internship'],
      ['Start date', '2024-02-05'],
      ['End date (optional)', '2024-06-28'],
      ['Responsibilities', 'Assisted with content planning, wrote promotional captions, conducted market research and prepared campaign performance reports using Microsoft Excel.'],
    ],
    selections: [['State', 'Melaka']],
  },
]

const skills = [
  { name: 'Communication', proficiency: 'INTERMEDIATE' },
  { name: 'Storytelling', proficiency: 'BEGINNER' },
  { name: 'Microsoft Excel', proficiency: 'INTERMEDIATE' },
  { name: 'Digital Marketing', proficiency: 'INTERMEDIATE' },
  { name: 'Content Creation', proficiency: 'INTERMEDIATE' },
  { name: 'Social Media Marketing', proficiency: 'ADVANCED' },
  { name: 'Figma', proficiency: 'BEGINNER' },
]

test.describe.configure({ retries: 0 })

const exactLabel = label => new RegExp(`^${escapePattern(label)}(?: \\*)?$`)

function escapePattern(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function fillFields(container, fieldValues, selectValues) {
  for (const [label, value] of fieldValues) await container.getByLabel(exactLabel(label)).fill(value)
  for (const [label, value] of selectValues) {
    await container.getByLabel(label).selectOption({ label: value })
  }
}

async function addEntry(page, title, entry) {
  await page.getByRole('button', { name: `+ ${title}`, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: title, exact: true })
  await fillFields(dialog, entry.fields, entry.selections)
  if (entry.current) {
    await dialog.getByRole('checkbox', { name: /^I currently/ }).check()
  }
  await dialog.getByRole('button', { name: 'Save entry' }).click()
  const feedback = page.getByRole('dialog', { name: 'Entry added', exact: true })
  await feedback.getByRole('button', { name: 'OK', exact: true }).click()
}

test('fill the job seeker profile for manual review', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Use Chromium for the manual form review.')
  const email = process.env.E2E_SEEKER_EMAIL?.trim()
  const password = process.env.E2E_SEEKER_PASSWORD
  test.skip(!email || !password, 'Set E2E_SEEKER_EMAIL and E2E_SEEKER_PASSWORD for a job seeker test account.')
  test.setTimeout(0)
  page.setDefaultTimeout(10_000)

  await page.goto(`${appUrl}/login`)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Open workspace' }).click()
  await page.goto(`${appUrl}/jobseeker/profile/edit`)
  await expect(page.getByRole('heading', { name: 'Edit profile', exact: true })).toBeVisible()

  const profile = page.locator('.js-profile-editor')
  await fillFields(profile, fields, selections)
  const currentLocation = profile.locator('.js-card').filter({
    has: page.getByRole('heading', { name: 'Current location', exact: true }),
  })
  await currentLocation.locator('select').selectOption({ label: location })

  for (const entry of education) await addEntry(page, 'Add education', entry)
  for (const entry of experience) await addEntry(page, 'Add work experience', entry)

  const skillInput = profile.getByRole('combobox', { name: 'Skills', exact: true })
  for (const { name, proficiency } of skills) {
    const skillName = `${escapePattern(name)}(?: \\(.+\\))?`
    const proficiencyField = profile.locator('label')
      .filter({ hasText: new RegExp(`^${skillName} proficiency`, 'i') }).locator('select')
    if (!(await proficiencyField.count())) {
      await skillInput.fill(name)
      const existing = page.getByRole('option', { name: new RegExp(`^${skillName}$`, 'i') }).first()
      const create = page.getByRole('option', { name: `Create “${name}”`, exact: true })
      const option = existing.or(create).first()
      await expect(option).toBeVisible()
      await option.click()
    }
    await proficiencyField.selectOption(proficiency)
    await expect(proficiencyField).toHaveValue(proficiency)
  }

  await expect(profile.getByRole('button', { name: 'Save profile', exact: true })).toBeVisible()
  console.log('Review the profile and click Save profile yourself. Resume in Playwright Inspector when finished.')
  await page.pause()
})
