import { expect, test } from '@playwright/test'

const appUrl = 'http://localhost:5173'

test.describe.configure({ retries: 0 })

test('fill the vacancy form for manual review', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Use Chromium for the manual form review.')

  const email = process.env.E2E_HR_EMAIL?.trim()
  const password = process.env.E2E_HR_PASSWORD
  test.skip(!email || !password, 'Set E2E_HR_EMAIL and E2E_HR_PASSWORD for an approved recruiter test account.')
  test.setTimeout(0)
  page.setDefaultTimeout(10_000)

  const deadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  const closingDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' }).format(deadline)

  await page.goto(`${appUrl}/login`)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Open workspace' }).click()
  await page.goto(`${appUrl}/hr/vacancy/new`)
  await expect(page.getByRole('heading', { name: 'Create vacancy', exact: true }),
    'Use a recruiter account whose company verification has been approved.').toBeVisible()

const fields = [
    ['Job title', 'Accounting Intern'],
    ['Job category', 'Accounting and Finance'],
    ['Location', 'Melaka'],
    ['Minimum monthly salary (RM)', '800'],
    ['Maximum monthly salary (RM)', '1200'],
    ['Career level', 'Internship'],
    ['Closing date', closingDate],
    ['Job description / responsibilities', 'Assist with financial documentation, invoice processing, account reconciliation and preparation of monthly financial reports.'],
    ['Qualification requirement', 'Currently pursuing a Diploma or Bachelor’s degree in a relevant discipline.'],
    ['Relevant experience description', 'No previous working experience is required. Basic knowledge of accounting principles and Microsoft Excel is preferred.'],
]
  for (const [label, value] of fields) await page.getByLabel(label).fill(value)
  for (const field of ['Accounting', 'Finance', 'Business Administration']) {
    await page.getByLabel('Accepted fields of study').selectOption({ label: field })
  }

  await page.getByLabel('Employment type').selectOption('Full-time')
  await page.getByLabel('Minimum qualification level').selectOption('DIPLOMA')
  await page.getByRole('button', { name: /Preferred$/ }).click()
  await page.getByLabel('Minimum relevant experience (months)').fill('6')
  await page.getByLabel('Count relevant internships?').selectOption('Yes')

  const skills = [
    { name: 'Software Testing', proficiency: 'INTERMEDIATE', mandatory: true },
    { name: 'SQL', proficiency: 'BEGINNER', mandatory: false },
  ]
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
