import { expect, test } from '@playwright/test'

const appUrl = 'http://localhost:5173'
const closingInDays = 30

const deadline = new Date(Date.now() + closingInDays * 24 * 60 * 60 * 1000)
const closingDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' }).format(deadline)


const fields = [
  ['Job title', 'XXXX'],
  ['Job category', 'XXXX'],
  ['Location', 'XXXX'],
  ['Minimum monthly salary (RM)', '10000'],
  ['Maximum monthly salary (RM)', '20000'],
  ['Career level', 'Entry Level'],
  ['Closing date', closingDate],
  ['Job description / responsibilities', 'XXXX XXXX XXXX. Earn high income with minimal effort. No specific job responsibilities provided.'],
  ['Qualification requirement', 'XXXX'],
  ['Relevant experience description', 'XXXX. No relevant experience required.'],
]

const skills = [
  { name: 'Communication', proficiency: 'BEGINNER', mandatory: true },
  { name: 'Microsoft Excel', proficiency: 'BEGINNER', mandatory: false },
]

const acceptedFields = [
  'Information Technology',
  'Computer Science',
]

const selections = [
  ['Employment type', 'Full-time'],
  ['Minimum qualification level', 'DIPLOMA'],
]

const experienceType = /^Not required$/
const minimumExperience = '0' // Ignored when experience is not required


test.describe.configure({ retries: 0 })

test('fill the vacancy form for manual review', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Use Chromium for the manual form review.')

  const email = process.env.E2E_HR_EMAIL?.trim()
  const password = process.env.E2E_HR_PASSWORD
  test.skip(!email || !password, 'Set E2E_HR_EMAIL and E2E_HR_PASSWORD for an approved recruiter test account.')
  test.setTimeout(0)
  page.setDefaultTimeout(10_000)

  await page.goto(`${appUrl}/login`)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Open workspace' }).click()
  await page.goto(`${appUrl}/hr/vacancy/new`)
  await expect(page.getByRole('heading', { name: 'Create vacancy', exact: true }),
    'Use a recruiter account whose company verification has been approved.').toBeVisible()

  for (const [label, value] of fields) await page.getByLabel(label).fill(value)
  for (const field of acceptedFields) {
    await page.getByLabel('Accepted fields of study').selectOption({ label: field })
  }

  const experienceOption = page.getByRole('button', { name: experienceType })
  const experienceLabel = (await experienceOption.locator('strong').innerText()).trim()
  await experienceOption.click()
  if (experienceLabel === 'Preferred' || experienceLabel === 'Required') {
    expect(Number.isInteger(Number(minimumExperience)) && Number(minimumExperience) >= 1,
      `${experienceLabel} experience requires at least 1 whole month. Received: ${minimumExperience}`).toBe(true)
    await page.getByLabel('Minimum relevant experience (months)').fill(minimumExperience)
  }
  for (const [label, value] of selections) await page.getByLabel(label).selectOption(value)

  for (const [index, skill] of skills.entries()) {
    await page.getByRole('button', { name: /Add skill/ }).click()
    const input = page.getByRole('combobox', { name: `Required skill ${index + 1}`, exact: true })
    await input.fill(skill.name)
    const row = page.locator('.hr-skill-edit').filter({ has: input })
    await row.getByRole('combobox', { name: `${skill.name} proficiency` }).selectOption(skill.proficiency)
    await row.getByRole('checkbox', { name: 'Mandatory' }).setChecked(skill.mandatory)
    await expect(input).toHaveValue(skill.name)
  }

  await expect(page.getByRole('button', { name: /^Publish vacancy/ })).toBeVisible()
  console.log('The form is filled. Review it and click Publish vacancy or Save as draft yourself. Resume in Playwright Inspector when finished.')
  await page.pause()
})
